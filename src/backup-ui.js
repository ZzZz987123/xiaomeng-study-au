import { $, dialog, close, btn, notice, download } from './ui.js'
import { limits, decodeBackup, encodeBackup, novelSessions, replay } from './backup.js'
import { checklistState, restoreChecklist } from './panels.js'

export function saveBackup(kind, items) {
  try {
    const text = encodeBackup(kind, items)
    download(text, kind === 'sessions' ? '小梦-会话备份' : '小梦-申请清单备份', 'json')
  } catch (error) {
    notice(error.message)
  }
}

// The file is selected explicitly. Verify the whole document, preview the effect,
// then apply it atomically. Cancelling or navigating away leaves current data intact.
export function chooseBackup(kind, history, resume) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json,application/json'
  input.hidden = true
  const host = $('#modal').open ? $('#content') : $('#tools')
  host.append(input)
  const inDialog = $('#modal').open
  input.oncancel = () => input.remove()
  input.onchange = async () => {
    try {
      const file = input.files?.[0]
      if (!file) return
      if (!/\.json$/i.test(file.name)) throw new Error('请选择 .json 格式的备份文件。')
      if (file.size > limits.bytes) throw new Error('备份不能超过 2 MB。')
      const data = decodeBackup(await file.text(), kind)
      if (!input.isConnected || (inDialog && !$('#modal').open) || (!inDialog && $('#tools').hidden))
        return
      if (kind === 'checklist') confirmChecklist(data)
      else confirmSessions(data, history, resume)
    } catch (error) {
      notice(error.message)
    } finally {
      input.remove()
    }
  }
  input.click()
}
function preview(title, description, action) {
  dialog(
    title,
    '<p id="restore-status" role="status">' +
      description +
      '</p><div class="actions">' +
      btn('confirmRestore', action, 'Check', 'primary') +
      btn('close', '取消', '', 'plain') +
      '</div>'
  )
  const confirm = $('[data-do=confirmRestore]')
  const modal = $('#modal')
  modal.addEventListener(
    'close',
    () => {
      confirm.onclick = null
    },
    { once: true }
  )
  return confirm
}
function confirmChecklist(data) {
  const label =
    '当前已勾选 ' +
    checklistState().size +
    ' 项。恢复后将按备份勾选 ' +
    data.length +
    ' 项，替换本页的勾选状态。'
  const confirm = preview('恢复申请清单', label, '确认替换')
  confirm.onclick = () => {
    confirm.disabled = true
    restoreChecklist(data)
    close()
    notice('申请清单已恢复。')
  }
}
function confirmSessions(data, history, resume) {
  const fresh = novelSessions(data, history)
  if (!fresh.length) {
    notice('这些会话已经在本页，无需重复恢复。')
    return
  }
  const count = fresh.reduce((n, s) => n + s.turns.length, 0)
  const label =
    '将合并 ' +
    fresh.length +
    ' 段对话，共 ' +
    count +
    ' 轮。已有会话会保留。回答和来源将按当前资料重新生成。'
  const confirm = preview('合并会话记录', label, '确认合并')
  confirm.onclick = async () => {
    if (confirm.disabled) return
    confirm.disabled = true
    const status = $('#restore-status')
    const active = () => confirm.isConnected && $('#modal').open
    try {
      const restored = []
      for (const s of fresh) {
        if (!active()) return
        restored.push(replay(s))
        if (count > 30) {
          status.textContent = '正在核验第 ' + restored.length + ' / ' + fresh.length + ' 段会话…'
          await new Promise((resolve) => setTimeout(resolve, 0))
        }
      }
      if (!active()) return
      history.unshift(...restored)
      resume(0)
      notice('已恢复 ' + restored.length + ' 段会话。')
    } catch {
      if (active()) {
        status.textContent = '回复未能完整生成。原有记录已保留，请核对文件后重试。'
        confirm.disabled = false
      }
    }
  }
}
