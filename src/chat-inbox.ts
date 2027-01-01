import { activeApproval, type Op, type Task } from './model'

export type ChatReminder = {
  task: string
  label: '待批准' | '待决定' | '待核实' | '仅可拒绝'
  hint: string
  signature: string
}

// 停止后首次观察到进程状态才需要人工接手。与原对话 taskForDisplay 的展示规则一致。
export function needsChatCheck(op?: Op) {
  return !!op && (/状态未知|失联|待核实/.test(op.phase) || (op.phase === '正在停止' && !!op.observation))
}

const requests = {
  patch: '查看补丁', command: '查看命令', escalate: '查看沙箱外请求',
  limit: '查看执行上限', conflict: '查看补丁冲突',
}

export function chatReminder(t: Task): ChatReminder | undefined {
  const op = t.op
  if (t.type !== 'repo' || t.mode !== 'chat' || t.parentTeam || t.team || t.chat?.agent ||
      op?.kind !== 'chat' || op.ended != null || typeof op.id !== 'string' || !op.id ||
      !Number.isSafeInteger(op.generation) || op.generation < 1 || !Number.isSafeInteger(t.rev) ||
      !Number.isSafeInteger(op.version) || op.version < 1 || !t.chat || !t.repo ||
      typeof t.title !== 'string' || !Array.isArray(t.versions) || !t.versions.at(-1)?.hash) return

  // 重启时旧 pending 可能仍在。先看执行状态，绝不把历史申请作为可批准项。
  const verify = needsChatCheck(op)
  const pending = verify ? undefined : activeApproval(op)
  let label: ChatReminder['label'] = '待核实'
  let hint = '查看核实提示'
  if (verify) {
    // 只匹配已知阶段，避免把异常阶段中的执行细节带到收件箱。
    switch (op.phase) {
      case '重启待核实': hint = '查看重启后的执行'; break
      case '失联 · 只读': hint = '查看失联的执行'; break
      case '正在停止':
      case '停止后待核实':
      case '状态未知 · 停止未确认': hint = '查看停止结果'; break
    }
  } else {
    if (!pending || typeof pending.id !== 'string' || !pending.id || !Object.hasOwn(requests, pending.kind)) return
    const masked = op.masked === pending.id
    label = masked ? '仅可拒绝' : pending.kind === 'limit' || pending.kind === 'conflict' ? '待决定' : '待批准'
    hint = masked ? '查看已遮蔽的请求' : requests[pending.kind]
  }
  // 只在窗口内比对来源和申请身份，不复制命令、补丁或审批正文。
  const sourceId = t.repo && 'sourceId' in t.repo ? t.repo.sourceId : undefined
  const signature = JSON.stringify([t.id, t.rev, sourceId, t.repo?.source, t.versions.length, t.versions.at(-1)?.hash,
    op.id, op.generation, op.version, op.phase, op.stopping, op.masked, pending?.id, pending?.kind, pending?.at])
  return { task: t.id, label, hint, signature }
}
