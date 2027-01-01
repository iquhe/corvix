import type { Data } from './model'
import type { Exchange } from './handoff'
import { draftsUnder, dropDraft, readDraft, rememberDraft } from './form-drafts'

type Row = Exchange['rows'][number]
type Target = Exchange['targets'][number]
export type HandoffDraft = {
  version: number; hash?: string; receiver: string; note: string; picked: Row[]; notice?: string
}

const scope = (source: string, task: string, record = '') => 'handoff:' + JSON.stringify([source, task]) + ':' + record
export const handoffKey = (h: Exchange, source: string) => scope(source, h.task, h.returning ? h.records[0]?.id : undefined)
export const meaningful = (d?: HandoffDraft) => !!(d?.note.trim() || d?.picked.length || d?.receiver)

// 面板关闭后，任务投影只提供交接状态。用上次看到的记录号定位可编辑的交回稿，不能拿旧记录替代。
const returns = new Map<string, string>()
export function rememberPanel(h: Exchange, source: string) {
  const base = scope(source, h.task)
  if (h.returning && !h.closed) returns.set(base, handoffKey(h, source))
  else returns.delete(base)
}

export function hasHandoffs(data: Data) {
  return data.tasks.some(t => {
    if (t.team?.closed || t.parentTeam) return false
    const h = data.handoff?.task === t.id ? data.handoff : undefined
    if (h?.closed) return false
    const status = h ? h.records[0]?.status : t.handoffStatus
    if (status === 'sending' || status === 'unknown') return false
    const base = scope(t.repo?.source ?? '', t.id)
    const back = h ? h.returning : status === 'ready'
    const key = back ? returns.get(base) : base
    if (!key) return false
    const draft = readDraft<HandoffDraft>(key)
    if (back && (draft?.version !== t.versions.length || draft.hash !== t.versions.at(-1)?.hash)) return false
    return meaningful(draft)
  })
}

export function previousNotes(h: Exchange, source: string) {
  const base = scope(source, h.task)
  const current = handoffKey(h, source)
  const readOnly = h.closed || !!h.blocked || ['sending','unknown'].includes(h.records[0]?.status)
  return draftsUnder<HandoffDraft>(base)
    .filter(([key,d]) => meaningful(d) && (readOnly || key !== current))
    .map(([key,d]) => ({ key, note:d.note, version:d.version, back:key !== base }))
}
export const keyOf = (a: Target) => JSON.stringify([a.id, a.rev, a.bind, a.host, a.model, a.service, a.name])
export const emptyHandoff = (h: Exchange): HandoffDraft =>
  ({ version: h.version, hash: h.hash, receiver: '', note: '', picked: [] })

// 任务修订号会随无关操作改变。只要还是同一交付版本，就逐项核对材料和接收人。
export function reconcile(draft: HandoffDraft, h: Exchange) {
  if (h.blocked || h.closed || ['sending','unknown'].includes(h.records[0]?.status)) return draft
  if (draft.version !== h.version || draft.hash !== h.hash)
    return { ...emptyHandoff(h), note: draft.note, notice: '交付版本有变化，请重新选择。' }
  const kept = draft.picked.filter(x => h.rows.some(r => r.id === x.id && r.group === x.group && r.text === x.text))
  const missing = draft.picked.length - kept.length
  const changed = draft.receiver && !h.targets.some(a => keyOf(a) === draft.receiver)
  if (!missing && !changed) return draft
  const why = [missing && missing + ' 项材料的内容', changed && '接手岗位的设置'].filter(Boolean)
  return { ...draft, receiver: changed ? '' : draft.receiver, picked: changed ? [] : kept,
    notice: why.join('和') + '有变化，请重新选择。' }
}

export function saveHandoff(key: string, draft: HandoffDraft) {
  if (draft.note || draft.picked.length || draft.receiver) rememberDraft(key, draft)
  else dropDraft(key)
}

// 只关联已提交操作，不保存预览、批准令牌或请求正文。关闭面板后仍由窗口核对回执。
type Pending = { key: string; draft: HandoffDraft; task: string; record: string; status: 'sent' | 'returned' | 'archived' }
const pending = new Map<string, Pending>()
export function trackHandoff(id: string, action: string, h: Exchange, key: string) {
  const draft = readDraft<HandoffDraft>(key)
  if (!draft || (action !== 'approve' && action !== 'archive')) return
  // 核实未知记录后归档，不代表放弃同任务里另写的交接说明。
  if (action === 'archive' && !h.returning) return
  const status = action === 'archive' ? 'archived' : h.returning ? 'returned' : 'sent'
  const record = status === 'sent' ? h.preview?.id : h.records[0]?.id
  if (record) pending.set(id, { key, draft, task:h.task, record, status })
}

export function settleHandoff(id?: string, data?: Data) {
  if (!id) { pending.clear(); return }
  const p = pending.get(id)
  pending.delete(id)
  if (!p || readDraft(p.key) !== p.draft || data?.outage || data?.handoff?.task !== p.task) return
  const source = data.tasks.find(t => t.id === p.task)?.repo.source ?? ''
  const key = scope(source, p.task, p.status === 'sent' ? undefined : p.record)
  if (key !== p.key) return
  const row = data.handoff.records.find(r => r.id === p.record)
  if (!row || row.version !== p.draft.version || row.hash !== p.draft.hash) return
  if (p.status === 'sent' ? ['sending','ready'].includes(row.status) :
    row.status === p.status && (p.status !== 'returned' || !!row.result)) dropDraft(p.key)
}
