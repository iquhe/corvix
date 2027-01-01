import type { Task } from './model'
import { inboxTitle, type InboxRow } from './handoff-inbox'
import type { taskQueue } from './task-queue'
import { projectName, teamProjects, type Project } from './palette-search'

type Queue = ReturnType<typeof taskQueue>
export const columns = ['执行中', '待处理', '异常'] as const
export type Column = typeof columns[number]
type ProjectRow = { key: string; name: string } & Record<Column, InboxRow[]>

// 以收件箱已经核对过的待办为准。待批准优先，工作流有提问时也不能仅凭“失败”二字判断。
function category(row: InboxRow, task: Task, action?: string): Column | undefined {
  const status = row.team?.status
  if (task.team?.closed?.accepted === false || status === '已完成' || status === '已关闭') return
  if (row.chat) return row.chat.label === '待核实' ? '异常' : '待处理'
  if (action === '待批准') return '待处理'
  if (action === '待核实' || row.handoff?.status === 'unknown') return '异常'
  if (action || row.handoff) return '待处理'
  if (status === '失败') return '异常'
  if (status === '执行中') return '执行中'
}

// 目录身份不随任务工作树变化。旧记录缺少身份时用来源路径分组，路径只用作内部键。
function projectKey(task: Task) {
  if (!projectName(task)) return 'independent'
  const repo = task.repo
  if (repo && 'sourceId' in repo && typeof repo.sourceId === 'string' && repo.sourceId) return 'id:' + repo.sourceId
  const source = repo?.source ?? ''
  return 'dir:' + (/^[A-Za-z]:[\\/]/.test(source) ? source.replace(/\\/g, '/') : source).replace(/\/+$/, '')
}

// 项目编号看来源，任务短码看重名标题。只修改显示名，保留普通协作原来的提示条件。
export function inboxProjects(queue: Queue) {
  const { rows, byId } = queue.inbox
  const hints = teamProjects(queue, rows, task => inboxTitle(task, byId.get(task.id)))
  const groups = new Map<string, Map<string, Project[]>>()
  for (const [id, hint] of hints) {
    const name = (hint.name || '独立空间').normalize('NFC').toLowerCase()
    const sources = groups.get(name) ?? new Map<string, Project[]>()
    const key = projectKey(queue.tasks.get(id)!)
    const items = sources.get(key) ?? []
    items.push(hint)
    sources.set(key, items)
    groups.set(name, sources)
  }
  for (const sources of groups.values()) {
    if (sources.size < 2) continue
    const keys = [...sources.keys()].sort()
    for (const [index, key] of keys.entries()) {
      for (const hint of sources.get(key)!) {
        hint.name = (hint.name || '独立空间') + ' · ' + (index + 1)
      }
    }
  }
  return hints
}

export function projectOverview(queue: Queue, projects = inboxProjects(queue)) {
  const rows = new Map<string, ProjectRow>()
  for (const view of queue.inbox.rows) {
    const task = queue.tasks.get(view.id)!
    const column = category(view, task, queue.items.get(view.id)?.label)
    if (!column) continue
    const name = projects.get(view.id)!.name
    const key = projectKey(task)
    let row = rows.get(key)
    if (!row) {
      row = { key, name: name || '独立空间', 执行中: [], 待处理: [], 异常: [] }
      rows.set(key, row)
    }
    row[column].push(view)
  }

  const priority = (item: InboxRow) => item.priority ?? 99
  const attention: ProjectRow[] = []
  const running: ProjectRow[] = []
  for (const row of rows.values()) {
    row.待处理.sort((a,b) => priority(a) - priority(b))
    row.异常.sort((a,b) => priority(a) - priority(b))
    if (row.待处理.length || row.异常.length) attention.push(row)
    else running.push(row)
  }
  return attention.concat(running)
}
