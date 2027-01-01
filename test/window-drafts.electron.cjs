// 使用同一窗口的实际关闭事件，所有操作都由本机替身接收。测试不接入日常配置。
const {app,BrowserWindow,ipcMain,session}=require('electron')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const assert=require('node:assert/strict')
const {setTimeout:wait}=require('node:timers/promises')
const manual=process.argv.includes('--manual')
const runner=process.argv.includes('--runner-cleanup')
if(runner){
  assert.ok(process.platform==='win32' && process.env.RUNNER_ENVIRONMENT==='github-hosted' && !manual)
  assert.match(path.basename(os.tmpdir()),/^cx-drafts-[a-f0-9-]{36}$/i)
}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cx-draft-close-'))
for(const key of ['userData','sessionData','crashDumps'])app.setPath(key,dir)
app.setAppLogsPath(dir)
app.commandLine.appendSwitch('disable-background-networking')
app.commandLine.appendSwitch('use-mock-keychain')
app.enableSandbox()
app.on('window-all-closed',()=>{})
if(!runner)process.once('exit',()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:5}))

const inactive=['stale-return','closed-team','removed','spaces']
async function run(mode){
  const win=new BrowserWindow({width:mode==='back'?720:1280,height:mode==='back'?520:810,show:false,
    titleBarStyle:'hiddenInset',useContentSize:true,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,
      backgroundThrottling:false,preload:path.resolve(__dirname,'../runtime/preload.cjs')}})
  const wc=win.webContents
  const executor={kind:'api',profile:'local',model:'studio-chat'}
  const agent={id:'qa',name:'测试工程师',rev:1,version:'1',enabled:true,icon:'check',description:'复验导出字段',
    access:'read',skills:[],directory:'',executor}
  const task={id:'order',title:'订单导出 · 保留备注列',type:'repo',mode:'chat',rev:1,state:'对话中',
    repo:{source:'order-service'},chat:{access:'read'},versions:[{hash:'abcde12345',head:'abc',diff:[],untracked:[]}],
    operations:[],events:[],conditions:[],results:[],reviews:[],decisions:[],evidence:[]}
  const data={tasks:[task],selected:mode==='home'||mode.startsWith('canvas')?undefined:task.id,serial:0,epoch:1,history:0,agents:[agent],
    settings:{executor,profiles:[{id:'local',name:'本机演练',host:'example.invalid',keySet:true,model:executor.model,check:{ok:true,tools:true}}]},
    chat:{task:task.id,items:[],earlier:0},chatTarget:{ok:true,granted:true,kind:'api',name:'本机演练',host:'example.invalid',model:executor.model,bind:'sample'}}
  if(mode==='returned')task.chat.unsent={id:'saved',text:'已退回的原文'}
  if(mode==='queued')task.nextMessages=[{id:'next',text:'已加入下一轮'}]
  const back=mode==='back'||mode==='stale-return'
  if(back)task.handoffStatus='ready'
  const target={id:'qa',name:agent.name,rev:1,bind:'demo',host:'example.invalid',service:'本机演练',model:executor.model}
  const h={task:task.id,title:task.title,version:1,hash:task.versions[0].hash,rev:1,targets:[target],
    records:back?[{id:'receipt',version:1,hash:task.versions[0].hash,status:'ready',title:agent.name,at:1,summary:'核对空备注'}]:[],
    total:back?1:0,returning:back,blocked:'',closed:false,
    rows:[{id:'one',group:back?'reply':'goal',text:'确认空备注沿用原有规则。'},{id:'two',group:back?'reply':'open',text:'复核重复行和列顺序。'}]}
  function advance(){
    task.versions.push({...task.versions[0],hash:'changed'})
    task.handoffStatus=undefined
    Object.assign(h,{returning:false,version:2,hash:'changed',records:[{...h.records[0],stale:true}],
      rows:[{id:'new',group:'goal',text:'新版本请再次核对备注列。'}]})
  }
  const canvas=mode==='canvas'||mode==='canvas-error'
  const saves=[]
  const requests=[]
  const post=id=>wc.send('projection',{id,data:{...data,serial:++data.serial}})
  const listen=(e,r)=>{
    if(e.sender!==wc)return
    if(r.type==='read')return post()
    if(canvas&&r.type==='canvas'){
      if(r.kind==='list')return wc.send('projection',{canvas:{id:r.id,kind:r.kind,list:[{id:'example',title:'画布回放',cards:1,at:1}]}})
      if(r.kind==='open')return wc.send('projection',{canvas:{id:r.id,kind:r.kind,runs:[],doc:{
        title:'画布回放',rev:1,view:{x:0,y:0,z:1},edges:[],cards:[{id:'a',kind:'text',x:20,y:80,w:200,text:'原文'}],
      }}})
      if(r.kind==='save')return saves.push(r)
    }
    if(['skills','canvas'].includes(r.type)&&r.kind==='list')return wc.send('projection',{[r.type]:{id:r.id,kind:r.kind,list:[]}})
    if(r.type==='handoff'&&['open','close'].includes(r.action)){
      if(manual && r.action==='close' && h.returning)advance()
      data.handoff=r.action==='open'?h:undefined
      return post(r.id)
    }
    requests.push(r.type)
  }
  ipcMain.on('command',listen)
  const js=(fn,...args)=>wc.executeJavaScript('('+fn+')(...'+JSON.stringify(args)+')',true)
  const see=async(fn,...args)=>{
    for(let i=0;i<120;i++){
      if(win.isDestroyed())assert.fail('意外关闭 '+mode)
      if(await js(fn,...args))return
      await wait(30)
    }
    assert.fail('窗口状态不符 '+mode+' '+fn)
  }
  const click=async s=>{
    await see(x=>!!document.querySelector(x+':enabled'),s)
    await js(x=>document.querySelector(x).click(),s)
  }
  const shot=async name=>{
    if(!process.env.CX_SHOTS)return
    await wait(200)
    fs.writeFileSync(path.join(process.env.CX_SHOTS,name+'.png'),(await wc.capturePage()).toPNG())
  }
  const draft='请核对导出顺序，空备注保持为空。'
  const home=mode==='home'||canvas
  const selector=home?'.desk-compose textarea':'.composer textarea'
  const done=new Promise(resolve=>win.once('closed',resolve))
  try{
    await win.loadFile(path.resolve(__dirname,'../dist/index.html'))
    await see(s=>!!document.querySelector(s),selector)
    if(manual){
      win.showInactive()
      console.log('演练就绪',process.pid)
      await done
    }else if(inactive.includes(mode)){
      await click('.ho-open')
      await see(()=>!!document.querySelector('#ho-note'))
      await js(()=>document.querySelector('#ho-note').focus())
      const text=mode==='spaces'?'   ':draft
      await wc.insertText(text)
      await see(v=>document.querySelector('#ho-note').value===v,text)
      await click('dialog [aria-label=关闭]')
      await see(()=>!document.querySelector('.ho-frame'))
      if(mode==='closed-team'){
        task.team={people:[],at:1,closed:{at:2,accepted:true,version:1,hash:h.hash}}
        h.closed=true
      }else if(back)advance()
      else if(mode==='removed')data.tasks=[]
      post()
      if(back||h.closed){
        data.handoff=h
        post()
        await see(()=>!!document.querySelector('.ho-frame'))
      }else if(mode==='removed')await see(()=>!!document.querySelector('.desk-compose'))
      assert.equal(await js(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true}))),true,'不可编辑草稿不得拦截关窗')
      if(back||h.closed){
        await js(()=>document.querySelector('.ho-saved-note summary').click())
        await see(v=>Array.from(document.querySelectorAll('.ho-saved-note textarea')).some(x=>x.readOnly&&x.value===v),draft)
        assert.equal(await js(()=>document.querySelector('#ho-note')?.value||''),'')
        assert.equal(await js(()=>document.querySelectorAll('.ho-grid :checked').length),0)
        if(back)await shot('handoff-readonly')
        await click('dialog [aria-label=关闭]')
        await see(()=>!document.querySelector('.ho-frame'))
        assert.equal(await js(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true}))),true,'收起面板仍不应误拦退出')
        data.handoff=h
        post()
        await see(()=>!!document.querySelector('.ho-saved-note summary'))
        await js(()=>document.querySelector('.ho-saved-note summary').click())
        await click('.ho-saved-note button')
        await see(()=>!document.querySelector('.ho-saved-note'))
      }
      win.close()
      await done
    }else if(['empty','returned','queued'].includes(mode)){
      if(mode==='returned')await see(s=>document.querySelector(s).value==='已退回的原文',selector)
      win.close()
      await done
    }else{
      const handoff=back||mode==='send'||mode==='hidden'
      if(handoff){
        await click('.ho-open')
        await click('.ho-grid input[type=checkbox]')
        if(!back)await click('.ho-grid input[type=radio]')
      }
      const field=handoff?'#ho-note':selector
      await js(s=>document.querySelector(s).focus(),field)
      await wc.insertText(draft)
      await see((s,v)=>document.querySelector(s)?.value===v,field,draft)
      if(handoff){
        await click('dialog [aria-label=关闭]')
        await see(()=>!document.querySelector('.ho-frame'))
        await click('.ho-open')
        await see(v=>document.querySelector('#ho-note')?.value===v,draft)
        assert.equal(await js(()=>document.querySelectorAll('.ho-grid :checked').length),back?1:2)
        if(!back)await shot('handoff-restored')
        if(mode==='hidden'){
          await click('dialog [aria-label=关闭]')
          await see(()=>!document.querySelector('.ho-frame'))
        }
      }else{
        await see(()=>document.body.innerText.includes('草稿仅在本窗口保留'))
      }
      if(canvas){
        await click('.sidebar [data-section=canvas]')
        await click('.boards li button')
        await see(()=>!!document.querySelector('[data-card=a] textarea'))
        await js(()=>document.querySelector('[data-card=a] textarea').select())
        await wc.insertText('画布未保存')
        // 暂扣真实保存消息，确认关闭被拦截后才回执。不能在等待期间提前弹出草稿对话框。
        const closeCanvas=async count=>{
          const stopped=new Promise(resolve=>wc.once('will-prevent-unload',()=>resolve(true)))
          win.close()
          await stopped
          for(let i=0;i<120&&saves.length<count;i++)await wait(25)
          assert.equal(saves.length,count)
          assert.equal(saves.at(-1).doc.cards[0].text,'画布未保存')
          assert.equal(await js(()=>!!document.querySelector('.draft-stay')),false)
        }
        await see(()=>document.querySelector('[data-card=a] textarea').value==='画布未保存')
        await closeCanvas(1)
        if(mode==='canvas-error'){
          await js(()=>{ window.confirm=()=>true })
          wc.send('projection',{canvas:{id:saves[0].id,kind:'save',error:'模拟写入失败'}})
          await click('.draft-stay')
          await see(()=>!document.querySelector('.draft-stay'))
          await closeCanvas(2)
        }
        wc.send('projection',{canvas:{id:saves.at(-1).id,kind:'save',rev:2}})
      }else win.close()
      await see(()=>!!document.querySelector('dialog[aria-label="退出前有未保存的草稿"]'))
      if(mode==='home')await shot('exit-home')
      await click('.draft-stay')
      await see(()=>!document.querySelector('.draft-stay'))
      if(canvas){
        await click('.desk-logo')
        await see(()=>!!document.querySelector('.desk-compose textarea'))
      }
      if(mode==='hidden'){
        await click('.ho-open')
        await see(()=>!!document.querySelector('#ho-note'))
      }
      assert.equal(await js(s=>document.querySelector(s).value,field),draft)
      assert.ok(await js(()=>Object.values(localStorage).every(v=>!v.includes('空备注保持为空'))))
      win.close()
      await click('.draft-exit')
      await done
    }
    assert.deepEqual(requests,[])
    console.log(process.platform,mode,'关闭检查通过，业务请求 0')
  }finally{
    ipcMain.off('command',listen)
    if(!win.isDestroyed())win.destroy()
  }
}
app.whenReady().then(async()=>{
  const timer=manual?null:setTimeout(()=>app.exit(1),90000)
  session.defaultSession.enableNetworkEmulation({offline:true})
  session.defaultSession.webRequest.onBeforeRequest((r,cb)=>cb({cancel:!/^(file|data):/.test(r.url)}))
  ipcMain.handle('account',()=>({}))
  const modes=manual ? [process.argv.includes('--advance')?'stale-return':'send'] : process.argv.includes('--inactive') ? inactive :
    ['empty','home','chat','send','back','hidden','returned','queued','canvas','canvas-error',...inactive]
  for(const mode of modes)await run(mode)
  clearTimeout(timer)
  app.quit()
}).catch(e=>{console.error(e);app.exit(1)})
