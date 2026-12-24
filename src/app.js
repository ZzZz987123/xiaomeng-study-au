import { atlas, mapLink, mapScope } from './atlas.js'
import { releaseView } from './surface.js'
import { directory, nationalTools } from './directory.js'
import { row, courseLink, nameOf, fieldKeys, nameFor } from './registry.js'
import { playPreview, previewHtml, lookupSteps } from './reply-preview.js'
import { consultTurn } from './backup.js'
import { emptyProfile, profileSummary } from './profile.js'
import { saveBackup, chooseBackup } from './backup-ui.js'
import { course, school, courses, title, sources, persona } from './knowledge.js'
import { icon, guideArt } from './art.js'
import { mountKoala } from './koala.js'
import { $, esc, btn, refs, notice, dialog, close, download, detail, copy } from './ui.js'
import {
  tools,
  selectProgram,
  clearPick,
  selected,
  picker,
  profileForm,
  readProfile,
  checklistState,
  money,
  saveBudget,
  saveCheck,
} from './panels.js'

const modes = [
  ['home', '留学咨询', 'MessagesSquare'],
  ['atlas', '地图选校', 'MapPin'],
  ['directory', '全澳院校', 'Globe'],
  ['catalog', '精研对比', 'University'],
  ['money', '预算计算', 'Calculator'],
  ['check', '申请清单', 'ClipboardList'],
]
const $input = $('#question')
let homeScreen = true
$('nav').innerHTML = modes.map(([name, label, symbol]) => btn(name, label, symbol, 'nav')).join('')
$('#guides').innerHTML = persona.guides
  .map(
    ([label, q], i) =>
      '<button data-do="example" data-v="' +
      i +
      '"><div class="between">' +
      guideArt(i) +
      icon('ArrowUpRight', 20) +
      '</div><strong>' +
      label +
      '</strong><p>' +
      esc(q) +
      '</p></button>'
  )
  .join('')
const blank = () => ({ turns: [], profile: emptyProfile(), ctx: {}, draft: '', restart: true })
const history = []
let displayedHistory = []
let chat = blank(),
  pending = null,
  lastSubmit = null
function navigate(mode, extra) {
  releaseView()
  close()
  $('#home').hidden = mode !== 'home'
  $('#tools').hidden = mode === 'home'
  for (const el of document.querySelectorAll('nav button')) {
    if (el.dataset.do === mode) el.setAttribute('aria-current', 'page')
    else el.removeAttribute('aria-current')
  }
  if (mode === 'home') render(extra?.append === true)
  else if (mode === 'atlas') atlas((scope) => navigate('directory', scope), extra)
  else if (mode === 'money') money(extra?.inputs, course(extra?.feeSource))
  else if (mode === 'directory') directory(extra)
  else tools[mode]()
  window.scrollTo(0, 0)
}
function followButton(t) {
  return btn('question', t, 'ArrowUpRight', 'suggest', t)
}
function actions(a, i) {
  const ids = a.exampleIds || a.ctx.selected || []
  const list = {
    money: btn('estimate', '打开预算计算', 'Calculator', 'soft', i),
    catalog: btn('catalog', '查看院校库', 'University'),
    check: btn('check', '打开申请清单', 'ClipboardList'),
    handoff: btn('referral', '生成人工核实清单', 'NotebookPen', 'soft', i),
    compare: btn('detail', '逐项对比', 'Scale', 'soft', ids.slice(0, 3).join(',')),
    course: btn('detail', '项目详情', 'BookOpen', 'soft', ids[0]),
  }
  const links = a.directory
    ? btn('openDirectory', '筛选全部匹配', 'Search', 'soft', i) +
      (a.directory.shown || []).map((id) => btn('dbdetail', id, 'BookOpen', 'plain', id)).join('')
    : ''
  return (
    links +
    mapLink(a.directory) +
    (list[a.action] || '') +
    btn('copy', '复制回答', 'Copy', 'plain', i) +
    btn('explain', '回答依据', 'BookOpenCheck', 'plain', i)
  )
}
function answerHtml({ q, a }, i) {
  return (
    '<article class="turn"><div class="mine">' +
    esc(q) +
    '</div><div class="theirs"><img class="avatar" alt="小梦"><div class="answer"><h3>' +
    esc(a.title) +
    '</h3><p class="lead">' +
    esc(a.lead) +
    '</p><ul>' +
    a.details.map((s) => '<li>' + esc(s) + '</li>').join('') +
    '</ul>' +
    refs(a.refs) +
    '<div class="actions">' +
    actions(a, i) +
    '</div></div></div></article>'
  )
}
function render(append = false) {
  const last = homeScreen ? null : chat.turns.at(-1)
  const reading = !!(last || pending)
  $('#home').classList.toggle('chat', reading)
  $('.hero').hidden = reading
  $('#conversation').hidden = !reading
  $('#examples').hidden = reading
  $('#send').disabled = !!pending
  $('[data-do=profile]').disabled = !!pending
  $('[data-do=picker]').disabled = !!pending
  $('[data-do=export]').disabled = !last || !!pending
  $('.hotkey').textContent = pending ? '可先写下一条' : 'Enter 发送'
  const label = profileSummary(chat.profile)
  $('[data-do=profile] span').textContent = label || '填写背景'
  $('[data-do=profile]').title = label
  renderTurns(last, append)
  $input.placeholder = pending
    ? '可以先写下一个问题…'
    : last
      ? '继续提问…'
      : innerWidth <= 680
        ? '聊聊你的背景、目标院校或预算…'
        : '试试“悉大护理硕士”或“昆士兰科技大学学什么专业”…'
  if ($input.value !== chat.draft) $input.value = chat.draft
  fit()
}
function renderTurns(last, append) {
  const root = $('#messages')
  root.querySelector('.preview')?.remove()
  root.querySelector('.follow')?.remove()
  if (!last && !pending) {
    root.replaceChildren()
    return
  }
  const before = chat.turns.length - (pending ? 0 : 1)
  if (!append || root.childElementCount !== before) {
    root.innerHTML = chat.turns.map(answerHtml).join('')
  } else if (last && !pending) {
    root.insertAdjacentHTML('beforeend', answerHtml(last, before))
  }
  if (pending) root.append(pending.element)
  else
    root.insertAdjacentHTML(
      'beforeend',
      '<div class="follow">' + last.a.follow.map(followButton).join('') + '</div>'
    )
}
function fit() {
  $input.style.height = 'auto'
  $input.style.height = Math.min($input.scrollHeight, 125) + 'px'
}
function textAnswer(a) {
  return [
    a.title,
    a.lead,
    ...a.details,
    ...a.refs.map((k) => sources[k].join('  ')),
    ...(a.directory?.shown || []).map(courseLink),
  ].join('\n')
}
function lastTop() {
  const el = $('.turn:last-of-type')
  if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 127)
}
function send(raw) {
  const q = String(raw ?? '').trim()
  if (q.length > 500 || q.normalize('NFKC').length > 500) {
    notice('问题较长，请分成几次提问，每次最多 500 字。')
    return
  }
  if (!q) {
    $input.focus()
    notice('请先输入想咨询的问题')
    return
  }
  if (pending) {
    notice('上一条回答即将显示，请稍候再发送。')
    return
  }
  const now = performance.now()
  if (lastSubmit?.chat === chat && lastSubmit.q === q && now - lastSubmit.time < 450) {
    notice('这条问题刚刚已发送。')
    return
  }
  try {
    const a = consultTurn(q, chat.profile, chat.ctx)
    if (a.trace.ruleId === 'safe.privacy') {
      chat.draft = ''
      $input.value = ''
      fit()
      close()
      notice('请删去联系方式、账号或证件号码后再提问')
      $input.focus()
      return
    }
    const turn = { q, a, profile: { ...chat.profile }, restart: chat.restart }
    const template = document.createElement('template')
    template.innerHTML = previewHtml(turn)
    const element = template.content.firstElementChild
    const request = { turn, element, draft: chat.draft, owner: chat }
    request.player = playPreview(element, () => commitReply(request))
    pending = request
    lastSubmit = { chat, q, time: now }
    chat.draft = ''
    homeScreen = false
    navigate('home', { append: true })
    lastTop()
  } catch (err) {
    stopReply()
    render()
    console.error('Consultation failed', err?.name, err?.message)
    notice('本次检索未完成，可重试或从院校库查询。')
  }
}
function commitReply(request) {
  if (request !== pending || request.owner !== chat) return
  const { turn, element } = request
  const visible = !$('#home').hidden && element.getBoundingClientRect().bottom > 120
  const returnFocus = element.contains(document.activeElement)
  pending = null
  if (!chat.turns.length) history.unshift(chat)
  chat.turns.push(turn)
  chat.restart = false
  chat.ctx = turn.a.ctx
  render(true)
  if ($('#modal[open] [data-do=sessionJSON]')) showHistory()
  if (visible && !$('#modal').open) {
    lastTop()
    if (returnFocus) $input.focus({ preventScroll: true })
  }
}
function stopReply() {
  if (!pending) return
  pending.player.stop()
  chat.draft ||= pending.draft || pending.turn.q
  pending = null
  lastSubmit = null
}
function cancelReply() {
  stopReply()
  homeScreen = !chat.turns.length
  render()
  $input.focus({ preventScroll: true })
  if (homeScreen) window.scrollTo(0, 0)
  else lastTop()
  notice('已取消，这一条未写入记录。')
}
function newChat() {
  stopReply()
  homeScreen = true
  chat = blank()
  navigate('home')
  $input.focus({ preventScroll: true })
}
function resume(i) {
  const session = history[i]
  if (!session?.turns.length) {
    showHistory()
    return
  }
  stopReply()
  homeScreen = false
  chat = session
  navigate('home')
  lastTop()
}
function showHistory() {
  displayedHistory = history.slice()
  const items = displayedHistory
    .map(
      (c, i) =>
        '<div class="record">' +
        btn('resume', c.turns[0].q, 'MessagesSquare', 'plain', i) +
        '<span>' +
        c.turns.length +
        ' 轮</span>' +
        btn('delete', '删除', 'Trash2', 'plain', i) +
        '</div>'
    )
    .join('')
  dialog(
    '会话记录',
    '<p>仅保存在本页内存中，刷新或关闭后清空。</p>' +
      '<div class="actions">' +
      btn('new', '新对话', 'Plus', 'primary') +
      btn('sessionJSON', '导出 JSON 备份', 'Download') +
      btn('sessionRestore', '从 JSON 恢复', 'RotateCcw') +
      '</div>' +
      (items || '<p class="note">暂无记录。发送第一条问题后即可继续对话，也可以从备份恢复。</p>') +
      '<p class="note">备份包含本页各段对话的问题和所选背景，未加密。请妥善保管。恢复时在本机合并记录，并按当前资料重算答案。</p>'
  )
  $('[data-do=sessionJSON]').disabled = !history.length
}
function about() {
  dialog(
    '关于小梦',
    '<p>小梦是面向中国学生的澳洲留学咨询助手。全澳院校覆盖 CRICOS 的 1,543 个机构代码和 24,917 条未标记过期的课程。精研对比另含 ' +
      courses.length +
      ' 个硕士项目的学术路径和参考学费。</p><h3>回答从哪里来</h3><p>页面在本机完成意图识别、课程检索与预算计算。开发端的 LangGraph 使用同一套问答内核。回答前用约 3 秒展示本次匹配信息，可点“立即查看”。答案依据已整理的官方资料，不连接实时大模型。全国名录为 2026-12-01 快照，精研资料核对日期为 ' +
      persona.updated +
      '，较早版本会单独标注。</p><h3>何时需要人工核实</h3><p>申请资格、录取结果、移民个案和实时数据需要向学校或有资格的专业人士确认。点击来源会联网打开官网。这里没有在线人工客服。</p><p>默认仅在本页内存中保存对话、背景和清单，刷新后清空。手动下载的备份是本地明文文件，请勿输入证件、账号或联系方式。</p><div class="actions">' +
      btn('library', '查看资料来源', 'BookOpen') +
      btn('question', '人工核实', 'UserRound', 'soft', '找人工咨询') +
      '</div>'
  )
}
function library() {
  dialog(
    '官方资料来源',
    '<p>点击链接核对国际学生类别、专业路径和入学年份。官网更新后以新页面为准。</p>' +
      refs(Object.keys(sources).filter((k) => !['langgraph', 'three'].includes(k))),
    true
  )
}
function explain(i) {
  const { a } = chat.turns[i]
  const { priority, ruleId, reason } = a.trace
  const steps = lookupSteps(a)
  dialog(
    '回答依据',
    '<p>本次查找和计算均在本机完成。下方列出匹配条件与参考资料。</p><ol class="explained">' +
      steps
        .map(([, label, note]) => '<li><b>' + esc(label) + '</b><p>' + esc(note) + '</p></li>')
        .join('') +
      '</ol><p class="rule-note">' +
      esc(reason) +
      '<br><small>P' +
      priority +
      ' · ' +
      esc(ruleId) +
      '</small></p>' +
      refs(a.refs) +
      (a.refs.length
        ? '<p class="note">链接会联网打开原文。请核对国际学生类别、适用年份和课程路径。</p>'
        : '')
  )
}
function referral(i) {
  const { q, a } = chat.turns[i]
  const visa =
    a.refs.some((k) => ['visa', 'help', 'gs', 'list'].includes(k)) && /签|移民|永居|pr/i.test(q)
  const offices = visa
    ? '澳大利亚内政部、注册移民代理或澳大利亚法律从业者'
    : /租房|押金|住宿/.test(q)
      ? '学校住宿办公室或所在州租务机构'
      : '目标院校国际招生办公室'
  const prompts = visa
    ? ['应核对的签证条件和处理期限', '已有正式通知和仍需补充的真实材料', '有资格协助个案的确认渠道']
    : ['适用的年份、对象和具体条件', '所需证明、提交渠道和时间限制', '是否有可核对的官方书面说明']
  const note = [
    '咨询对象　' + offices,
    '待核实问题　' + q,
    '相关项目　' +
      (a.directory?.shown
        ?.map((id) => nameOf(row(id)[1]) + ' ' + row(id)[2] + ' ' + id)
        .join('、') ||
        (a.ctx.selected || []).map((id) => title(course(id))).join('、') ||
        '请补充具体学校及课程'),
    ...prompts.map((s, j) => j + 1 + '. ' + s),
    '请通过正规渠道核实。请勿在初次咨询中发送敏感证件。',
  ].join('\n')
  dialog(
    '人工核实清单',
    '<p>这是可编辑的咨询草稿。内容不会自动发送。</p><textarea class="long" maxlength="2000" id="brief">' +
      esc(note) +
      '</textarea>' +
      refs(a.refs) +
      '<div class="actions">' +
      btn('saveBrief', '下载清单', 'Download', 'primary') +
      btn('copyBrief', '复制', 'Copy') +
      '</div>'
  )
}
const commands = {
  ...nationalTools,
  atlas: () => navigate('atlas'),
  answerAtlas: (value) => navigate('atlas', mapScope(value)),
  directory: () => navigate('directory', {}),
  openDirectory: (i) => navigate('directory', chat.turns[i].a.directory),
  home: () => {
    if (!$('#home').hidden && !homeScreen) newChat()
    else {
      navigate('home')
      if (!homeScreen) lastTop()
    }
  },
  new: newChat,
  cancelReply,
  skipReply: () => pending?.player.reveal(),
  catalog: () => navigate('catalog'),
  money: () => navigate('money'),
  check: () => navigate('check'),
  history: showHistory,
  about,
  library,
  close,
  picker,
  profile: () => profileForm(chat.profile),
  setProfile: () => {
    chat.profile = readProfile()
    chat.ctx = {}
    chat.restart = true
    close()
    render()
    $input.focus({ preventScroll: true })
  },
  clearProfile: () => {
    chat.profile = emptyProfile()
    chat.ctx = {}
    chat.restart = true
    close()
    render()
  },
  resume: (i) => resume(history.indexOf(displayedHistory[i])),
  sessionJSON: () => saveBackup('sessions', history),
  sessionRestore: () => chooseBackup('sessions', history, resume),
  checkJSON: () => saveBackup('checklist', checklistState()),
  checkRestore: () => chooseBackup('checklist'),
  delete: (i) => {
    const index = history.indexOf(displayedHistory[i])
    if (index < 0) return
    const [c] = history.splice(index, 1)
    if (c === lastSubmit?.chat) lastSubmit = null
    if (c === chat) {
      stopReply()
      homeScreen = true
      chat = blank()
      render()
    }
    showHistory()
  },
  askCourse: (id) => {
    const c = course(id)
    send(school(c.school).name + ' ' + c.title + '硕士 ' + c.code + ' 申请条件')
  },
  doCompare: () => {
    const a = $('#choice0').value,
      b = $('#choice1').value
    if (a === b) {
      $('#choice1').focus()
      $('#choice1').setCustomValidity('请改选另一个项目')
      $('#choice1').reportValidity()
      $('#choice1').onchange = () => $('#choice1').setCustomValidity('')
      return
    }
    detail([a, b])
  },
  question: send,
  example: (i) => send(persona.guides[i][1]),
  pick: selectProgram,
  resetPick: clearPick,
  compare: () => detail(selected()),
  detail: (ids) => detail(ids.split(',')),
  estimate: (i) => {
    const { ctx, trace } = chat.turns[i].a
    const single =
      trace.route === 'catalog' && ctx.selected?.length === 1 ? ctx.selected[0] : undefined
    navigate('money', { inputs: ctx.inputs || {}, feeSource: ctx.feeSource || single })
  },
  resetMoney: () => money({}),
  saveMoney: saveBudget,
  saveCheck,
  explain,
  referral,
  copyBrief: () => copy($('#brief').value),
  saveBrief: () => download($('#brief').value, '小梦-人工核实清单'),
  copy: (i) => copy(textAnswer(chat.turns[i].a)),
  export: () =>
    download(
      '小梦 · 留学咨询记录\n资料核对日 ' +
        persona.updated +
        '\n\n' +
        chat.turns.map(({ q, a }) => '咨询　' + q + '\n' + textAnswer(a)).join('\n\n'),
      '小梦-咨询记录'
    ),
}
document.addEventListener('click', (e) => {
  const button = e.target.closest('[data-do]')
  if (button && !button.disabled) commands[button.dataset.do]?.(button.dataset.v)
  if (e.target === $('#modal') && e.target.matches('dialog[open]')) {
    const b = e.target.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      close()
  }
})
$('#composer').onsubmit = (e) => {
  e.preventDefault()
  send($input.value)
}
$input.oninput = () => {
  chat.draft = $input.value
  fit()
}
$input.onkeydown = (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
    e.preventDefault()
    send($input.value)
  }
}
navigate('home')
document.documentElement.style.setProperty('--avatar', 'url("' + $('#model img').src + '")')
const mount = () => mountKoala($('#model'))
if ('requestIdleCallback' in window) window.requestIdleCallback(mount, { timeout: 1300 })
else setTimeout(mount, 0)
