// 复用工作台的隔离窗口和合成投影，测试与演练都不向调度器提交命令。
const assert = require('node:assert/strict')

function sample(parent, view, flow) {
  const nodes = [
    { id:'build', kind:'step', title:'完成导出', roles:['dev'], needs:[] },
    { id:'check', kind:'parallel', title:'独立复验', roles:['qa','arch'], needs:['build'] },
    { id:'gate', kind:'approval', title:'确认交付', roles:[], needs:['check'] },
  ]
  const [dev, qa, arch] = view.turns.map((t,i)=>({...t, kind:i?'check':'dev',
    node:flow ? (i?'check':'build') : undefined }))
  const turns = [dev, {...qa,id:'question',verdict:'提问',summary:'空备注怎么处理？'},
    {...arch,id:'error',phase:'非零退出',verdict:undefined,summary:'上次连接中断'}, qa, arch]
  if (flow) {
    nodes.unshift({id:'before',kind:'step',title:'复现问题',roles:['qa'],needs:[]})
    nodes[1].needs=['before']
    turns.unshift({...qa,id:'before-qa',node:'before',summary:'已复现空值问题'})
  }
  turns.push({...qa,id:'skipped',skipped:true,verdict:undefined,summary:'取消派发'})
  if (!flow) turns.push({...qa,kind:'ask',id:'ask',verdict:undefined,summary:'仅供参考的咨询'})
  turns.push({...qa,id:'prior',round:0,summary:'旧轮记录'})
  const team = {...parent.team, flow:flow?{version:1,title:'复验流程',nodes,approvals:[],resets:[]}:undefined}
  const operations = turns.map(({id,at,phase})=>({id,consumed:at,ended:at+500,phase}))
  const rows = nodes.map(n=>({id:n.id,status:n.id==='gate'?'approval':'done',pending:[]}))
  return { tasks:[{...parent,team,operations}], teams:[{...view,turns,...(flow ? {gate:'gate',stage:'',rows} : {})}] }
}

module.exports = async ({win,js,frame,click,close,see,shot,rail,data,update,task,parent,view})=>{
  const manual = process.argv.includes('--manual')
  const resize = async (w,h)=>{
    win.setContentSize(w,h)
    await frame()
    assert.deepEqual(await js(()=>[innerWidth,innerHeight]),[w,h])
  }
  const project = '.desk-compose [aria-label="项目对话"]'
  const visible = async sel=>assert.ok(await js(s=>{
    const node=document.querySelector(s)
    const b=node.getBoundingClientRect()
    return b.left>=0 && b.top>=0 && b.right<=innerWidth && b.bottom<=innerHeight &&
      node.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))
  },sel),sel)
  const show = async delta=>{Object.assign(data,delta);update();await frame()}
  const configured = {...data.settings, profiles:[{id:'text',name:'本机演练',keySet:true,model:'example',check:{ok:true,tools:true}}]}
  if (manual) {
    await resize(1280,810)
    if (process.argv.includes('--gate')) await show(sample(parent,view,true))
    win.showInactive()
    console.log('演练就绪',process.pid)
    await new Promise(resolve=>win.once('closed',resolve))
    return
  }
  const fresh=data.settings
  for(const [width,height] of [[1280,810],[720,520]]){
    await resize(width,height)
    for(const [mode,tasks,settings,outage] of [
      ['首次',[],fresh,''], ['已配置',[],configured,''], ['已有项目',[task],configured,''],
      ['无模型',[task],fresh,''], ['失联',[],fresh,'连接已中断'],
    ]){
      await show({tasks,settings,outage,teams:[],tools:mode==='无模型'?{status:'missing'}:undefined})
      const state=await js(()=>{
        const links=[...document.querySelectorAll('.desk-list button,.desk-home button')]
          .filter(b=>/^(新建)?项目对话$/.test(b.getAttribute('aria-label') || b.textContent.trim()))
        return {count:links.length,disabled:links.every(b=>b.disabled),
          setup:document.querySelectorAll('.first-use button').length,
          overflow:document.documentElement.scrollWidth-innerWidth}
      })
      console.log(width,mode,state)
      assert.equal(state.count,2)
      assert.equal(state.disabled,!!outage)
      assert.equal(state.overflow,0)
      assert.equal(state.setup,mode==='已配置'||mode==='已有项目'?0:2)
      await visible(project)
      await visible('.desk-compose textarea')
      await visible('[title="查看 Skills"]')
      if(mode==='已有项目')assert.ok(await js(()=>!!document.querySelector('[aria-label*="里开始新对话"]')))
      if(mode==='首次')await shot('first-'+width)
    }
    await show({tasks:[],settings:fresh,outage:''})
    await click(project)
    await see('dialog[open] input')
    await close()
  }
  await resize(1280,810)
  const copy=[]
  for(const key of ['sessions','workspace']){
    await rail(key)
    await see('.empty h2')
    copy.push(await js(()=>document.querySelector('.empty h2').innerText))
  }
  assert.notEqual(...copy)
  await rail('templates')
  await see('.wf-choose')
  assert.equal(await js(()=>!!document.querySelector('.wf-inspector')),false)
  await visible('.wf-choose .primary')
  await shot('templates')
  await resize(720,520)
  await visible('.wf-choose .primary')
  await visible('.wf-choose .wf-edit')
  await click('.wf-library button[aria-pressed=false]')
  await click('.wf-choose .primary')
  await see('.wf-setup')
  assert.match(await js(()=>document.querySelector('.wf-setup').innerText),/缺陷修复/)
  await close()
  await click('.wf-choose .wf-edit')
  await see('.wf-inspector')
  await close()
  for (const flow of [false,true]) {
    await show(sample(parent,view,flow))
    await see('.tc-next button.primary')
    await click('.tc-next button.primary')
    await see('dialog .round-result')
    await resize(720,520)
    const current=await js(()=>document.querySelector('.round-result').innerText)
    assert.match(current,/测试工程师[\s\S]*通过/)
    assert.match(current,/金额未知/)
    assert.doesNotMatch(current,/非零退出|空备注怎么处理|仅供参考的咨询|取消派发|旧轮记录/)
    if (flow) assert.match(current,/复现问题[\s\S]*已复现空值问题[\s\S]*独立复验[\s\S]*18 项回归用例全部通过/)
    await visible('dialog .actions .primary')
    await resize(1280,810)
    if(flow)await shot('decision')
    await click('dialog .round-result summary')
    const history=await js(()=>document.querySelector('.round-result details').innerText)
    assert.match(history,/非零退出/)
    assert.match(history,/空备注怎么处理/)
    assert.match(history,/取消派发/)
    assert.doesNotMatch(history,/旧轮记录/)
    if(!flow)assert.match(history,/仅供参考的咨询/)
    await show({teams:[{...data.teams[0],rev:'changed'}]})
    await see('dialog [role=alert]')
    assert.equal(await js(()=>!!document.querySelector('dialog .primary')),false)
    await close()
  }
}
