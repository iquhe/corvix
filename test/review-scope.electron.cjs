// 接入正式调度器和离线回环服务，人工演示只允许预览与取消。
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { setTimeout: wait } = require('node:timers/promises')
const { app, BrowserWindow, ipcMain, session } = require('electron')
const manual = process.argv.includes('--manual')
const runner = process.argv.includes('--runner-cleanup')
const tmp = require('node:os').tmpdir()
if (runner) {
  assert.equal(process.platform,'win32')
  assert.equal(process.env.RUNNER_ENVIRONMENT,'github-hosted')
  assert.match(path.basename(tmp),/^cx-review-[a-f0-9-]{36}$/i)
}
const dir=fs.mkdtempSync(path.join(tmp,'cx-review-'))
for(const key of ['userData','sessionData','crashDumps']) app.setPath(key,dir)
app.setAppLogsPath(dir)
app.commandLine.appendSwitch('disable-background-networking')
app.commandLine.appendSwitch('use-mock-keychain')
app.enableSandbox()
app.on('window-all-closed',()=>{})
if(!runner)process.once('exit',()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:5}))

async function check(flow,multiple=false){
  const { mixedReview }=await import('./helpers/review-scope.mjs')
  const { makeRepo }=await import('./helpers/harness.mjs')
  const clean=[], unexpected=[]
  const sample=runner?makeRepo({after(){}}):undefined
  if(sample)assert.equal(path.dirname(path.dirname(sample)),fs.realpathSync.native(tmp))
  let win,listen
  try {
    const { w,team,sent,initial:count }=await mixedReview({after:f=>clean.unshift(f)},flow,'qa',{
      ELECTRON_RUN_AS_NODE:'1', CORVIX_CLAUDE_PATH:path.join(dir,'missing.exe'),
    },false,sample,multiple?'multiple':true)
    win=new BrowserWindow({width:1360,height:900,useContentSize:true,show:false,titleBarStyle:'hiddenInset',
      webPreferences:{preload:path.resolve(__dirname,'../runtime/preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}})
    const wc=win.webContents
    listen=(e,r)=>{
      if(e.sender!==wc)return
      if(r.type==='read')return wc.send('projection',{data:w.data})
      if(['skills','canvas'].includes(r.type)&&r.kind==='list')return wc.send('projection',{[r.type]:{id:r.id,kind:r.kind,list:[]}})
      if(r.type==='select')return w.child.send(r)
      if(r.type==='team'&&['prepare','cancel'].includes(r.action))return w.child.send(r)
      unexpected.push(r.type)
    }
    ipcMain.on('command',listen)
    w.child.on('message',m=>{if(!win.isDestroyed()&&m.data)wc.send('projection',m)})
    const js=(fn,...args)=>wc.executeJavaScript('('+fn+')(...'+JSON.stringify(args)+')',true)
    const see=async(fn,...args)=>{
      for(let i=0;i<150;i++){if(await js(fn,...args))return;await wait(40)}
      throw Error('窗口等待超时 '+fn+' '+args)
    }
    const click=async(s,label='')=>{
      await see((sel,l)=>[...document.querySelectorAll(sel)].some(x=>!x.disabled&&x.textContent.includes(l)),s,label)
      await js((sel,l)=>[...document.querySelectorAll(sel)].find(x=>!x.disabled&&x.textContent.includes(l)).click(),s,label)
    }
    const edit=async text=>{
      await js(()=>document.querySelector('.tc-next textarea').select())
      await wc.insertText(text)
      await see(v=>document.querySelector('.tc-next textarea').value===v,text)
    }
    await win.loadFile(path.resolve(__dirname,'../dist/index.html'))
    await click('[aria-label="收件箱"]')
    await click('.desk-inbox section button')
    await see(()=>document.querySelectorAll('.review-choices button').length===2)
    const initial=await js(()=>document.querySelector('.tc-next').innerText)
    assert.match(initial,/待答复/)
    if(flow)assert.match(initial,multiple?/需求分析师.*待答复/:/需求分析师.*已通过，不重发/)
    assert.match(initial,/重试.*技术架构师/)
    if(manual){
      win.showInactive()
      console.log('拆分复验演示就绪',process.pid,flow?'工作流':'普通协作')
      await new Promise(resolve=>win.once('closed',resolve))
    }else if(multiple){
      win.setContentSize(720,520)
      await see(()=>innerWidth===720 && innerHeight===520)
      await click('.review-choices button','答复')
      await see(()=>document.querySelectorAll('.reply-questions button').length===2)
      const bottom=await js(()=>{
        const root=document.querySelector('.tc-next')
        const nodes=[root.querySelector('.tc-review-files > button'),...root.querySelectorAll('.reply-questions p'),
          root.querySelector('textarea'),root.querySelector('button.primary')]
        if(nodes.length!==5 || !nodes[0].textContent.includes('全选新增文件'))throw Error('未显示两条问题和新增文件选择')
        return nodes.map(el=>{
          const r=el.getBoundingClientRect()
          if(!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))throw Error('首屏元素被遮挡')
          return Math.ceil(r.bottom)
        })
      })
      assert.ok(bottom.every(b=>b<=508),'预览按钮下方至少留出 12 像素')
      console.log('双提问和双新增文件，720 × 520 首屏底部余量',520-Math.max(...bottom))
      if(process.env.CX_SHOTS){
        await wait(250)
        fs.writeFileSync(path.join(process.env.CX_SHOTS,'desk-review-compact-multiple.png'),(await wc.capturePage()).toPNG())
      }
    }else{
      const answer='空备注保留为空，不补短横线。'
      const retry='重新核对字段类型。'
      // 从收件箱打开后不滚动。切组前后都量实际可见位置，不能靠 scrollIntoView 帮忙。
      const sizes = [[720,520],[1024,720],[1280,810],[1359,810],[1360,810],[1366,768],[1440,900],[1536,960]]
      for(const [width,height] of sizes) {
        win.setContentSize(width,height)
        await see((w,h)=>innerWidth===w && innerHeight===h,width,height)
        for(const label of ['重试','答复']){
          await click('.review-choices button',label)
          await see(l=>document.querySelector('.review-choices [aria-pressed=true]')?.textContent.includes(l),label)
          const metric=await js(()=>{
            const nodes=document.querySelectorAll('.review-choices button,.reply-questions,.tc-next textarea,.tc-next button.primary')
            return {top:document.querySelector('.ac-scroll').scrollTop,overflow:document.documentElement.scrollWidth-innerWidth,
              rects:[...nodes].map(el=>{
                const r=el.getBoundingClientRect()
                return [Math.floor(r.top),Math.ceil(r.bottom),el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))]
              })}
          })
          console.log('首屏',JSON.stringify({flow,width,height,label,...metric}))
          assert.equal(metric.rects.length,label==='答复'?5:4)
          assert.ok(metric.rects.every(([y,bottom,hit])=>y>=0 && bottom<=height && hit))
          assert.equal(metric.overflow,0)
          assert.equal(metric.top,0)
          if(process.env.CX_SHOTS && flow && width===720 && label==='答复') {
            await wait(200)
            fs.writeFileSync(path.join(process.env.CX_SHOTS,'desk-review-compact.png'),(await wc.capturePage()).toPNG())
          }
        }
      }
      win.setContentSize(1280,810)
      await see(()=>innerWidth===1280)
      await click('.review-choices button','重试')
      await edit(retry)
      await click('.review-choices button','答复')
      await see(()=>document.querySelector('.tc-next textarea')?.value===''&&document.querySelector('.tc-next button.primary')?.disabled)
      assert.match(await js(()=>document.querySelector('.reply-questions').innerText),/空备注应显示什么/)
      await edit(answer)
      const selected=()=>js(()=>Array.from(document.querySelectorAll('.tc-files input'),x=>x.checked))
      assert.deepEqual(await selected(),[true,false])
      await click('.tc-files summary')
      await click('.tc-files input')
      await click('.tc-files label:last-of-type input')
      assert.deepEqual(await selected(),[false,true])
      await click('.review-choices button','重试')
      await see(v=>document.querySelector('.tc-next textarea').value===v,retry)
      assert.deepEqual(await selected(),[true,false],'不能沿用答复组的文件选择')
      await click('.review-choices button','答复')
      await see(v=>document.querySelector('.tc-next textarea').value===v,answer)
      assert.deepEqual(await selected(),[false,true])
      await click('.tc-files[open] summary')
      if(!flow){
        const target=async role=>{
          await js(r=>{
            const select=document.querySelector('.tc-compose select')
            select.value=r
            select.dispatchEvent(new Event('change',{bubbles:true}))
          },role)
          await see(r=>document.querySelector('.tc-compose select').value===r,role)
        }
        await target('qa')
        assert.deepEqual(await selected(),[])
        assert.equal(await js(()=>document.querySelector('.tc-next textarea').value),'')
        await edit('仅咨询，不附带复验材料')
        await target('')
        await see(v=>document.querySelector('.tc-next textarea').value===v,answer)
        assert.deepEqual(await selected(),[false,true])
      }
      for (const [selector,label] of [['button.agent-return',''],['button','查看任务']]) {
        await click('.reply-questions button')
        await see(()=>!!document.querySelector('button.agent-return'))
        await click(selector,label)
        await see(()=>!!document.querySelector('.review-choices'))
        assert.match(await js(()=>document.querySelector('.review-choices [aria-pressed=true]').textContent),/答复/)
        assert.equal(await js(()=>document.querySelector('.tc-next textarea').value),answer)
        assert.deepEqual(await selected(),[false,true])
      }
      if(process.env.CX_SHOTS){
        await wait(300)
        // 普通协作的左侧交付区包含真实临时目录，公开样例只截右侧操作面板。
        const rect = !flow ? await js(()=>{
          const {x,y,width,height}=document.querySelector('.tc-next').getBoundingClientRect()
          return {x:Math.floor(x),y:Math.floor(y),width:Math.ceil(width),height:Math.ceil(height)}
        }) : undefined
        fs.writeFileSync(path.join(process.env.CX_SHOTS,'desk-review-scope-'+(flow?'flow':'standard')+'.png'),(await wc.capturePage(rect)).toPNG())
      }
      for(const [label,role,text,other] of [['答复','qa',answer,retry],['重试','arch',retry,answer]]){
        await click('.review-choices button',label)
        await see(v=>document.querySelector('.tc-next textarea')?.value===v,text)
        await click('.tc-next button.primary','预览复验'+label)
        await see(()=>!!document.querySelector('dialog[open] .review-notice'))
        const p=team().preview
        assert.deepEqual(p.packets.map(r=>r.role),[role])
        assert.ok(p.packets[0].text.includes(text)&&!p.packets[0].text.includes(other))
        assert.equal(p.packets[0].text.includes('only-for-reply-270'),role==='qa')
        assert.equal(p.packets[0].text.includes('B002,2'),role==='arch')
        const modal=await js(()=>document.querySelector('dialog[open] .review-notice').innerText)
        assert.ok(modal.includes(label)&&modal.includes(role==='qa'?'测试工程师':'技术架构师')&&modal.includes('再次计费'))
        await click('dialog[open] .actions button','取消')
        await see(()=>!document.querySelector('dialog[open]'))
      }
      win.setContentSize(720,600)
      await see(()=>innerWidth<=720)
      assert.ok(await js(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('.tc-next').scrollWidth<=document.querySelector('.tc-next').clientWidth))
      assert.ok(!team().preview)
    }
    assert.equal(sent.length,count)
    assert.deepEqual(unexpected,[])
    console.log('答复和重试分开预览通过',process.platform,flow?'工作流':'普通协作','新增请求 0')
  }finally{
    if(listen)ipcMain.off('command',listen)
    if(win&&!win.isDestroyed())win.destroy()
    for(const f of clean)await f()
  }
}
const timer=manual?null:setTimeout(()=>app.exit(1),150000)
app.whenReady().then(async()=>{
  session.defaultSession.enableNetworkEmulation({offline:true})
  session.defaultSession.webRequest.onBeforeRequest((r,cb)=>cb({cancel:!/^(file|data):/.test(r.url)}))
  ipcMain.handle('account',()=>({}))
  if(manual)await check(process.argv.includes('--flow'))
  else {await check(false);await check(true);await check(true,true)}
  clearTimeout(timer)
  app.quit()
}).catch(e=>{console.error(e);app.exit(1)})
