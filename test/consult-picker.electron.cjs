// 仅使用合成投影。拦截所有业务命令，真实按键走 Chromium 的按下和释放两段。
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { setTimeout: wait } = require('node:timers/promises')
const { app, BrowserWindow, ipcMain, session } = require('electron')
const manual = process.argv.includes('--manual')
const runner = process.argv.includes('--runner-cleanup')
const tmp = require('node:os').tmpdir()
if (runner) {
  assert.equal(process.platform, 'win32')
  assert.equal(process.env.RUNNER_ENVIRONMENT, 'github-hosted')
  assert.match(path.basename(tmp), /^cx-search-[a-f0-9-]{36}$/i)
}
const dir = fs.mkdtempSync(path.join(tmp, 'cx-picker-'))
for (const key of ['userData','sessionData','crashDumps']) app.setPath(key, dir)
app.setAppLogsPath(dir)
app.commandLine.appendSwitch('disable-background-networking')
app.commandLine.appendSwitch('use-mock-keychain')
app.enableSandbox()
app.on('window-all-closed', () => {})
if (!runner) process.once('exit', () => fs.rmSync(dir, { recursive:true, force:true, maxRetries:5 }))

async function run() {
  session.defaultSession.enableNetworkEmulation({ offline:true })
  session.defaultSession.webRequest.onBeforeRequest((r,cb) => cb({cancel: !/^(file|data):/.test(r.url)}))
  const win = new BrowserWindow({ width:1280, height:810, useContentSize:true, show:false, titleBarStyle:'hiddenInset',
    webPreferences:{ preload:path.resolve(__dirname,'../runtime/preload.cjs'), sandbox:true, contextIsolation:true, nodeIntegration:false, backgroundThrottling:false } })
  const wc = win.webContents
  const executor = {kind:'api',profile:'local',model:'studio-chat'}
  const agents = ['开发工程师','测试工程师','技术架构师'].map((name,i)=>({
    id:['dev','qa','arch'][i], name, description:['实现需求','验证回归','复核接口'][i], icon:['code','check','layers'][i],
    rev:1, version:'1', enabled:true, access:'read', directory:'', skills:[], executor,
  }))
  const task = {id:'order',title:'确认导出字段',type:'repo',mode:'chat',rev:1,state:'对话中',repo:{source:'order-service'},
    chat:{access:'read'},versions:[{hash:'v1',head:'abc1234',diff:[],untracked:[]}],operations:[],events:[],results:[],reviews:[],conditions:[],decisions:[],evidence:[]}
  const data = { tasks:[task], selected:task.id, history:0, serial:0, epoch:1, agents,
    chat:{task:task.id,items:[],earlier:0},chatTarget:{ok:true,granted:true,kind:'api',name:'本地演练',host:'example.invalid',model:executor.model,bind:'sample'},
    settings:{executor,profiles:[{id:'local',model:executor.model,name:'本地演练',host:'example.invalid',keySet:true,check:{ok:true,tools:true}}]}}
  const commands=[]
  const post=()=>wc.send('projection',{data:{...data,serial:++data.serial}})
  ipcMain.handle('account',()=>({}))
  ipcMain.on('command',(e,r)=>{
    if(e.sender!==wc)return
    if(r.type==='read')return post()
    if(['skills','canvas'].includes(r.type)&&r.kind==='list')return wc.send('projection',{[r.type]:{id:r.id,kind:r.kind,list:[]}})
    commands.push(r.type)
    console.log('拦截',r.type)
  })
  const js=(fn,...a)=>wc.executeJavaScript('('+fn+')(...'+JSON.stringify(a)+')',true)
  async function see(fn,...a){
    for(let i=0;i<120;i++){ if(await js(fn,...a))return; await wait(35) }
    throw Error('未达到预期 '+fn+' '+a+' 命令 '+commands.join(','))
  }
  const click=async s=>{
    await see(s=>!!document.querySelector(s),s)
    const xy=await js(s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}},s)
    for(const type of ['mouseDown','mouseUp']) wc.sendInputEvent({type,...xy,button:'left',clickCount:1})
    await wait(45)
  }
  const key=async keyCode=>{
    for(const type of ['keyDown','keyUp'])wc.sendInputEvent({type,keyCode})
    await wait(45)
  }
  const edit=async value=>{
    await js(()=>{const box=document.querySelector('.composer textarea');box.focus();box.select()})
    await wc.insertText(value)
    await see(v=>document.querySelector('.composer textarea').value===v,value)
  }
  const picked=async name=>see(n=>!!document.querySelector('[aria-label="移除'+n+'"]'),name)
  const active=async name=>see(n=>document.querySelector('#person-options [aria-selected=true] b')?.textContent===n,name)
  const question='保留原有订单顺序，空备注应该怎样显示？'
  try {
    await win.loadFile(path.resolve(__dirname,'../dist/index.html'))
    await see(()=>!!document.querySelector('.composer textarea'))
    await edit(question)
    if(manual){
      await js(()=>document.activeElement?.blur())
      wc.on('before-input-event',(_,input)=>{
        if(input.type==='keyDown' && ['Up','Down','ArrowDown','ArrowUp','Enter'].includes(input.key)) {
          console.log('选人按键',input.key,input.isAutoRepeat)
        }
      })
      win.showInactive()
      console.log('演练就绪',process.pid)
      await new Promise(resolve=>win.once('closed',resolve))
    }else{
      await click('.role-trigger')
      await active('开发工程师')
      await key('Down')
      await active('测试工程师')
      // 窗口切换和滚动会带来鼠标移动事件，不能覆盖键盘高亮。
      await js(()=>document.getElementById('person-2').dispatchEvent(new MouseEvent('mousemove',{bubbles:true})))
      await key('Enter')
      assert.deepEqual(commands,[])
      await picked('测试工程师')
      await click('.consult-chips > button')
      await active('开发工程师')
      await see(()=>document.activeElement?.matches('.person-menu input'))
      // 后台窗口失去输入焦点后，重复点选人仍应能直接键入筛选词。
      await js(()=>{
        Object.defineProperty(document,'hasFocus',{configurable:true,value:()=>false})
        try { document.activeElement.blur() } finally { delete document.hasFocus }
      })
      await active('开发工程师')
      await click('[aria-label=替换测试工程师]')
      await see(()=>document.querySelector('.person-menu p')?.textContent.includes('替换收件岗位'))
      await see(()=>document.activeElement?.matches('.person-menu input'))
      await key('Escape')
      await click('.consult-chips > button')
      await active('开发工程师')
      if(process.env.CX_SHOTS){
        await wait(160)
        fs.writeFileSync(path.join(process.env.CX_SHOTS,'desk-consult-keyboard.png'),(await wc.capturePage()).toPNG())
      }
      await wc.insertText('架构')
      await active('技术架构师')
      await key('Enter')
      await picked('技术架构师')
      assert.equal(await js(()=>document.querySelector('.composer textarea').value),question)
      await click('[aria-label=替换技术架构师]')
      await active('开发工程师')
      await key('Enter')
      await picked('开发工程师')
      await click('[aria-label=移除开发工程师]')
      await click('[aria-label=移除测试工程师]')
      const guarded=()=>see(()=>document.querySelector('.send')?.disabled && !!document.querySelector('.consult-guard'))
      await guarded()
      await key('Enter')
      assert.deepEqual(commands,[])
      await click('.consult-guard button:last-child')
      await see(()=>!document.querySelector('.send').disabled)
      await click('.role-trigger')
      await active('开发工程师')
      await wc.insertText('不存在的岗位')
      await see(()=>!!document.querySelector('#person-options')&&!document.querySelector('#person-options button'))
      await key('Enter')
      await key('Escape')
      await guarded()
      await click('.role-trigger')
      await active('开发工程师')
      await click('.composer textarea')
      await guarded()
      await key('Enter')
      assert.deepEqual(commands,[])
      await click('.consult-guard button:last-child')
      // 隐藏窗口可能只有方向键事件，宿主未下发文本编辑命令。让 Chromium 执行原生光标移动。
      const arrow=async (key,code,command,position)=>{
        const payload={key,code:key,windowsVirtualKeyCode:code}
        const field=()=>js(()=>{
          const box=document.querySelector('.composer textarea')
          return [document.hasFocus(),document.activeElement===box,box.value,box.selectionStart,box.selectionEnd]
        })
        assert.deepEqual(await field(),[true,true,'请看 @',position,position],key+' 前的光标')
        await js(()=>{
          window.lastArrow=null
          document.addEventListener('keydown',e=>{
            window.lastArrow=[e.key,e.isTrusted,e.defaultPrevented,e.isComposing]
          },{once:true})
        })
        await wc.debugger.sendCommand('Input.dispatchKeyEvent',{...payload,type:'rawKeyDown',commands:[command]})
        assert.deepEqual(await js(()=>window.lastArrow),[key,true,false,false],'按下并允许原生编辑')
        const after=position+(code===37?-1:1)
        const expected=[true,true,'请看 @',after,after]
        assert.deepEqual(await field(),expected,key+' 按下后的光标')
        await wc.debugger.sendCommand('Input.dispatchKeyEvent',{...payload,type:'keyUp'})
        assert.deepEqual(await field(),expected,key+' 释放后的光标')
      }
      wc.debugger.attach()
      try {
        // activeElement 只说明页内选中了哪个输入框。后台窗口丢失文档焦点时，方向键不会移动光标。
        await wc.debugger.sendCommand('Emulation.setFocusEmulationEnabled',{enabled:true})
        // 聚焦后再输入，让选区、React 受控值和输入法状态在同一个焦点周期内稳定。
        await click('.composer textarea')
        await see(()=>document.hasFocus() && document.activeElement?.matches('.composer textarea'))
        await edit('请看 @')
        await active('开发工程师')
        await js(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))
        for(let i=0;i<3;i++){
          await arrow('ArrowLeft',37,'MoveLeft',4)
          await guarded()
          await arrow('ArrowRight',39,'MoveRight',3)
          await active('开发工程师')
        }
        console.log('光标与咨询候选往返 3 次通过',process.platform)
      } finally {
        await wc.debugger.sendCommand('Emulation.setFocusEmulationEnabled',{enabled:false})
        wc.debugger.detach()
      }
      await key('Escape')
      await guarded()
      await edit('请咨询＠测试')
      await active('测试工程师')
      await js(()=>{
        const el=document.activeElement
        el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}))
        el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',isComposing:true,bubbles:true,cancelable:true}))
      })
      await active('测试工程师')
      await js(()=>document.activeElement.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true})))
      await key('Enter')
      await picked('测试工程师')
      assert.equal(await js(()=>document.querySelector('.composer textarea').value),'请咨询')
      await click('[aria-label=移除测试工程师]')
      await guarded()
      await click('.consult-guard button:last-child')
      for(const text of ['帮我问下@测试工程师 结论如何','请问＠测试 结论如何','@不存在 请核对']){
        await edit(text)
        await guarded()
        await key('Enter')
        await click('.consult-guard button:last-child')
        await see(()=>!document.querySelector('.send').disabled)
        assert.equal(await js(()=>document.querySelector('.composer textarea').value),text)
      }
      const boundary=[
        '请咨询 @测试工程师.', '请咨询 @测试工程师/技术架构师 怎么看', '请@测试工程师看看src/index.ts',
        '（@测试工程师）', '(@测试工程师)', '“@测试工程师”', 'Ask @qa.',
      ]
      const running=on=>{
        if(on) task.op={id:'op',kind:'chat',phase:'思考中',approved:Date.now()}
        else delete task.op
        post()
      }
      for(const busy of [false,true]){
        running(busy)
        await see(on=>!!document.querySelector('.role-trigger')!==on,busy)
        for(const text of boundary){
          await edit(text)
          await key('Enter')
          await js(()=>document.querySelector('.enqueue')?.click())
          assert.deepEqual(commands,[],text)
          assert.equal(await js(()=>document.querySelector('.composer textarea').value),text)
          assert.ok(await js(()=>document.querySelector('.send').disabled && document.querySelector('.enqueue').disabled))
        }
      }
      running(false)
      await see(()=>!!document.querySelector('.role-trigger'))
      await edit(question)
      for(const leave of [false,true]){
        await click('.role-trigger')
        await active('开发工程师')
        await wc.insertText('架构')
        await active('技术架构师')
        running(true)
        await guarded()
        if(leave) await click('.consult-guard button:last-child')
        running(false)
        await see(()=>!!document.querySelector('.role-trigger'))
        assert.equal(await js(()=>!!document.querySelector('.person-menu')),false,'恢复时不抢回焦点')
        if(!leave){
          await guarded()
          await click('.consult-guard button:last-child')
        }
        await see(()=>!document.querySelector('.send').disabled)
      }
      await edit('问@测试工程师如何验证？')
      await guarded()
      await click('.consult-guard button:first-of-type')
      await active('开发工程师')
      await click('#person-1')
      await picked('测试工程师')
      assert.equal(await js(()=>document.querySelector('.composer textarea').value),'问如何验证？')
      await js(()=>{const el=document.querySelector('.composer textarea');el.focus();el.select()})
      await key('Backspace')
      await see(()=>!document.querySelector('.composer textarea').value)
      await key('Backspace')
      await guarded()
      await edit('保留上一份问题')
      await key('Enter')
      assert.deepEqual(commands,[])
      await click('.consult-guard button:last-child')
      for(const text of ['mail@example.com','示例@2x.png','请查看 @types/react','一次普通提问']){
        await edit(text)
        await see(()=>!document.querySelector('.send').disabled&&!document.querySelector('#person-options'))
      }
      win.setContentSize(720,520)
      await see(()=>innerWidth<=720)
      data.agents=agents.map(a=>({...a,enabled:a.id==='qa'}))
      post()
      await click('.role-trigger')
      await active('测试工程师')
      await key('Down')
      await active('测试工程师')
      assert.ok(await js(()=>document.querySelector('.person-menu').getBoundingClientRect().top>=0))
      data.agents=agents.map(a=>({...a,enabled:false}))
      post()
      await see(()=>document.querySelectorAll('#person-options button:disabled').length===3)
      await key('Enter')
      await key('Escape')
      await guarded()
      assert.equal(await js(()=>document.querySelector('.composer textarea').value),'一次普通提问')
    }
    assert.deepEqual(commands,[])
    console.log('选人检查完成',process.platform,'业务命令 0')
  } finally { if(!win.isDestroyed())win.destroy() }
}
app.whenReady().then(run).then(()=>app.quit(),e=>{console.error(e);app.exit(1)})
