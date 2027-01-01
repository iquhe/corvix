import assert from 'node:assert/strict'
import test from 'node:test'
import path from 'node:path'
import { createRequire } from 'node:module'
import { runInThisContext } from 'node:vm'
import { build } from 'esbuild'

const out = await build({
  stdin:{resolveDir:path.resolve(import.meta.dirname,'../src'),contents:`
    export { createElement } from 'react'
    export { renderToStaticMarkup } from 'react-dom/server'
    export { InboxPanel } from './desk'
    export * from './task-queue'
    export * from './project-overview'`},
  bundle:true, format:'cjs', platform:'node',jsx:'automatic',write:false,loader:{'.svg':'dataurl','.css':'empty'},
})
const mod={exports:{}}
runInThisContext('(function(module,exports,require){'+out.outputFiles[0].text+'\n})')(mod,mod.exports,createRequire(import.meta.url))
const {createElement,renderToStaticMarkup,InboxPanel,taskQueue,projectOverview,matchesChat}=mod.exports
const html=q=>renderToStaticMarkup(createElement(InboxPanel,{queue:q,blocked:true}))
const operation={id:'op1',kind:'chat',version:1,generation:2,phase:'执行中',pending:{
  id:'private-request',kind:'command',at:10,cmd:'secret-command',args:['sensitive-arg'],cwd:'/private/development',
}}
const chat=(id,op={},changes={})=>({
  id, title:'核对订单', type:'repo', mode:'chat', rev:7, versions:[{hash:'v1'}],chat:{access:'write'},
  repo:{source:'/private/'+id+'/orders',sourceId:id},op:{...operation,...op},...changes,
})
const inbox=(...tasks)=>taskQueue({tasks})
const ids=rows=>rows.map(x=>x.id)

test('普通对话单独计入收件箱，旧批准在重启后仅提示核实，协作和岗位不会重复计入',()=>{
  const q=inbox(chat('b',{phase:'重启待核实'}),chat('a'),chat('a'),chat('child',{},{parentTeam:'parent'}),
    chat('parent',{},{team:{people:[]}}),chat('agent',{},{chat:{agent:{id:'qa'}}}))
  assert.deepEqual(ids(q.inbox.pending),['a','b'])
  assert.equal(q.inbox.pending[0].chat.label,'待批准')
  assert.equal(q.inbox.pending[1].chat.label,'待核实')
  assert.equal(q.inbox.pending[1].chat.hint,'查看重启后的执行')
  assert.equal(q.pending.length,0)
  assert.equal(q.items.size,0)
  const view=projectOverview(q)
  assert.equal(view.length,2)
  assert.deepEqual(ids(view.find(x=>x.name==='orders · 1').待处理),['a'])
  assert.deepEqual(ids(view.find(x=>x.name==='orders · 2').异常),['b'])
})

test('普通请求只带处理原因，遮蔽、暂停与人工核实不提供批准捷径',()=>{
  for(const [kind,label] of [['command','待批准'],['patch','待批准'],['escalate','待批准'],['conflict','待决定'],['limit','待决定']]){
    const q=inbox(chat('a',{pending:{...operation.pending,kind}}))
    assert.equal(q.inbox.pending[0]?.chat?.label,label)
  }
  const masked=html(inbox(chat('a',{masked:'private-request'},{title:'查看 /private/file.txt'})))
  assert.match(masked,/仅可拒绝/)
  assert.doesNotMatch(masked,/待批准|file\.txt|private|secret-command|sensitive-arg|development|agent-decide/)
})

test('待核实按中断原因显示固定提示，异常阶段和旧申请内容不回显',()=>{
  for(const [phase,hint] of [
    ['重启待核实','查看重启后的执行'],
    ['失联 · 只读','查看失联的执行'],
    ['正在停止','查看停止结果'],
    ['停止后待核实','查看停止结果'],
    ['状态未知 · 停止未确认','查看停止结果'],
    ['进程组仍在运行 · 待核实','查看核实提示'],
    ['状态未知','查看核实提示'],
    ['重启待核实 · pid=123 secret-command','查看核实提示'],
  ]){
    const observation=phase==='正在停止'?{leader:false,group:false}:undefined
    const q=inbox(chat('a',{phase,observation}))
    assert.equal(q.inbox.pending[0]?.chat?.label,'待核实')
    assert.equal(q.inbox.pending[0].chat.hint,hint)
    const view=html(q)
    assert.ok(view.includes(hint))
    assert.ok(!view.includes(phase))
    assert.doesNotMatch(view,/待批准|查看命令|pid=123|secret-command|sensitive-arg|private-request/)
  }
  assert.equal(inbox(chat('a',{phase:'正在停止'})).inbox.pending.length,0)
})

test('正常运行、已撤回、无有效操作、残缺与仅请求停止时不误报',()=>{
  for(const op of [{pending:undefined},{pending:{kind:'patch'}},{pending:{id:'p',kind:'other'}},{ended:10},
    {phase:'正在停止',stopping:true},{phase:'等待进程组退出'},{stopping:true},{kind:'review'},{id:''},{generation:0},{version:0}]){
    assert.equal(inbox(chat('a',op)).inbox.pending.length,0)
  }
  for(const diff of [{type:'refund'},{op:undefined},{mode:undefined},{chat:undefined},{repo:undefined},{versions:[]},{rev:undefined},{title:null}])
    assert.equal(inbox(chat('a',{},diff)).inbox.pending.length,0)
})

test('已有交接时同一任务计一次，保留两个入口，审批优先，核实归入异常',()=>{
  const q=inbox(chat('b',{phase:'失联 · 只读'},{handoffStatus:'ready'}),chat('a',{},{handoffStatus:'unknown'}))
  assert.deepEqual(ids(q.inbox.pending),['a','b'])
  assert.equal(q.inbox.pending[0].handoff.status,'unknown')
  const view=projectOverview(q)
  assert.deepEqual(ids(view.find(x=>x.name==='orders · 1').待处理),['a'])
  assert.deepEqual(ids(view.find(x=>x.name==='orders · 2').异常),['b'])
  const s=html(q)
  assert.equal(s.match(/class="inbox-pair"/g)?.length,2)
  assert.equal(s.match(/<b>核对订单/g)?.length,2)
  assert.equal(s.match(/<button disabled="" class="inbox-chat"/g)?.length,2)
  assert.equal(s.match(/<button disabled="" class="inbox-handoff"/g)?.length,2)
  assert.doesNotMatch(s,/private-request|secret-command|sensitive-arg|development/)
})

test('点击只接纳本次选择的原对话、版本、操作代次和申请编号，旧回执和新申请均拒绝',()=>{
  const t=chat('a')
  const target=inbox(t).inbox.pending[0]?.chat
  assert.ok(target)
  const d={tasks:[t],selected:'a',chat:{task:'a'},history:0,epoch:9}
  assert.equal(matchesChat(d,target),true)
  for(const change of [{outage:'busy'},{history:1},{chat:null},{chat:{task:'b'}},{selected:'b'},{tasks:[]}]){
    assert.equal(matchesChat({...d,...change},target),false)
  }
  for(const change of [{rev:8},{repo:{...t.repo,sourceId:'copy'}},{repo:{...t.repo,source:'other'}},{versions:[{hash:'v2'}]},
    {versions:[...t.versions,...t.versions]},{parentTeam:'other'},{chat:{agent:{id:'new'}}}])
    assert.equal(matchesChat({...d,tasks:[{...t,...change}]},target),false)
  for(const change of [{generation:3},{id:'op2'},{pending:undefined},{pending:{...operation.pending,id:'changed'}},
    {pending:{...operation.pending,kind:'patch'}},{masked:operation.pending.id},{phase:'重启待核实'},{version:2}])
    assert.equal(matchesChat({...d,tasks:[chat('a',change)]},target),false)
})
