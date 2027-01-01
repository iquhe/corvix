// 两个同名仓库分别保留一次被中断的请求和一次有效的补丁申请。演练窗口只转发选择。
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { setTimeout: wait } = require('node:timers/promises')
const { app, BrowserWindow, ipcMain, session } = require('electron')
const manual = process.argv.includes('--manual')
const runner = process.argv.includes('--runner-cleanup')
const temp = require('node:os').tmpdir()
if (runner) {
  assert.equal(process.platform,'win32')
  assert.equal(process.env.RUNNER_ENVIRONMENT,'github-hosted')
  assert.match(path.basename(temp),/^cx-chat-inbox-[a-f0-9-]{36}$/i)
}
const dir = fs.mkdtempSync(path.join(temp,'cx-chat-inbox-'))
for (const key of ['userData','sessionData','crashDumps']) app.setPath(key,dir)
app.setAppLogsPath(dir)
app.commandLine.appendSwitch('disable-background-networking')
app.commandLine.appendSwitch('use-mock-keychain')
app.enableSandbox()
app.on('window-all-closed',()=>{})
if (!runner) process.once('exit',()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:5}))

async function run() {
  const { pair, select } = await import('./helpers/project-isolation.mjs')
  const { say, call }=await import('./helpers/chat.mjs')
  const { waitPending } = await import('./helpers/agent.mjs')
  const { until, alive } = await import('./helpers/harness.mjs')
  const cleanup=[]
  const t={after:fn=>cleanup.unshift(fn)}
  session.defaultSession.enableNetworkEmulation({offline:true})
  session.defaultSession.webRequest.onBeforeRequest((r,cb)=>cb({cancel: !/^(file|data):/.test(r.url)}))
  let win
  try{
    const {a,b,w,h,seen,mock}=await pair(t,body=>{
      const question=body.messages.at(-1).content
      if(question==='整理验收清单')return {content:'先核对订单字段，再确认导出结果。'}
      return call('propose_patch',{summary:'补充订单备注字段',files:[
        {path:'receipt-note.md',action:'create',content:'仅在原会话展示的补丁'},
      ]})
    },{sourceScope:runner?{after(){}}:t,env:{ELECTRON_RUN_AS_NODE:'1',CORVIX_CLAUDE_PATH:path.join(dir,'missing.exe')}})
    if(runner)for(const row of [a,b])assert.equal(path.dirname(path.dirname(row.source)),fs.realpathSync.native(temp))
    const propose=async worker=>{
      await worker.command('chat-access',{access:'write'})
      await worker.command('chat-send',{text:'核对订单导出的备注列'})
      await waitPending(worker,'patch')
      return worker.task().op
    }
    const original=await propose(w)
    await w.close()
    await until(()=>!alive(original.pid))
    const live=h.launch()
    await live.ready()
    await select(live,b)
    const current=await propose(live)
    await live.command('open-repo',{path:b.source})
    await live.command('new',{item:'chat',path:b.source})
    await live.command('chat-grant',{bind:live.data.chatTarget.bind})
    const origin=live.task().id
    await say(live,'整理验收清单')
    const task=row=>live.data.tasks.find(t=>t.id===row.id)
    assert.match(task(a).op.phase,/待核实|失联|未知/)
    assert.equal(task(b).op.pending.id,current.pending.id)
    assert.equal(seen.length,3)
    const before=mock.requests.length
    const selected=[],unexpected=[]
    let replaceRequest=false
    win=new BrowserWindow({width:1280,height:810,useContentSize:true,show:false,titleBarStyle:'hiddenInset',
      webPreferences:{preload:path.resolve(__dirname,'../runtime/preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}})
    const wc=win.webContents
    ipcMain.handle('account',()=>({}))
    ipcMain.on('command',(e,r)=>{
      if(e.sender!==wc)return
      if(r.type==='read')return wc.send('projection',{data:live.data})
      if(['skills','canvas'].includes(r.type)&&r.kind==='list')return wc.send('projection',{[r.type]:{id:r.id,kind:r.kind,list:[]}})
      if(r.type!=='select')return unexpected.push(r.type)
      selected.push(r.task)
      live.child.send(r)
    })
    live.child.on('message',msg=>{
      if(win.isDestroyed()||!msg.data)return
      // 模拟选中时已有另一份申请，保留原调度器的真实记录供最后核对。
      if(replaceRequest && msg.id && msg.data.selected===b.id){
        const copy=structuredClone(msg)
        copy.data.tasks.find(x=>x.id===b.id).op.pending.id='changed'
        return wc.send('projection',copy)
      }
      wc.send('projection',msg)
    })
    const js=(fn,...args)=>wc.executeJavaScript('('+fn+')(...'+JSON.stringify(args)+')',true)
    async function see(fn,...args){
      for(let i=0;i<170;i++){if(await js(fn,...args))return;await wait(50)}
      throw Error('等待窗口超时 '+fn)
    }
    async function click(s){
      await see(x=>!!document.querySelector(x+':enabled'),s)
      await js(x=>document.querySelector(x).click(),s)
    }
    async function edit(s,text){
      await js(x=>document.querySelector(x).select(),s)
      await wc.insertText(text)
      await see((x,value)=>document.querySelector(x)?.value===value,s,text)
    }
    const inbox='[aria-label=收件箱]'
    const cards='.desk-inbox .inbox-chat'
    const open=async()=>{
      await click(inbox)
      await see(s=>document.querySelectorAll(s).length===2,cards)
    }
    const shot=async name=>{
      if(!process.env.CX_SHOTS)return
      await wait(300)
      fs.writeFileSync(path.join(process.env.CX_SHOTS,name+'.png'),(await wc.capturePage()).toPNG())
    }
    await win.loadFile(path.resolve(__dirname,'../dist/index.html'))
    await see(()=>!!document.querySelector('.composer textarea'))
    if(manual){
      win.showInactive()
      console.log('对话提醒就绪',process.pid)
      await new Promise(resolve=>win.once('closed',resolve))
    }else{
      const draft='保留这条未发送的说明'
      const back=async()=>{
        await click('[aria-label=返回原对话]')
        await see(value=>document.querySelector('.composer textarea')?.value===value&&!document.querySelector('dialog[open]'),draft)
        assert.equal(live.data.selected,origin)
      }
      await edit('.composer textarea',draft)
      await open()
      await click('.desk-inbox nav button:nth-child(2)')
      const list=await js(s=>[...document.querySelectorAll(s)].map(b=>b.innerText),cards)
      assert.match(list[0],/待批准/)
      assert.match(list[1],/待核实/)
      const reason=task(a).op.phase
      assert.ok(list[1].includes(reason==='重启待核实'?'查看重启后的执行':'查看失联的执行'))
      assert.doesNotMatch(list[1],/查看补丁|待批准|仅批准|进程号/)
      assert.ok(list.every(x=>x.includes('核对订单导出的备注列')))
      const projects=await js(s=>[...document.querySelectorAll(s)].map(b=>b.querySelector('bdi').innerText),cards)
      assert.deepEqual([...projects].sort(),['orders · 1','orders · 2'])
      assert.notEqual(list[0].match(/#[a-f0-9]+/i)?.[0],list[1].match(/#[a-f0-9]+/i)?.[0])
      assert.doesNotMatch(list.join(''),/receipt-note|补充订单|仅在原会话|[\\/]/)
      assert.equal(await js(()=>document.querySelector('[aria-label=收件箱] small').textContent),'2')
      assert.ok(await js(()=>!document.querySelector('[data-section=teams] small')))
      await shot('chat-inbox')
      await js(s=>{const b=document.querySelector(s);b.click();b.click()},cards)
      await see(()=>!!document.querySelector('.talk .pending .approve')&&!document.querySelector('dialog[open]'))
      assert.deepEqual(selected,[b.id])
      assert.match(await js(()=>document.querySelector('.talk .pending').innerText),/补充订单/)
      assert.ok(await js(()=>!document.activeElement.matches('.approve')))
      await back()
      win.setContentSize(720,520)
      await see(()=>innerWidth===720&&innerHeight===520)
      await open()
      await click('.desk-inbox nav button:last-child')
      await see(()=>document.querySelectorAll('.project-group').length===2)
      const names=await js(()=>['待处理','异常'].map(kind=>document.querySelector('[data-status='+kind+']').closest('.project-line').querySelector('bdi').textContent))
      assert.deepEqual(names,projects)
      assert.ok(await js(()=>document.documentElement.scrollWidth<=innerWidth))
      await click('.project-group [data-status=异常]')
      await see(()=>document.querySelector('.talk')?.innerText.includes('核实进程与磁盘')&&!document.querySelector('dialog[open]'))
      assert.equal(live.data.selected,a.id)
      assert.ok(await js(()=>!document.querySelector('.pending,.approve')))
      await back()
      await open()
      replaceRequest=true
      await click(cards)
      await see(()=>document.querySelector('main [role=alert]')?.textContent.includes('待办状态或版本已变化'))
      assert.ok(await js(()=>!document.querySelector('.talk .pending,.approve')))
      assert.deepEqual(selected,[b.id,origin,a.id,origin,b.id])
      await open()
      wc.send('projection',{lost:true})
      await see(s=>[...document.querySelectorAll(s)].every(b=>b.disabled),cards)
      await js(s=>document.querySelector(s).click(),cards)
      assert.equal(selected.length,5)
    }
    assert.deepEqual(unexpected,[])
    assert.equal(mock.requests.length,before)
    assert.equal(task(b).op.pending.id,current.pending.id)
    for(const row of [a,b]){
      assert.ok(!task(row).op.decisions?.length)
      assert.ok(!fs.existsSync(path.join(row.dir,'receipt-note.md')))
    }
    console.log('对话收件箱通过',process.platform,'选择次数',selected.length,'查看新增请求 0，审批和核实命令 0，补丁写入 0')
  }finally{
    if(win&&!win.isDestroyed())win.destroy()
    for(const close of cleanup)await close()
  }
}
const timer=manual?null:setTimeout(()=>app.exit(1),90000)
app.whenReady().then(run).then(()=>{clearTimeout(timer);app.quit()},e=>{console.error(e);app.exit(1)})
