import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Data } from './model'
import { Modal } from './views'
import { drafts } from './chat-drafts'
import { hasHandoffs } from './handoff-draft'
import { flushAll } from './canvas-save'

// 已退回的原文和待发队列已有本地记录。只有还没落盘的编辑才需要拦截正常关窗。
function hasUnsent(data: Data, goal: string) {
  if (goal.trim() || hasHandoffs()) return true
  for (const [id, draft] of drafts) {
    if (draft.text.trim() && data.tasks.find(t => t.id === id)?.chat?.unsent?.text !== draft.text) return true
  }
  return false
}

export function DraftExit({ data, goal, installing }: { data: Data; goal: string; installing: boolean }) {
  const [ask, show] = useState(false)
  const exiting = useRef(false)
  const restart = useRef(false)
  // 更新流程已经由主进程确认。只有画布保存成功且仍在安装时允许继续重启。
  useEffect(() => window.workbench.onCanvasFlush?.(async () => {
    restart.current = await flushAll()
    return restart.current
  }), [])
  useLayoutEffect(() => {
    if (!installing) restart.current = false
    const close = (event: BeforeUnloadEvent) => {
      // 画布在捕获阶段处理未完成的保存。保存完成后会重新请求关闭。
      if (event.defaultPrevented || (installing && restart.current)) return
      if (exiting.current) {
        exiting.current = false
        return
      }
      if (!hasUnsent(data, goal)) return
      event.preventDefault()
      event.returnValue = false
      show(true)
    }
    window.addEventListener('beforeunload', close)
    return () => window.removeEventListener('beforeunload', close)
  }, [data, goal, installing])
  if (!ask) return null
  return <Modal title="退出前有未保存的草稿" close={() => show(false)}>
    <p>未发送的文字和未完成的交接只保留在这个窗口。退出后无法恢复。</p>
    <p className="muted">已加入下一轮的消息不受影响。退出不会撤回已经提交的请求。</p>
    <div className="actions">
      <button data-initial-focus className="draft-stay" onClick={() => show(false)}>返回继续编辑</button>
      <button className="draft-exit red" onClick={() => {
        exiting.current = true
        window.close()
      }}>放弃草稿并退出</button>
    </div>
  </Modal>
}
