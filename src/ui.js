import { icon } from './art.js'
import { sources, course, title, school, englishText, feeText, deadlineText } from './knowledge.js'
export const $ = (s) => document.querySelector(s)
export const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]
  )
export const btn = (cmd, text, name = '', cls = 'soft', value = '') =>
  '<button type="button" class="' +
  cls +
  '" data-do="' +
  cmd +
  '" data-v="' +
  esc(value) +
  '">' +
  (name ? icon(name, 17) : '') +
  esc(text) +
  '</button>'
export const refs = (keys) =>
  keys.length
    ? '<div class="refs">' +
      [...new Set(keys)]
        .map(
          (k) =>
            '<a href="' +
            esc(sources[k][1]) +
            '" target="_blank" rel="noreferrer noopener">' +
            icon('Link', 13) +
            esc(sources[k][0]) +
            icon('ArrowUpRight', 13) +
            '</a>'
        )
        .join('') +
      '</div>'
    : ''
let toastId
export function notice(message) {
  const root = $('#modal').open ? $('#modal') : document.body
  root.appendChild($('#toast'))
  $('#toast').textContent = message
  $('#toast').classList.add('show')
  clearTimeout(toastId)
  toastId = setTimeout(() => $('#toast').classList.remove('show'), 2400)
}
export function dialog(title, content, wide = false) {
  if ($('#toast').parentElement === $('#modal')) {
    $('#toast').classList.remove('show')
    document.body.append($('#toast'))
  }
  $('#dialogtitle').textContent = title
  $('#content').innerHTML = content
  const d = $('#modal')
  d.classList.toggle('wide', wide)
  if (!d.open) d.showModal()
  d.scrollTop = 0
}
export function close() {
  if ($('#modal').open) $('#modal').close()
}
export function download(text, name, type = 'txt') {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob(type === 'json' ? [text] : ['\uFEFF', text], {
      type: type === 'json' ? 'application/json' : 'text/plain;charset=UTF-8',
    })
  )
  link.download = name + '.' + type
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 2000)
}
export async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    notice('已复制')
  } catch {
    dialog('复制内容', '<textarea readonly class="long">' + esc(text) + '</textarea>')
    $('#content textarea').select()
  }
}
export function detail(ids) {
  const list = ids.map(course)
  const rows = [
    ['院校与项目', (c) => title(c)],
    ['英文课程名', (c) => c.en],
    ['项目代码', (c) => c.code || '见课程页'],
    ['学制或学分', (c) => c.duration],
    ['校区或学期', (c) => c.intake],
    ['学术路径', (c) => c.entry],
    ['英语', englishText],
    ['费用', feeText],
    ['申请时间', deadlineText],
    ['复核要点', (c) => c.advice],
  ]
  dialog(
    list.length > 1 ? '项目对比' : title(list[0]),
    '<div class="scroll"><table><tbody>' +
      rows
        .map(
          ([label, fn]) =>
            '<tr><th scope="row">' +
            label +
            '</th>' +
            list.map((c) => '<td>' + esc(fn(c)) + '</td>').join('') +
            '</tr>'
        )
        .join('') +
      '<tr><th>继续咨询</th>' +
      list
        .map((c) => '<td>' + btn('askCourse', '问这个项目', 'MessageCircle', 'soft', c.id) + '</td>')
        .join('') +
      '</tr></tbody></table></div><p class="note">仅作初筛。短学制、其他路径和分数等效性请按国际生、目标入学年与校方书面确认复核。</p>' +
      refs(list.flatMap((c) => c.refs)),
    true
  )
}
