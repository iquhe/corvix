// 两个同名临时项目。先在回环构造待交回和未知结果，再用正式调度器验证只读定位。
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
  assert.match(path.basename(temp),/^cx-handoffs-[a-f0-9-]{36}$/i)
}
const dir = fs.mkdtempSync(path.join(temp,'cx-handoffs-'))
for (const key of ['userData','sessionData','crashDumps']) app.setPath(key,dir)
app.setAppLogsPath(dir)
app.commandLine.appendSwitch('disable-background-networking')
app.commandLine.appendSwitch('use-mock-keychain')
app.enableSandbox()
app.on('window-all-closed',()=>{})
if (!runner) process.once('exit',()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:5}))

async function run() {
  const { pair, select } = await import('./helpers/project-isolation.mjs')
  const { say }=await import('./helpers/chat.mjs')
  const { until } = await import('./helpers/harness.mjs')
  const cleanup=[]
  const t={after:fn=>cleanup.unshift(fn)}
  session.defaultSession.enableNetworkEmulation({offline:true})
  session.defaultSession.webRequest.onBeforeRequest((r,cb)=>cb({cancel: !/^(file|data):/.test(r.url)}))
  const gate=Promise.withResolvers()
  let win
  try{
    let deliveries=0
    const {a,b,w,h,profile,seen,mock}=await pair(t,body=>{
      if(body.tools)return {content:'已核对导出需求，等待同事复验。'}
      return ++deliveries===1 ? gate.promise : {status:503,text:'模拟断开'}
    },{
      sourceScope:runner?{after(){}}:t,env:{ELECTRON_RUN_AS_NODE:'1',CORVIX_CLAUDE_PATH:path.join(dir,'missing.exe')}})
    if(runner)for(const row of [a,b])assert.equal(path.dirname(path.dirname(row.source)),fs.realpathSync.native(temp))
    await w.command('agent-profile',{action:'save',profile:{
      name:'测试工程师',prompt:'核对列顺序',access:'read',directory:'',skills:[],executor:{kind:'api',profile,model:'chat-m'},
    }})
    async function prepare(note){
      await w.command('handoff',{action:'open'})
      const {rev,targets:[target]}=w.data.handoff
      await w.command('handoff',{action:'prepare',sourceRev:rev,ids:[],note,
        agentId:target.id,agentRev:target.rev,bind:target.bind})
      await w.command('handoff',{action:'approve',preview:w.data.handoff.preview.id})
    }
    for (const row of [b,a]) {
      await select(w,row)
      await say(w,'核对订单导出的备注列')
    }
    await prepare('第一项私有材料')
    await until(()=>deliveries===1)
    await select(w,b)
    // 先切走再释放答复。迟到的答复只能改变原任务的提醒，不能抢走焦点或打开面板。
    const marker=row=>w.data.tasks.find(x=>x.id===row.id).handoffStatus
    assert.equal(marker(a),'sending')
    const atSwitch=mock.requests.length
    gate.resolve({content:'保留列顺序并补充空值用例'})
    await until(()=>marker(a)==='ready')
    assert.equal(w.data.selected,b.id)
    assert.equal(marker(b),undefined)
    assert.ok(!w.data.handoff)
    assert.equal(mock.requests.length,atSwitch)
    await prepare('第二项私有材料')
    await until(()=>w.task().handoffStatus==='unknown')
    const before=mock.requests.length
    assert.equal(seen.length,4)
    assert.equal(deliveries,2)
    await w.close()
    const live=h.launch()
    await live.ready()
    await select(live,b)
    const commands=[],unexpected=[]
    let hold=false,held
    win=new BrowserWindow({width:1280,height:810,useContentSize:true,show:false,titleBarStyle:'hiddenInset',
      webPreferences:{preload:path.resolve(__dirname,'../runtime/preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}})
    const wc=win.webContents
    ipcMain.handle('account',()=>({}))
    ipcMain.on('command',(e,r)=>{
      if(e.sender!==wc)return
      if(r.type==='read')return wc.send('projection',{data:live.data})
      if(['skills','canvas'].includes(r.type)&&r.kind==='list')return wc.send('projection',{[r.type]:{id:r.id,kind:r.kind,list:[]}})
      if(r.type==='select'||(r.type==='handoff'&&['open','close'].includes(r.action))){
        commands.push([r.type,r.action,r.task])
        if(hold && r.type==='select'){held=r;return}
        return live.child.send(r)
      }
      unexpected.push(r.type)
    })
    live.child.on('message',msg=>{if(!win.isDestroyed()&&msg.data)wc.send('projection',msg)})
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
    const entries='.desk-inbox .inbox-handoff'
    const count=()=>see(()=>document.querySelectorAll('.desk-inbox .inbox-handoff').length===2)
    const close=()=>click('dialog [aria-label=关闭]')
    const shot=async name=>{
      if(!process.env.CX_SHOTS)return
      await wait(300)
      fs.writeFileSync(path.join(process.env.CX_SHOTS,name+'.png'),(await wc.capturePage()).toPNG())
    }
    await win.loadFile(path.resolve(__dirname,'../dist/index.html'))
    await see(()=>!!document.querySelector('.composer textarea'))
    if(manual){
      win.showInactive()
      console.log('交接收件箱就绪',process.pid)
      await new Promise(resolve=>win.once('closed',resolve))
    }else{
      const draft='门店项目还没发出的说明'
      await edit('.composer textarea',draft)
      await click(inbox)
      await count()
      const list=await js(s=>Array.from(document.querySelectorAll(s),x=>x.innerText),entries)
      assert.match(list[0],/交接结果未知/)
      assert.match(list[1],/待交回/)
      assert.ok(list.every(x=>x.includes('核对订单导出的备注列')&&x.includes('orders')))
      const names=await js(s=>Array.from(document.querySelectorAll(s),x=>x.querySelector('bdi').textContent),entries)
      assert.deepEqual([...names].sort(),['orders · 1','orders · 2'])
      assert.notEqual(list[0].match(/#[a-f0-9]+/i)?.[0],list[1].match(/#[a-f0-9]+/i)?.[0])
      assert.doesNotMatch(list.join(''),/私有材料|保留列顺序|example\.invalid|[\\/]/)
      assert.equal(await js(()=>document.querySelector('[aria-label=收件箱] small')?.textContent),'2')
      assert.ok(await js(()=>!document.querySelector('[data-section=teams] small')))
      await click('.desk-inbox nav button:nth-child(2)')
      await count()
      await shot('handoff-inbox')
      await js(s=>{const b=document.querySelectorAll(s)[1];b.click();b.click()},entries)
      await see(()=>!!document.querySelector('.ho-grid'))
      assert.equal(live.data.selected,a.id)
      assert.deepEqual(commands,[['select',undefined,a.id],['handoff','open',a.id]])
      assert.match(await js(()=>document.querySelector('.ho-frame').innerText),/保留列顺序/)
      assert.equal(await js(()=>document.querySelectorAll('.ho-grid :checked').length),0)
      await close()
      await click('[aria-label=返回原对话]')
      await see(v=>document.querySelector('.composer textarea')?.value===v,draft)
      assert.equal(live.data.selected,b.id)
      win.setContentSize(720,520)
      await see(()=>innerWidth===720 && innerHeight===520)
      await click(inbox)
      await count()
      await click('.desk-inbox nav button:last-child')
      await see(()=>document.querySelectorAll('.project-group').length===2)
      assert.ok(await js(()=>document.documentElement.scrollWidth<=innerWidth))
      assert.deepEqual(await js(()=>['异常','待处理'].map(kind=>document.querySelector('[data-status='+kind+']').closest('.project-line').querySelector('bdi').textContent)),names)
      await shot('handoff-projects')
      await click('.project-group [data-status=异常]')
      await see(()=>!!document.querySelector('.ho-progress'))
      assert.equal(live.data.selected,b.id)
      assert.match(await js(()=>document.querySelector('.ho-frame').innerText),/结果未知/)
      await close()
      await click(inbox)
      await count()
      hold=true
      await js(s=>document.querySelectorAll(s)[1].click(),entries)
      await until(()=>!!held)
      assert.equal(held.task,a.id)
      const reads=commands.length
      fs.writeFileSync(path.join(a.dir,'change.md'),'版本已变')
      live.child.send(held)
      await see(()=>document.querySelector('main [role=alert]')?.textContent.includes('待办状态或版本已变化'))
      assert.equal(commands.length,reads)
      assert.ok(await js(()=>!document.querySelector('.ho-frame')))
      await click(inbox)
      await see(()=>document.querySelectorAll('.inbox-handoff').length===1)
      wc.send('projection',{lost:true})
      await see(()=>!!document.querySelector('.inbox-handoff:disabled'))
    }
    assert.deepEqual(unexpected,[])
    assert.equal(mock.requests.length,before)
    console.log('交接收件箱通过',process.platform,'重开及导航新增请求 0，打开交接次数',commands.filter(c=>c[1]==='open').length)
  }finally{
    gate.resolve({content:'结束'})
    if(win&&!win.isDestroyed())win.destroy()
    for(const close of cleanup)await close()
  }
}
const timer=manual?null:setTimeout(()=>app.exit(1),90000)
app.whenReady().then(run).then(()=>{clearTimeout(timer);app.quit()},e=>{console.error(e);app.exit(1)})
