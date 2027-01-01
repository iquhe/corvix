import { useEffect, useReducer } from 'react'
import { replyKey } from './reply-draft'
import { inboxProgress } from './inbox-progress'
import type { Job, ReviewScope, Task, TeamView } from './model'

const labels = { retry:'重试', reply:'答复', first:'首次派发' }

// 只记当前窗口的选择，不缓存批准或正文。按版本和收件人核对，普通刷新不影响选择。
type Memory = {
  version: string
  selected?: { kind: ReviewScope; key: string }
  ask?: { role: Job; key: string }
  files: Map<ReviewScope, { key: string; picked: Set<string> }>
}
const byTask = new Map<string, Memory>()

export function useReviewScope(task: Task, view: TeamView, files: {file:string; layer?:string}[]) {
  const [, redraw] = useReducer(n => n + 1, 0)
  const tip = task.versions.at(-1)!
  const version = JSON.stringify([task.versions.length, tip.hash, view.round])
  const prior = byTask.get(task.id)
  const memory: Memory = prior?.version === version ? prior : { version, files:new Map() }
  const save = () => { byTask.set(task.id, memory); redraw() }
  useEffect(() => {
    const last = byTask.get(task.id)
    if (task.team?.closed || (last && last.version !== version)) byTask.delete(task.id)
  }, [task.id, task.team?.closed, version])

  const groups = view.reviewGroups ?? []
  const choices = groups.map(group => {
    const plan = view.next?.length
      ? { ...view, next:view.next.filter(x => group.roles.includes(x.role)) }
      : { ...view, roles:group.roles }
    return { plan, kind:group.kind, key:replyKey(task, plan, '') }
  })
  const chosen = choices.find(x => x.kind === view.preview?.reviewScope)
    ?? choices.find(x => x.kind === memory.selected?.kind && x.key === memory.selected.key)
    ?? choices[0]
  const plan = chosen?.plan ?? view
  const kind = chosen?.kind ?? 'first'
  const key = chosen?.key ?? replyKey(task, plan, '')
  const saved = memory.files.get(kind)
  // 文件可能在投影中重排。按层次与文件名恢复，再映射到本次投影的下标。
  const identity = (i: number) => JSON.stringify([files[i].layer, files[i].file])
  const selected = key && saved?.key === key
    ? files.flatMap((_,i) => saved.picked.has(identity(i)) ? [i] : [])
    : tip.diff.map((_,i) => i)
  const ask = memory.ask
  const to = ask && ask.key === replyKey(task, view, ask.role) ? ask.role : '' as const
  return {
    plan, kind:chosen?.kind, mixed:groups.length > 1, selected, to,
    choose(next: ReviewScope) {
      const id = choices.find(x => x.kind === next)?.key
      memory.selected = id ? { kind:next, key:id } : undefined
      save()
    },
    target(role: Job | '') {
      const id = replyKey(task, view, role)
      memory.ask = role && id ? { role, key:id } : undefined
      save()
    },
    pick(indices: number[]) {
      if (!key) return
      memory.files.set(kind, { key, picked:new Set(indices.map(identity)) })
      save()
    },
    reset() {
      if (view.preview?.kind === 'ask') memory.ask = undefined
      else if (view.preview?.kind === 'check') {
        if (memory.files.get(kind)?.key === key) memory.files.delete(kind)
        if (memory.selected?.kind === kind && memory.selected.key === key) memory.selected = undefined
      }
      redraw()
    },
  }
}

type Props = { task: Task; view: TeamView; scope: ReturnType<typeof useReviewScope>; disabled: boolean }

export function ReviewChoices({ task, view, scope, disabled }: Props) {
  const progress = inboxProgress(task, view)
  if (!progress && !scope.mixed) return null
  return <div className="review-choices">
    {progress && <div className="review-states" aria-label="本轮岗位结论">
      {progress.rows.map(({turn,title,state}) => <span key={turn.id}>
        <bdi>{title}</bdi> · {state === '有提问' ? '待答复' : state === '已通过' ? '已通过，不重发' : state}
      </span>)}
    </div>}
    {scope.mixed && <div role="group" aria-label="分开确认复验范围">
      {view.reviewGroups!.map(({kind,roles}) => <button type="button" key={kind} aria-pressed={scope.kind===kind}
        disabled={disabled} onClick={() => scope.choose(kind)}>
        {labels[kind]} · {roles.map(r=>task.team!.people.find(p=>p.role===r)!.title).join('、')}
      </button>)}
    </div>}
  </div>
}

export function ReviewNotice({ task, view }: Pick<Props,'task'|'view'>) {
  const preview = view.preview
  if (!preview?.reviewScope || preview.kind !== 'check') return null
  const who = preview.packets.map(p => task.team!.people.find(a => a.role === p.role)!.title)
  return <strong className="review-notice">{labels[preview.reviewScope]} · 仅发给{who.join('、')}。
    {preview.reviewScope === 'retry' ? '请核对上次结果和账单，确认后可能再次计费。' :
      preview.reviewScope === 'reply' ? '答复仅发送给本次提问岗，确认后可能再次计费。' : '不包含其他岗位的答复或重试。'}
  </strong>
}
