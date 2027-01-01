import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { ArrowRight, AtSign, Check, ChevronDown, RotateCcw, X } from 'lucide-react'
import type { AgentProfile, Consultation, ConsultationItem, ConsultationPreview, Model } from './model'
import { Avatar } from './avatar'
import { drafts, recipients, sending, type Recipient } from './chat-drafts'
import { askProgress, ProgressLine } from './role-progress'
import { Modal } from './views'

// 已知岗位后面可以接英文句点或并列岗位。文件扩展名和包路径中的 @ 通常是普通文字。
const token = /(?:^|(?<=[\s，。！？、：；,;:!?"'\p{Ps}\p{Pi}\p{Script=Han}]))[@＠]([^\s@＠，。！？、：；,;!?"'\p{Pe}\p{Pf}]*)/gu
function mentionTokens(text: string, agents: AgentProfile[]) {
  return Array.from(text.matchAll(token), m => {
    const query = m[1].replace(/(?<!\.)\.+$/, '')
    return { from:m.index!, to:m.index! + 1 + query.length, query }
  }).filter(({query}) => {
    if (!/[./\\]/.test(query)) return true
    const lower = query.toLowerCase()
    return agents.some(a => lower.startsWith(a.name.toLowerCase()))
  })
}
export function mentionAt(text: string, caret: number, agents: AgentProfile[] = []) {
  return mentionTokens(text, agents).find(t => t.to === caret) ?? null
}
type Target = NonNullable<ReturnType<typeof mentionAt>> & { replace?: string; picker?: boolean }

export function choices(agents: AgentProfile[], project?: string) {
  const names = new Set<string>()
  const duplicate = new Set<string>()
  for (const a of agents) {
    const name = a.name.toLowerCase()
    if (names.has(name)) duplicate.add(name)
    names.add(name)
  }
  return agents.map(a => ({ a, reason:
    !a.enabled ? '已停用' : duplicate.has(a.name.toLowerCase()) ? '重名，请先改名' :
    a.directory && a.directory !== project ? '无此项目权限' :
    a.executor?.kind !== 'api' ? 'CLI 请用协作计划' : '' }))
}

export function useMentions(m: Model, agents: AgentProfile[], box: RefObject<HTMLTextAreaElement | null>,
  draft: string, setDraft: (s: string) => void, disabled: boolean) {
  const task = m.t.id
  const picks = recipients.get(task) ?? []
  const [target, show] = useState<Target | null>(null)
  const [at, move] = useState(0)
  const [, redraw] = useState(0)
  const composing = useRef(false)
  const filter = useRef<HTMLInputElement>(null)
  const current = drafts.get(task)
  const [literal, markLiteral] = useState<typeof current>()
  const plain = !!current && literal === current
  const pending = !plain && !m.t.chat?.agent && mentionTokens(draft, agents)[0]
  const list = choices(agents, m.t.repo.source)
  const invalid = picks.some(p => !list.some(x => x.a.id === p.id && x.a.rev === p.rev && !x.reason))
  const options = !target || disabled ? [] : list
    .filter(({ a }) => (a.name + ' ' + (a.description ?? '')).toLowerCase().includes(target.query.toLowerCase()))
    .map(({ a, reason }) => ({ a, reason: reason || (picks.some(p => p.id === a.id) ? '已选' :
      picks.length >= 6 && !target.replace ? '已选 6 人' : '') }))
    .sort((a,b) => Number(!!a.reason) - Number(!!b.reason))
  const available = options.filter(x => !x.reason).length
  const open = !!target && !disabled
  const selected = at < available ? at : 0
  const active = open && available ? 'person-' + selected : undefined
  useEffect(() => { if (active) document.getElementById(active)?.scrollIntoView({ block: 'nearest' }) }, [active])
  const reset = (edit: Target | null) => { show(edit); move(0) }
  // 运行中卸载筛选框时不一定触发 blur，结束后不能恢复旧菜单并抢走焦点。
  useEffect(() => {
    if (disabled) {
      composing.current = false
      show(null)
      move(0)
    }
  }, [disabled])
  const follow = (el: HTMLTextAreaElement) => {
    // 原生方向键可能伴随选区事件。相同的光标和文字不能清空菜单或重置高亮。
    if (target?.picker || composing.current) return
    const next = !disabled && el.selectionEnd === el.selectionStart && !(plain && el.value === draft)
      ? mentionAt(el.value, el.selectionStart, agents) : null
    if (next?.from !== target?.from || next?.query !== target?.query) reset(next)
  }
  const update = (next: Recipient[]) => {
    recipients.set(task, next)
    redraw(n => n + 1)
    reset(null)
    box.current?.focus()
  }
  const remove = (id: string) => {
    if (!disabled) update(picks.filter(p => p.id !== id))
  }
  const display = (replace?: string) => {
    const el = box.current
    if (!el || disabled) return
    // 空名单表示用户已经进入选人流程。即使失焦、切页或移除最后一人，也不会悄悄变成普通发送。
    if (!picks.length) recipients.set(task, [])
    // 过滤框独立于正文。粘贴的长句不能因选岗被当成整个名称删除。
    const from = !replace && pending ? pending.from : el.selectionStart
    reset({ from, to: from, query: '', picker: true, replace })
    // 切回窗口时筛选框可能未卸载，autoFocus 只负责首次打开。
    filter.current?.focus()
  }
  const add = (i: number) => {
    if (!target || !options[i] || options[i].reason) return
    const { id, name, rev } = options[i].a
    const p = { id, name, rev }
    let end = target.to
    if (target.picker && !target.replace && pending && target.from === pending.from) {
      const typed = pending.query.toLowerCase()
      if (name.toLowerCase().startsWith(typed)) end = pending.to
      else if (typed.startsWith(name.toLowerCase())) end = pending.from + 1 + name.length
    }
    if (target.from !== end) setDraft(draft.slice(0, target.from) + draft.slice(end))
    update(target.replace ? picks.map(old => old.id === target.replace ? p : old) : [...picks, p])
    requestAnimationFrame(() => box.current?.setSelectionRange(target.from, target.from))
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229 || composing.current) return true
    if (open) {
      if (e.key === 'Escape') { reset(null); box.current?.focus() }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (available) move((selected + (e.key === 'ArrowDown' ? 1 : available - 1)) % available)
      } else if ((e.key === 'Enter' && !e.shiftKey) || (e.key === 'Tab' && available)) {
        if (!e.repeat) add(selected)
      } else return false
    } else if (e.key === 'Backspace' && !draft && picks.length && !disabled) remove(picks[picks.length - 1].id)
    else return false
    e.preventDefault()
    return true
  }
  const menu = open && <div className="skill-menu person-menu">
    <p>{target.replace ? '替换收件岗位' : '选择咨询岗位'}<small>↑ ↓ 选择　回车添加　Esc 关闭</small></p>
    {target.picker && <input ref={filter} autoFocus aria-label="筛选咨询岗位" placeholder="搜索岗位名称或职责"
      role="combobox" aria-expanded="true" aria-controls="person-options" aria-activedescendant={active}
      value={target.query} onChange={e=>reset({...target,query:e.target.value})}
      onCompositionStart={() => { composing.current = true }} onCompositionEnd={() => { composing.current = false }}
      onKeyDown={onKey} onBlur={e => {
        composing.current = false
        // 切到别的应用时保留本窗口的筛选和高亮。真正切换输入控件时才收起。
        if (e.relatedTarget || document.hasFocus()) reset(null)
      }} />}
    {!options.length && <p>{agents.length ? '未找到匹配岗位' : '还没有可选岗位，请先在成员中配置。'}</p>}
    <div role="listbox" id="person-options" aria-label="咨询岗位" onMouseDown={e=>e.preventDefault()}>
      {options.map(({a, reason}, i) => <button type="button" role="option" id={'person-' + i} key={a.id}
        aria-selected={i === selected && !reason} disabled={!!reason} onClick={() => add(i)}>
        <Avatar icon={a.icon} /><b>{a.name}</b><small>{reason || a.executor.model || '岗位默认模型'}</small>
      </button>)}
    </div>
  </div>
  const chips = !!picks.length && <div className="consult-chips">
    {picks.map(p => <span key={p.id}>
      <button className="quiet" disabled={disabled} aria-label={'替换' + p.name} onClick={() => display(p.id)}>{'@' + p.name}<ChevronDown /></button>
      <button className="quiet" disabled={disabled} aria-label={'移除' + p.name} onClick={() => remove(p.id)}><X /></button>
    </span>)}
    {picks.length < 6 && <button className="quiet" disabled={disabled} onClick={() => display()}><AtSign />添加岗位</button>}
  </div>
  const unchosen = open || !!pending || (recipients.has(task) && !picks.length)
  const notice = unchosen && !open && <div className="consult-guard" role="status">
    <span>{disabled ? '当前不能选人' : pending ? '有未确认的 @ 岗位' : '尚未选择咨询岗位'}</span>
    {!disabled && <button className="quiet" onClick={()=>display()}>选择岗位</button>}
    <button className="quiet" onClick={() => {
      if (!picks.length) recipients.delete(task)
      reset(null)
      markLiteral(current)
      redraw(n=>n+1)
      box.current?.focus()
    }}>{picks.length ? '保留为正文' : '返回普通对话'}</button>
  </div>
  return { picks, unchosen, invalid, menu, chips, notice, open:open && !target?.picker, active, follow, onKey, composing,
    resume: () => { if (target?.picker) reset(null) },
    close: () => { composing.current = false; if (!target?.picker) reset(null) }, display }
}

function packetText(body: string) {
  try {
    const { messages } = JSON.parse(body)
    return messages.map((m: { content: string }) => m.content).join('\n\n')
  } catch { return body }
}

export function ConsultPreview({ m, preview }: { m: Model; preview: ConsultationPreview }) {
  const [busy, lock] = useState(false)
  const sent = useRef(false)
  const retry = !!preview.retry
  const close = () => m.send('consult', { action: 'cancel', preview: preview.id })
  const approve = () => {
    if (sent.current || m.failure || m.history) return
    sent.current = true
    lock(true)
    const id = crypto.randomUUID()
    if (!retry) sending.set(m.t.id, { id, bind: '', draft: drafts.get(m.t.id), picks: [],
      consult: { id: preview.id, to: recipients.get(m.t.id) ?? [] } })
    m.send('consult', { action: 'approve', id, preview: preview.id, confirm: true })
  }
  return <Modal title={retry ? '核对单岗补问' : '核对岗位咨询'} close={busy ? undefined : close}>
    <div className="consult-preview">
      <p>只发送以下问题和各自的岗位说明。每人一次请求，可能产生费用。<br />不附带文件、历史、Skills 或其他岗位的回复。</p>
      {preview.changed && <p role="alert">岗位或服务配置已变更。请重新核对接收地址、岗位说明和计费方式。</p>}
      <blockquote>{preview.text}</blockquote>
      {preview.packets.map(p => <details key={p.agentId} open={preview.changed || undefined}>
        <summary><b>{p.title}</b> · {p.billing}<small>{p.detail}</small></summary>
        <pre>{packetText(p.body)}</pre>
      </details>)}
      <div className="actions"><small>v1.{preview.version} · 只读咨询，不作正式复验</small>
        <button disabled={busy} onClick={close}>取消</button>
        <button disabled={busy || !!m.failure || m.history} className="primary" onClick={approve}>确认{retry ? '补问' : '咨询'} {preview.packets.length} 岗<ArrowRight /></button>
      </div>
    </div>
  </Modal>
}

export function ConsultResult({ m, batch, agents }: { m: Model; batch: Consultation; agents?: AgentProfile[] }) {
  const [check, ask] = useState<ConsultationItem>()
  const { t, send, failure, history } = m
  const items = Array.from(new Map(batch.items.map(item => [item.agentId, item])).values())
  const stale = batch.version !== t.versions.length || batch.hash !== t.versions.at(-1)?.hash
  const blocked = !!failure || history || t.readOnly || !!t.op
  const enabled = (id: string) => !agents || agents.some(a => a.id === id && a.enabled)
  const ref = (item: ConsultationItem) => ({ batch: batch.id, attempt: item.id, agentId: item.agentId })
  return <div className="consult-result" role="article" data-message={batch.id}>
    <header>岗位咨询 <small>v1.{batch.version} · {stale ? '历史版本' : '仅供参考'} · 已答复 {items.filter(x => x.status === 'ready').length}/{items.length}</small></header>
    <p>{batch.text}</p>
    {items.map(item => <section key={item.id}>
      <ProgressLine row={askProgress(t, item, !!failure)} />
      {item.summary && <p>{item.summary}</p>}
      {item.error && <p className="consult-error">{item.error}{item.status === 'unknown' && !item.checked && '，请核对账单，系统不会自动重发。'}</p>}
      {item.status === 'unknown' && !item.checked &&
        <button disabled={!!failure || history} onClick={() => ask(item)}>核实请求</button>}
      {!stale && (item.status === 'failed' || item.checked) &&
        (enabled(item.agentId) ?
          <button disabled={blocked} onClick={() => send('consult', { action: 'prepare', retry: ref(item) })}><RotateCcw />只补问{item.title}</button> :
          <p className="consult-error">原岗位已停用或不存在，请先在成员中核对。</p>)}
    </section>)}
    {check && <Modal title="核实咨询结果" close={() => ask(undefined)}>
      <p>{check.title} · {check.detail}</p><p>请先核实服务方账单或官方积分流水。确认后才可以另行预览补问。</p>
      <div className="actions"><button onClick={() => ask(undefined)}>取消</button><button className="primary" disabled={!!failure || history}
        onClick={() => { send('consult', { action: 'acknowledge', ...ref(check), confirm: true }); ask(undefined) }}><Check />已核实，不重发</button></div>
    </Modal>}
  </div>
}
