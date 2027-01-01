import type { Task } from './model'
import type { InboxRow } from './handoff-inbox'
import type { taskQueue } from './task-queue'
import { projectName } from './palette-search'

type Queue = ReturnType<typeof taskQueue>
export const columns = ['执行中', '待处理', '异常'] as const
export type Column = typeof columns[number]
type ProjectRow = { key: string; name: string } & Record<Column, InboxRow[]>

// 以收件箱已经核对过的待办为准。待批准优先，工作流有提问时也不能仅凭“失败”二字判断。
function category(row: InboxRow, task: Task, action?: string): Column | undefined {
  const status = row.team?.status
  if (task.team?.closed?.accepted === false || status === '已完成' || status === '已关闭') return
  if (action === '待批准') return '待处理'
  if (action === '待核实' || row.handoff?.status === 'unknown') return '异常'
  if (action || row.handoff) return '待处理'
  if (status === '失败') return '异常'
  if (status === '执行中') return '执行中'
}

// 目录身份不随任务工作树变化。旧记录缺少身份时用来源路径分组，路径只用作内部键。
function projectKey(task: Task) {
  const repo = task.repo
  if (repo && 'sourceId' in repo && typeof repo.sourceId === 'string' && repo.sourceId) return 'id:' + repo.sourceId
  const source = repo?.source ?? ''
  return 'dir:' + (/^[A-Za-z]:[\\/]/.test(source) ? source.replace(/\\/g, '/') : source).replace(/\/+$/, '')
}

export function projectOverview(queue: Queue) {
  const rows = new Map<string, ProjectRow>()
  for (const view of queue.inbox.rows) {
    const task = queue.tasks.get(view.id)!
    const column = category(view, task, queue.items.get(view.id)?.label)
    if (!column) continue
    const name = projectName(task)
    const key = name ? projectKey(task) : 'independent'
    let row = rows.get(key)
    if (!row) {
      row = { key, name: name || '独立空间', 执行中: [], 待处理: [], 异常: [] }
      rows.set(key, row)
    }
    row[column].push(view)
  }

  // 同名目录分开显示，编号不依赖最新任务的先后顺序。编号不用于选择或派发。
  const names = new Map<string, ProjectRow[]>()
  const priority = (item: InboxRow) => item.priority ?? 99
  for (const row of rows.values()) {
    const name = row.name.normalize('NFC').toLowerCase()
    const group = names.get(name) ?? []
    group.push(row)
    names.set(name, group)
    row.待处理.sort((a,b) => priority(a) - priority(b))
    row.异常.sort((a,b) => priority(a) - priority(b))
  }
  for (const group of names.values()) {
    if (group.length < 2) continue
    group.sort((a,b) => a.key < b.key ? -1 : 1)
    group.forEach((row, i) => { row.name += ' · ' + (i + 1) })
  }
  return [...rows.values()]
}
