// 仅在离线窗口中回放两种方向的交接。所有请求到测试主进程为止。
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { setTimeout: wait } = require('node:timers/promises')
const { app, BrowserWindow, ipcMain, session } = require('electron')

const runner = process.argv.includes('--runner-cleanup')
if (runner) {
  assert.equal(process.platform,'win32')
  assert.equal(process.env.RUNNER_ENVIRONMENT,'github-hosted')
  assert.match(path.basename(os.tmpdir()),/^cx-drafts-[a-f0-9-]{36}$/i)
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cx-handoff-'))
for (const key of ['userData', 'sessionData', 'crashDumps']) app.setPath(key, dir)
app.setAppLogsPath(dir)
app.commandLine.appendSwitch('disable-background-networking')
app.commandLine.appendSwitch('use-mock-keychain')
app.enableSandbox()
app.on('window-all-closed', () => {})
if (!runner) process.once('exit', () => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }))

async function check(theme, stage) {
  const small = theme === 'ink'
  const win = new BrowserWindow({
    width: small ? 720 : 1180, height: small ? 520 : 800, useContentSize: true, show: false,
    webPreferences: { preload: path.resolve(__dirname, '../runtime/preload.cjs'), sandbox: true,
      contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  })
  const wc = win.webContents
  const run = (fn, ...args) => wc.executeJavaScript('(' + fn + ')(...' + JSON.stringify(args) + ')', true)
  const frame = () => run(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))))
  async function until(fn) {
    for (let i = 0; i < 160; i++) {
      if (await fn()) return
      await wait(25)
    }
    assert.fail('等待超时 ' + fn)
  }
  async function click(selector) {
    await run(s => document.querySelector(s + ':enabled').click(), selector)
    // 隐藏窗口的绘制频率与数据回执无关。按实际选中或清空状态等待。
    if (selector.startsWith('.ho-grid input')) await until(() => run(s => document.querySelector(s)?.checked, selector))
    else if (selector === '.ho-discard') await until(() => run(() => document.querySelector('#ho-note')?.value === ''))
    else if (!process.argv.includes('--drafts')) await frame()
  }
  const target = { id: 'qa', rev: 1, bind: 'test-only', host: 'example.invalid', service: '替身', model: 'demo', name: '测试岗' }
  const returning = stage.startsWith('back')
  const item = { id: 'record', version: 1, hash: 'a', title: target.name, text: '已交接', model: 'demo',
    status: 'ready', at: 1, stale: false, bytes: 9, summary: '请核实' }
  const handoff = { task: 'task', title: '交接回放', rev: 1, version: 1, hash: 'a', blocked: '', returning, targets: [target],
    records: returning ? [item] : [], total: returning ? 1 : 0, closed: false,
    rows: [{ id: 'row', group: returning ? 'reply' : 'goal', text: '核对步骤' }] }
  const data = { serial: 1, epoch: 1, tasks: [], settings: { theme, profiles: [] }, handoff }
  const preview = { id: 'demo', bytes: 9, text: '预览稿', ...(returning ? {} : { target, body: '不应留在失联页面的请求' }) }
  const paste = stage.endsWith('paste')
  const note = paste ? '核对说明\n'.padEnd(1198, '甲') + '🔎' : returning ? '交回备注\n待核实' : '补充说明\n请复查'
  const commands = []
  const post = message => wc.send('projection', message)
  const command = (event, req) => {
    if (event.sender !== wc) return
    if (req.type === 'read') post({ data })
    if (req.type === 'handoff') commands.push({ action: req.action, id: req.id, note: req.note === note })
  }
  const fields = () => run(() => {
    const input = document.querySelector('#ho-note')
    if (!input) return null
    input.focus()
    input.select()
    return { copy: document.activeElement === input && input.selectionEnd === input.value.length,
      locked: input.readOnly, value: input.value, changed: !!document.querySelector('.ho-grid input:enabled') }
  })
  const close = 'dialog [aria-label=关闭]'
  const primary = '.ho-footer .primary'
  try {
    ipcMain.on('command', command)
    await win.loadFile(path.resolve(__dirname, '../dist/index.html'))
    await until(() => run(() => !!document.querySelector('dialog[open] #ho-note')))
    await click('.ho-grid input[type=checkbox]')
    if (!returning) await click('.ho-grid input[type=radio]')
    await run(() => document.querySelector('#ho-note').focus())
    if (paste) {
      const full = note + '，不要执行'
      await wc.insertText(full)
      await frame()
      await run(s => document.querySelector(s).click(), primary)
      await frame()
      assert.equal(commands.length, 0, '不应使用截短的备注预览')
      assert.deepEqual(await fields(), { copy: true, locked: false, value: full, changed: true })
      assert.ok(await run(() => document.querySelector('#ho-note').getAttribute('aria-invalid') === 'true' &&
        document.querySelector('.ho-grid [role=alert]')?.innerText.includes('1200') &&
        document.querySelector('.ho-footer .primary').disabled))
    }
    await wc.insertText(note)
    await until(() => run(text => document.querySelector('#ho-note').value === text, note))
    if (stage === 'receiver') {
      const other={...target,id:'arch',name:'架构岗',bind:'second'}
      post({data:{...data,serial:2,handoff:{...handoff,targets:[target,other]}}})
      await until(()=>run(()=>document.querySelectorAll('.ho-grid input[type=radio]').length===2))
      await run(()=>document.querySelectorAll('.ho-grid input[type=radio]')[1].click())
      await until(()=>run(()=>document.querySelectorAll('.ho-grid input[type=radio]')[1]?.checked))
      assert.equal(await run(()=>document.querySelector('.ho-grid input[type=checkbox]').checked),false)
      assert.equal((await fields()).value,note)
      await click('.ho-grid input[type=checkbox]')
      post({data:{...data,serial:3,handoff:{...handoff,targets:[target,{...other,model:'changed'}]}}})
      await until(()=>run(()=>document.querySelector('.ho-grid')?.innerText.includes('changed')))
      post({data:{...data,serial:4,handoff:{...handoff,targets:[target,other]}}})
      await until(()=>run(()=>!document.querySelector('.ho-grid')?.innerText.includes('changed')))
      assert.equal(await run(()=>document.querySelectorAll('.ho-grid :checked').length),0)
      assert.equal((await fields()).value,note)
      assert.deepEqual(commands,[])
      return
    }
    if (stage.startsWith('receipt-')) {
      await click(primary)
      await until(()=>commands.length===1)
      post({id:commands[0].id,data:{...data,serial:2,handoff:{...handoff,preview}}})
      await until(()=>run(()=>!!document.querySelector('.ho-scroll pre')))
      await click(primary)
      await until(()=>commands.length===2)
      const row={...item,id:preview.id,text:preview.text,status:'ready'}
      if(stage==='receipt-wrong') row.id='other'
      if(stage==='receipt-failed') row.status='failed'
      if(stage==='receipt-stale') row.version=2
      if(stage==='receipt-late'){
        // 同一任务重新打开并改写后，旧回执不能删除新稿。
        post({data:{...data,serial:3,handoff:undefined}})
        await until(()=>run(()=>!document.querySelector('#ho-note')&&!document.querySelector('dialog')))
        post({data:{...data,serial:4}})
        await until(()=>run(()=>!!document.querySelector('#ho-note')))
        await fields()
        await wc.insertText(note+'新稿')
        await until(()=>run(v=>document.querySelector('#ho-note')?.value===v,note+'新稿'))
      }
      post({id:commands[1].id,error:stage==='receipt-error'?'拒绝批准':undefined,
        data:{...data,serial:5,handoff:{...handoff,records:[row],total:1}}})
      await until(()=>run(()=>!!document.querySelector('.ho-toolbar button')))
      assert.equal((await fields()).value,stage==='receipt-late'?note+'新稿':note)
      assert.deepEqual(commands.map(c=>c.action),['prepare','approve'])
      return
    }
    if (stage.endsWith('restore')) {
      let serial=1
      const change=async (h,id)=>{
        // 以界面可见的投影序号同步，避免上一份同名任务的旧控件误命中。
        serial++
        const title=h ? '交接回放 '+serial : ''
        post({data:{...data,serial,handoff:h && {...h,title}},id})
        await until(()=>run(v=>v ? document.querySelector('.ho-breadcrumb span')?.textContent===v :
          !document.querySelector('.ho-frame'),title))
      }
      const picks=()=>run(()=>Array.from(document.querySelectorAll('.ho-grid input'),x=>x.checked))
      const selected=await picks()
      await click(close)
      await until(()=>commands.length===1)
      await change(undefined,commands[0].id)
      await change({...handoff,task:'other'})
      assert.equal((await fields()).value,'','换任务不带入交接说明')
      await change({...handoff,returning:!returning,records:[item]})
      assert.equal((await fields()).value,'','交接与交回互不带入')
      if (returning) {
        await change({...handoff,records:[{...item,id:'another'}]})
        assert.equal((await fields()).value,'','不同交回记录不得沿用')
      }
      await change(handoff)
      assert.equal((await fields()).value,note,'关面板重开同一任务应恢复说明')
      assert.deepEqual(await picks(),selected)
      assert.equal(await run(()=>!!document.querySelector('.ho-frame pre')),false)
      const changed={...handoff,version:2,hash:'b',rev:2}
      await change(changed)
      assert.equal((await fields()).value,note)
      assert.ok((await picks()).every(x=>!x))
      assert.match(await run(()=>document.querySelector('.ho-frame [role=status]').textContent),/版本/)
      await change(handoff)
      assert.ok((await picks()).every(x=>!x),'旧选择不能随版本回退复活')
      await click('.ho-discard')
      assert.equal((await fields()).value,'')
      await change(undefined)
      await change(handoff)
      assert.equal((await fields()).value,'')
      assert.deepEqual(commands.map(c=>c.action),['close'])
      return
    }
    if (paste) {
      await click(primary)
      await until(() => commands.length === 1)
      assert.equal(commands[0].action, 'prepare')
      assert.ok(commands[0].note)
      return
    }
    if (stage.endsWith('revise')) {
      // 后台存了一个文件或收到咨询答复：版本号变了，输入不能丢；内容变了的材料要重新选。
      const picked = () => run(() => [...document.querySelectorAll('.ho-grid input')].map(x => x.checked))
      const before = await picked()
      post({ data: { ...data, serial: 2, handoff: { ...handoff, rev: 2 } } })
      await frame()
      assert.deepEqual(await fields(), { copy: true, locked: false, value: note, changed: true })
      assert.deepEqual(await picked(), before)
      const busy = { ...data, serial: 3, handoff: { ...handoff, rev: 3, rows: [], blocked: '原任务仍在执行或等待确认，请先处理' } }
      post({ data: busy })
      await until(() => run(() => !document.querySelector('#ho-note')))
      const rows = [{ ...handoff.rows[0], text: '核对步骤，已更新' }]
      const targets = [{ ...target, rev: 2 }]
      post({ data: { ...data, serial: 4, handoff: { ...handoff, rev: 4, rows, targets } } })
      await until(() => run(() => !!document.querySelector('#ho-note')))
      assert.deepEqual(await fields(), { copy: true, locked: false, value: note, changed: true })
      assert.ok((await picked()).every(x => !x), '变过的材料和岗位要重新选')
      assert.match(await run(() => document.querySelector('.ho-frame [role=status]').textContent), returning ? /1 项材料的内容有变化/ : /1 项材料的内容和接手岗位的设置有变化/)
      assert.ok(await run(s => document.querySelector(s).disabled, primary))
      await click('.ho-grid input[type=checkbox]')
      if (!returning) await click('.ho-grid input[type=radio]')
      assert.equal(await run(() => !!document.querySelector('.ho-frame [role=status]')), false)
      await click(primary)
      await until(() => commands.length === 1)
      assert.deepEqual([commands[0].action, commands[0].note], ['prepare', true])
      // 批准成功后这份说明已经用掉，不能带进下一次。
      post({ id: commands[0].id, data: { ...data, serial: 5, handoff: { ...handoff, rev: 4, rows, targets, preview } } })
      await until(() => run(() => document.querySelector('.ho-scroll pre')?.textContent === '预览稿'))
      await click(primary)
      await until(() => commands.length === 2)
      // 调度器用预览号建立发送记录，交回则在原记录上写入结果。不能把无关失败当作成功。
      const receipt = returning ? { ...item, status:'returned', result:{text:preview.text} } :
        { ...item, id:preview.id, status:'sending', text:preview.text }
      const sent = { ...handoff, rev:5, rows, targets, returning:false, records:[receipt], total:1 }
      post({ id: commands[1].id, data: { ...data, serial:6, handoff:sent } })
      await until(() => run(() => !!document.querySelector('.ho-progress,.ho-records')))
      if (returning) await click('.ho-toolbar button')
      else post({data:{...data,serial:7,handoff:{...sent,records:[{...receipt,status:'failed',error:'服务返回 HTTP 500'}]}}})
      await until(() => run(() => !!document.querySelector('#ho-note')))
      assert.equal((await fields()).value, '')
      post({data:{...data,serial:8,handoff:{...handoff,rev:6,rows,targets}}})
      await frame()
      assert.equal((await fields()).value, '', '回到原方向也不能恢复已确认的草稿')
      return
    }
    const expected = []
    if (stage === 'back-history') await click('.ho-toolbar button')
    if (['pending', 'preview', 'back-preview', 'approve', 'reject', 'cancel', 'back-approve', 'outage-pending'].includes(stage)) {
      await click(primary)
      expected.push('prepare')
      await until(() => commands.length === 1)
      assert.equal(commands[0].note, true)
      if (stage === 'reject') {
        post({ id: commands[0].id, data: { ...data, serial: 2 }, error: '预览已变化' })
        await until(() => run(() => document.querySelector('.ho-footer .primary:enabled') != null))
        assert.deepEqual(await fields(), { copy: true, locked: false, value: note, changed: true })
        await click(close)
        await until(() => commands.length === 2)
        assert.deepEqual(commands.map(c => c.action), ['prepare', 'close'])
        return
      }
      if (stage !== 'pending' && stage !== 'outage-pending') {
        post({ id: commands[0].id, data: { ...data, serial: 2, handoff: { ...handoff, preview } } })
        await until(() => run(() => document.querySelector('.ho-scroll pre')?.textContent === '预览稿'))
        if (stage === 'cancel') {
          await click('.ho-footer button:first-child')
          await until(() => commands.length === 2)
          assert.deepEqual(commands.map(c => c.action), ['prepare', 'cancel'])
          post({ id: commands[1].id, data: { ...data, serial: 3 } })
          await until(() => run(() => !!document.querySelector('#ho-note')))
          assert.deepEqual(await fields(), { copy: true, locked: false, value: note, changed: true })
          return
        }
        if (stage.endsWith('approve')) {
          await click(primary)
          expected.push('approve')
          await until(() => commands.length === 2)
        }
      }
    }

    if (stage.startsWith('outage')) {
      post({ data: { ...data, serial: 2, outage: '数据库只读' } })
      await frame()
      assert.deepEqual(await fields(), { copy: true, locked: true, value: note, changed: false })
      await click(close)
      await until(() => commands.length === expected.length + 1)
      assert.deepEqual(commands.map(c => c.action), [...expected, 'close'])
      return
    }
    const pending = stage === 'pending' ? await fields() : null
    post({ lost: true })
    await frame()
    assert.equal((await fields())?.value, note, '收到失联时保留备注')
    // 已发请求的迟到回执可能不再带面板，不能让用户来不及复制。
    post({ id: commands.at(-1)?.id, data: { ...data, serial: 5, handoff: undefined } })
    await frame()
    const input = await fields()
    assert.ok(input, '失联后仍应能复制原备注')
    assert.ok(input.copy && input.locked && !input.changed)
    assert.equal(input.value, note)
    const panel = await run(() => {
      const d = document.querySelector('dialog[open]')
      return { text: d.innerText, active: d.querySelectorAll('button:enabled:not([aria-label=关闭])').length,
        overflow: d.scrollWidth - d.clientWidth }
    })
    assert.match(panel.text, /失联.*核实/s)
    assert.doesNotMatch(panel.text, /预览稿|不应留在失联页面的请求|仅批准本次发送|确认交回/)
    assert.equal(panel.active, 0)
    assert.ok(panel.overflow <= 1)
    if (pending) assert.deepEqual(pending, { copy: true, locked: true, value: note, changed: false })
    if (small) await run(() => document.querySelector('dialog').dispatchEvent(new Event('cancel', { cancelable: true })))
    else await click(close)
    await until(() => run(() => !document.querySelector('dialog[open]')))
    post({ data: { ...data, serial: 6 } })
    await frame()
    assert.equal(await fields(), null)
    assert.deepEqual(commands.map(c => c.action), expected)
  } finally {
    ipcMain.off('command', command)
    win.destroy()
  }
}

app.whenReady().then(async () => {
  session.defaultSession.enableNetworkEmulation({ offline: true })
  session.defaultSession.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !['file:', 'data:'].includes(new URL(d.url).protocol) }))
  ipcMain.handle('account', () => ({}))
  const failed = []
  const recovery = ['restore','back-restore','receiver','receipt-wrong','receipt-failed','receipt-error','receipt-stale','receipt-late']
  for (const theme of ['blade', 'ink']) for (const stage of process.argv.includes('--drafts') ? recovery : [
    ...recovery,'edit', 'back', 'back-history', 'pending', 'preview', 'back-preview', 'approve', 'back-approve', 'outage', 'outage-pending', 'reject', 'cancel',
    'paste', 'back-paste', 'revise', 'back-revise',
  ]) {
    try {
      await check(theme, stage)
      console.log(theme, stage, '通过')
    } catch (error) {
      console.error(theme, stage, error.message)
      failed.push([theme, stage])
    }
  }
  assert.deepEqual(failed, [])
}).then(() => app.exit(0), e => { console.error(e); app.exit(1) })
