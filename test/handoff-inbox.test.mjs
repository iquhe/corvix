import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { build } from 'esbuild'

const out=await build({
  stdin:{resolveDir:path.resolve(import.meta.dirname,'../src'),contents:`
    export * from './task-queue'
    export * from './project-overview'
    export { teamProjects } from './palette-search'
  `}, bundle:true, format:'esm', write:false,
})
const {taskQueue, projectOverview, teamProjects, matchesHandoff}=
  await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'))

const chat=(id,handoffStatus='ready',extra={})=>({
  id, handoffStatus, mode:'chat', type:'repo', title:'订单导出', rev:3, repo:{source:'/private/orders'},
  versions:[{hash:'v1'}], ...extra,
})
const team={people:[],at:1}
const turn={id:'parent',round:1,rev:'turn-1',stage:'accept',turns:[],status:'待验收'}
const ids=rows=>rows.map(r=>r.id)

test('在非当前项目收到回复或结果未知时也进入待办，保留任务中心原计数',()=>{
  const a=chat('a'), b=chat('b','unknown')
  const tasks=[a,b,a, ...['sending','returned','archived','failed'].map(s=>chat(s,s)),
    chat('child','ready',{parentTeam:'parent'}),chat('orphan','ready',{team}),chat('empty','ready',{versions:[]}),
    chat('broken','ready',{scanError:true}),chat('wrong','ready',{mode:undefined})]
  const q=taskQueue({tasks})
  assert.deepEqual(ids(q.inbox.pending),['b','a'])
  assert.equal(q.items.size,0)
  assert.equal(q.pending.length,0)
  const [project]=projectOverview(q)
  assert.deepEqual(ids(project.待处理),['a'])
  assert.deepEqual(ids(project.异常),['b'])
})

test('协作任务同时要批准和核实交接时仍只计一次，已结束任务无交接提醒',()=>{
  const parent=chat('parent','unknown',{team,op:{id:'work',pending:{id:'req'}}})
  const view={...turn,stage:'',turns:[{id:'work',role:'dev',round:1,task:'parent',active:true,pending:true}]}
  const q=taskQueue({tasks:[parent,chat('other','unknown')],teams:[view]})
  assert.deepEqual(ids(q.inbox.pending),['parent','other'])
  assert.equal(q.inbox.pending[0].handoff.status,'unknown')
  assert.equal(q.items.get('parent').label,'待批准')
  const [row]=projectOverview(q)
  assert.deepEqual(ids(row.待处理),['parent'])
  assert.deepEqual(ids(row.异常),['other'])
  const closed=taskQueue({tasks:[{...parent,team:{...team,closed:{accepted:true}}}],teams:[{...turn,status:'已完成'}]})
  assert.equal(closed.inbox.pending.length,0)
})

test('同名项目和标题显示短编号，遇到前缀碰撞继续区分，不显示父目录',()=>{
  const a=chat('sameab1'), b=chat('sameab2','unknown',{repo:{source:'D:/secret/orders'}})
  const q=taskQueue({tasks:[a,b]})
  const labels=teamProjects(q,q.inbox.rows)
  assert.equal(labels.get(a.id).name,'orders')
  assert.notEqual(labels.get(a.id).code,labels.get(b.id).code)
  assert.equal(projectOverview(q).length,2)
  assert.doesNotMatch(JSON.stringify([...labels.values()]),/private|secret/)
})

test('选择回执必须仍是当前任务、当前交接状态和当前交付版本',()=>{
  const a=chat('a')
  const d={tasks:[a],history:0,selected:'a',epoch:8}
  const target=taskQueue(d).inbox.pending[0].handoff
  assert.equal(matchesHandoff(d,target),true)
  for(const diff of [{selected:'b'},{history:1},{outage:'忙'},{tasks:[]}]){
    assert.equal(matchesHandoff({...d,...diff},target),false)
  }
  for(const diff of [{rev:4},{versions:[{hash:'v2'}]},{versions:[...a.versions,...a.versions]},
    {handoffStatus:'unknown'},{handoffStatus:'returned'},{repo:{source:a.repo.source,sourceId:'new-id'}},{repo:{source:'/private/other/orders'}},{parentTeam:'t'}]){
    assert.equal(matchesHandoff({...d,tasks:[{...a,...diff}]},target),false)
  }
})

test('打开交接的第二次回执必须来自原任务、当前记录且没有旧批准',()=>{
  const a=chat('a')
  const target=taskQueue({tasks:[a]}).inbox.pending[0].handoff
  const panel={task:'a',rev:3,version:1,hash:'v1',returning:true,records:[{status:'ready',version:1,hash:'v1',stale:false}]}
  const d={tasks:[a],selected:'a',history:0,handoff:panel}
  assert.equal(matchesHandoff(d,target,true),true)
  for(const patch of [{task:'b'},{version:2},{hash:'v2'},{rev:5},{closed:true},{preview:{id:'old'}},
    {records:[]},{returning:false},...['unknown','returned','archived'].map(status=>({records:[{status}]})),
    {records:[{...panel.records[0],stale:true}]},{records:[{...panel.records[0],hash:'v2'}]}]){
    assert.equal(matchesHandoff({...d,handoff:{...panel,...patch}},target,true),false)
  }
})

async function inboxRenderer() {
  const out=await build({
    stdin:{resolveDir:path.resolve(import.meta.dirname,'../src'),contents:`
      export { createElement } from 'react'
      export { renderToStaticMarkup } from 'react-dom/server'
      export { InboxPanel } from './desk'
    `},bundle:true,format:'cjs',platform:'node',jsx:'automatic',write:false,loader:{'.svg':'dataurl','.css':'empty'},
  })
  const {createRequire}=await import('node:module')
  const {runInThisContext}=await import('node:vm')
  const mod={exports:{}}
  runInThisContext('(function(module,exports,require){'+out.outputFiles[0].text+'\n})')(mod,mod.exports,createRequire(import.meta.url))
  const {createElement,renderToStaticMarkup,InboxPanel}=mod.exports
  return queue=>renderToStaticMarkup(createElement(InboxPanel,{queue,blocked:true}))
}
const renderInbox=await inboxRenderer()

test('执行中或失败且没有协作待办时，交接提醒仍保留协作入口和状态',()=>{
  for(const status of ['执行中','失败']) {
    const parent=chat('parent','unknown',{team})
    const view={...turn,status,stage:''}
    const q=taskQueue({tasks:[parent],teams:[view]})
    assert.equal(q.items.size,0)
    assert.equal(q.inbox.pending.length,1)
    const html=renderInbox(q)
    assert.match(html,/class="inbox-pair"/)
    assert.ok(html.includes('>'+status+'</span>'))
    assert.match(html,/第 1 轮/)
    assert.match(html,/交接结果未知/)
    assert.equal(html.match(/<b>订单导出/g)?.length,1)
  }
})

test('同名项目的不同标题也显示与项目视图一致的编号，重排不改变编号',()=>{
  const a=chat('a','ready',{repo:{source:'/private/one/orders',sourceId:'s1'},title:'修复登录'})
  const b=chat('b','unknown',{repo:{source:'D:/secret/two/orders',sourceId:'s2'},title:'核对导出字段'})
  const c=chat('c','ready',{repo:a.repo,title:'检查附件'})
  for(const tasks of [[a,b,c],[c,b,a],[b,c,a]]) {
    const q=taskQueue({tasks})
    const html=renderInbox(q)
    const names=projectOverview(q)
    for(const t of tasks) {
      const row=names.find(r=>[...r.待处理,...r.异常].some(x=>x.id===t.id))
      assert.equal(row.name,t===b?'orders · 2':'orders · 1')
      assert.ok(html.split('<b>'+t.title)[1].split('</b>')[0].includes('<bdi>'+row.name+'</bdi>'),t.title)
    }
    assert.doesNotMatch(html,/private|secret|#s1|#s2/)
  }
})

test('同名目录下普通协作不因交接提示增加标签，重名任务仍有短码',()=>{
  const a=chat('parent',null,{team,title:'复核发票',repo:{source:'/one/orders'}})
  const b=chat('first','ready',{repo:{source:'/two/orders'}})
  const c=chat('second','unknown',{repo:b.repo})
  const html=renderInbox(taskQueue({tasks:[a,b,c],teams:[turn]}))
  assert.match(html,/<b>复核发票<\/b>/)
  assert.equal(html.match(/<bdi>orders · 2<\/bdi>/g)?.length,2)
  assert.match(html,/#first/)
  assert.match(html,/#second/)
})

test('同任务只渲染一处标题，原审批和交接各有只读入口，路径不能进入提醒',()=>{
  const parent=chat('parent','ready',{team,op:{id:'work',pending:{id:'approval'}}})
  const view={...turn,stage:'',turns:[{id:'work',role:'dev',round:1,active:true,pending:true,task:'parent'}]}
  const q=taskQueue({tasks:[parent,chat('second','unknown',{title:'核对 /Users/secret/example.txt'})],teams:[view]})
  const html=renderInbox(q)
  assert.equal(html.match(/<b>订单导出/g)?.length,1)
  assert.match(html,/待批准/)
  assert.match(html,/交接结果未知/)
  assert.match(html,/待交回/)
  assert.doesNotMatch(html,/secret|private|example\.txt/)
  assert.equal(html.match(/<button disabled="" class="inbox-handoff"/g)?.length,2)
})
