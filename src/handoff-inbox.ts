import type { Task, TeamView } from './model'
import { chatReminder, type ChatReminder } from './chat-inbox'

export type HandoffTarget = {
  task: string; status: 'ready' | 'unknown'; rev: number; version: number; hash: string
  source?: string; sourceId?: string; team: boolean
}
export type InboxRow = { id: string; team?: TeamView; chat?: ChatReminder; handoff?: HandoffTarget; priority?: number }

// 调度器已过滤过期的待交回记录。这里只取定位标识，不能为了展示提醒打开面板或读取材料。
function target(t: Task, team?: TeamView): HandoffTarget | undefined {
  const status = t.handoffStatus
  if (status !== 'ready' && status !== 'unknown') return
  if (t.type !== 'repo' || t.mode !== 'chat' || t.parentTeam || t.team?.closed || !!t.team !== !!team ||
      team?.status === '已完成' || team?.status === '已关闭' || typeof t.title !== 'string' ||
      !Number.isSafeInteger(t.rev) || !Array.isArray(t.versions) || !t.versions.at(-1)?.hash) return
  if (status === 'ready' && (t.scanError || t.issue)) return
  return { task:t.id, status, rev:t.rev, version:t.versions.length, hash:t.versions.at(-1)!.hash,
    source:t.repo?.source, sourceId:t.repo && 'sourceId' in t.repo && typeof t.repo.sourceId === 'string' ? t.repo.sourceId : undefined,
    team:!!team }
}

// 项目对话标题可能来自首条消息。带路径的标题不在其他项目的提醒中展开。
export function inboxTitle(task: Task, row?: InboxRow) {
  return (row?.handoff || row?.chat) && /[\\/]/.test(task.title) ? (task.team ? '协作任务' : '项目对话') : task.title
}

// 收件箱按来源任务合并。任务中心继续使用原来的协作队列，不把普通对话伪造成协作任务。
export function collectInbox(tasks: Map<string, Task>, teams: TeamView[], actions: Map<string, {priority:number}>) {
  const byId = new Map<string, InboxRow>()
  for (const team of teams) {
    if (!byId.has(team.id)) byId.set(team.id, { id:team.id, team, priority:actions.get(team.id)?.priority })
  }
  for (const t of tasks.values()) {
    const row = byId.get(t.id)
    const handoff = target(t, row?.team)
    const chat = chatReminder(t)
    if (!handoff && !chat) continue
    const priority = chat ? (chat.label === '待核实' ? 1 : 0)
      : Math.min(row?.priority ?? Infinity, handoff?.status === 'unknown' ? 1 : 2)
    byId.set(t.id, { ...row, id:t.id, handoff, chat, priority })
  }
  const rows = [...byId.values()]
  const pending = rows.filter(r => r.priority !== undefined).sort((a,b) => a.priority! - b.priority!)
  return { rows, pending, byId }
}
