import { mountCosts } from './cost-chart.js'
import { steps, stepKeys } from './checklist.js'
import { profileKeys, backgrounds, profileInstitutionValue } from './profile.js'
import {
  getPlaces,
  fields as subjects,
  fieldKeys,
  studyLevels,
  regionNames,
  nameOf,
  norm,
} from './registry.js'
import { courses, course, school, title, feeText, englishText } from './knowledge.js'
import { caps, defaults, calculate, num } from './budget.js'
import { icon } from './art.js'
import { $, esc, btn, notice, refs, dialog, download } from './ui.js'
const opts = (data, val) =>
  data
    .map(
      ([v, t]) =>
        '<option value="' +
        esc(v) +
        '" ' +
        (val === v ? 'selected' : '') +
        '>' +
        esc(t) +
        '</option>'
    )
    .join('')
const head = (a, b) => '<div class="toolhead"><h1>' + a + '</h1><p>' + b + '</p></div>'
const picked = new Set()
let query = '',
  filter = ''
function renderPrograms() {
  const list = courses.filter(
    (c) =>
      (!filter || filter === c.track) &&
      [
        title(c),
        c.en,
        c.code,
        c.track,
        school(c.school).city,
        school(c.school).short,
        school(c.school).aliases,
      ]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase())
  )
  $('#programs').innerHTML =
    list
      .map((c) => {
        const s = school(c.school),
          on = picked.has(c.id)
        return (
          '<article class="program ' +
          (on ? 'selected' : '') +
          '"><div class="between"><span class="tag">' +
          s.short +
          '</span><small>' +
          icon('MapPin', 14) +
          s.city +
          '</small></div><h3>' +
          s.name +
          '</h3><p>' +
          c.title +
          '硕士 ' +
          c.code +
          '</p><small>' +
          c.duration +
          ' · ' +
          c.track +
          '</small><div class="between">' +
          btn('detail', '查看详情', 'BookOpen', 'plain', c.id) +
          btn('pick', on ? '已选' : '对比', on ? 'Check' : 'Plus', 'soft', c.id) +
          '</div></article>'
        )
      })
      .join('') ||
    '<p>精研项目中没有匹配。<button class="soft" data-do="directory">到全澳院校中搜索</button></p>'
  $('#comparebar').innerHTML =
    '<span>已选 ' +
    picked.size +
    ' / 3</span>' +
    btn('resetPick', '清空', '', 'plain') +
    btn('compare', '开始对比', 'Scale', 'primary')
  $('#comparebar button:last-of-type').disabled = picked.size < 2
}
function catalog() {
  $('#tools').innerHTML =
    head(
      '精研项目对比',
      '八校精选 · ' + courses.length + ' 个硕士项目。点击上方“全澳院校”可查其他学校或专业。'
    ) +
    '<div class="filters"><label class="search">' +
    icon('Search') +
    '<input id="search" placeholder="搜精研学校、城市或代码" aria-label="搜索项目" value="' +
    esc(query) +
    '"></label><select id="track" aria-label="筛选专业">' +
    opts(
      [
        ['', '全部方向'],
        ['计算机', '计算机'],
        ['商科', '商科'],
      ],
      filter
    ) +
    '</select><div class="line" id="comparebar"></div></div><section id="programs"></section><p class="note">展示已核实的样本项目，各校还有其他专业。点击详情可前往院校官网。</p>'
  $('#search').oninput = (e) => {
    query = e.target.value
    renderPrograms()
  }
  $('#track').onchange = (e) => {
    filter = e.target.value
    renderPrograms()
  }
  renderPrograms()
}
export function selectProgram(id) {
  if (picked.has(id)) picked.delete(id)
  else if (picked.size === 3) {
    notice('一次最多对比三个项目')
    return
  } else picked.add(id)
  renderPrograms()
}
export function clearPick() {
  picked.clear()
  renderPrograms()
}
export const selected = () => [...picked]
export function picker() {
  const options = courses.map((c) => [c.id, title(c) + ' ' + c.code])
  dialog(
    '选择两个项目',
    '<p>这里对比 17 个精研硕士项目。其他专业可在全澳院校中任选两至三项对比。</p><div class="formgrid">' +
      ['uq', 'moh']
        .map(
          (id, i) =>
            '<label>项目 ' +
            (i + 1) +
            '<select id="choice' +
            i +
            '">' +
            opts(options, id) +
            '</select></label>'
        )
        .join('') +
      '</div><div class="actions">' +
      btn('doCompare', '查看对比', 'Scale', 'primary') +
      btn('directory', '全澳专业对比', 'Globe') +
      btn('catalog', '看精研项目', 'University', 'plain') +
      '</div>',
    true
  )
}
const fields = [
  ['tuition', '全年学费', '澳元'],
  ['rent', '每周房租', '澳元'],
  ['weeks', '租住周数', '周'],
  ['living', '每月非房租生活费', '澳元'],
  ['other', '保险、机票等其他支出', '澳元'],
  ['rate', '假设汇率', '元人民币 / 澳元'],
]
let values = { ...defaults },
  feeId = ''
let origins = {}
export function money(input, selectedCourse) {
  if (input) {
    values = { ...defaults, ...input }
    origins = Object.fromEntries(
      fields.map(([k]) => [k, Object.hasOwn(input, k) ? '对话试算' : '示例'])
    )
    feeId = ''
    if (
      selectedCourse?.fee &&
      (!Object.hasOwn(input, 'tuition') || selectedCourse.fee === values.tuition)
    ) {
      feeId = selectedCourse.id
      values.tuition = selectedCourse.fee
      origins.tuition = '院校参考'
    }
  }
  $('#tools').innerHTML =
    head('留学预算', '把不同周期的费用换算成一年的支出。未提供的项目采用可修改的示例值。') +
    '<div class="budget"><section class="surface budget-form"><label>参考项目<select id="schoolFee">' +
    opts(
      [
        ['', '自定义年学费'],
        ...courses.filter((c) => c.fee).map((c) => [c.id, title(c) + ' · 2027']),
      ],
      feeId
    ) +
    '</select></label><div class="formgrid">' +
    fields
      .map(
        ([k, t, u]) =>
          '<label>' +
          t +
          '<small class="origin" data-origin="' +
          k +
          '">' +
          (origins[k] || '示例') +
          '</small><span class="field"><input name="' +
          k +
          '" type="number" min="' +
          (k === 'weeks' ? 1 : k === 'rate' ? 0.01 : 0) +
          '" max="' +
          caps[k] +
          '" step="' +
          (k === 'weeks' ? 1 : 0.01) +
          '" required value="' +
          values[k] +
          '"><small>' +
          u +
          '</small></span></label>'
      )
      .join('') +
    '</div><div class="actions">' +
    btn('resetMoney', '恢复示例', 'RotateCcw', 'plain') +
    btn('saveMoney', '导出预算', 'Download') +
    '</div></section><section class="surface cost" id="result"><p class="invalid-cost" role="status" hidden></p>' +
    '<div class="cost-data"><div class="cost-summary" aria-live="polite"></div>' +
    '<div class="chart-area"><div id="ring" aria-hidden="true"><div class="flat-ring"></div><div class="ring-text"><b></b><span></span></div></div></div>' +
    '<div class="chart-legend" role="group" aria-label="按费用类别查看占比"></div></div></section></div>' +
    '<p class="note">生活费按 12 个月计。数字用于规划，示例周租、生活费和汇率均为假设。押金与预付租金另做现金安排，避免重复加总。实际收费及签证资金标准请另外核实。</p><div id="budgetrefs"></div>'
  const chart = mountCosts($('#result'))
  const update = () => updateMoney(chart)
  $('#schoolFee').onchange = (e) => {
    feeId = e.target.value
    if (feeId) {
      $('[name=tuition]').value = course(feeId).fee
      origins.tuition = '院校参考'
    } else if (origins.tuition === '院校参考') origins.tuition = '保留值'
    update()
  }
  for (const el of document.querySelectorAll('.budget input'))
    el.oninput = () => {
      origins[el.name] = '手动'
      if (el.name === 'tuition') $('#schoolFee').value = feeId = ''
      update()
    }
  update()
}
function updateMoney(chart) {
  let invalid = ''
  for (const [k, t] of fields) {
    const el = $('[name=' + k + ']')
    const label = $('[data-origin=' + k + ']')
    label.textContent = origins[k] || '示例'
    label.dataset.example = String(!origins[k] || origins[k] === '示例')
    el.setAttribute('aria-invalid', String(!el.validity.valid))
    if (!el.validity.valid)
      invalid ||=
        t +
        '需填写 ' +
        el.min +
        '～' +
        el.max +
        ' 之间的' +
        (k === 'weeks' ? '整数' : '数值，最多保留两位小数') +
        '。请修改标记的输入框，或点“恢复示例”。'
    else values[k] = el.valueAsNumber
  }
  $('#budgetrefs').innerHTML = refs([...(feeId ? course(feeId).refs : []), 'money', 'budget'])
  $('[data-do=saveMoney]').disabled = !!invalid
  $('.invalid-cost').hidden = !invalid
  $('.invalid-cost').textContent = invalid
  $('.cost-data').hidden = !!invalid
  if (invalid) return
  const result = calculate(values)
  $('.cost-summary').innerHTML =
    '<h3>预计全年支出</h3><strong>A$ ' +
    num(result.total) +
    '</strong><p>约合人民币 ' +
    num(result.cny) +
    ' 元</p>'
  chart(result, values.weeks)
}
export function saveBudget() {
  if (document.querySelector('.budget input:invalid')) {
    notice('请先检查标记的费用。')
    return
  }
  download(
    [
      '小梦 · 预算试算（非报价）',
      feeId ? title(course(feeId)) + ' · 2027' : '自定义',
      ...fields.map(
        ([k, t, u]) => t + ' ' + values[k] + ' ' + u + '（' + (origins[k] || '示例') + '）'
      ),
      $('.cost-summary').innerText,
      ...[...document.querySelectorAll('.chart-legend button')].map((button) =>
        [...button.children]
          .map((el) => el.textContent)
          .filter(Boolean)
          .join('  ')
      ),
      $('#tools .note').innerText,
      ...[...document.querySelectorAll('#budgetrefs a')].map((a) => a.href),
    ].join('\n'),
    '小梦-留学预算'
  )
}
const done = new Set()
export const checklistState = () => new Set(done)
export function restoreChecklist(items) {
  done.clear()
  for (const k of items) done.add(k)
  checklist()
}
const stepsFor = (i) => [...document.querySelectorAll('#stage-' + i + ' .todo input')]
function progress() {
  const n = stepKeys.length
  $('#total').textContent = done.size + ' / ' + n + ' 项已完成'
  const progress = $('#progress')
  progress.style.width = (done.size / n) * 100 + '%'
  const only = $('#remaining').getAttribute('aria-pressed') === 'true'
  let next
  steps.forEach(([, items], i) => {
    const group = $('#stage-' + i),
      boxes = stepsFor(i)
    const count = boxes.filter((b) => b.checked).length
    const complete = items.length === count
    group.classList.toggle('finished', complete)
    group.querySelector('h3 small').textContent = complete ? '已完成' : count + ' / ' + items.length
    group.hidden = only && complete
    boxes.forEach((b) => {
      b.parentElement.hidden = only && b.checked
      if (!next && !b.checked) next = b
    })
  })
  $('#nextTask').textContent = next
    ? '下一项　' + next.parentElement.textContent.trim()
    : '清单已完成，记得导出备份'
  $('#nextTask').disabled = !next
  $('#nextTask').onclick = () => {
    next?.focus({ preventScroll: true })
    next?.scrollIntoView({
      block: 'center',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }
  $('#remaining').textContent = only ? '显示全部' : '只看待办'
  return next
}
export function checklist() {
  $('#tools').innerHTML =
    head('申请清单', '按普通授课型项目整理，实际材料以课程和个人签证清单为准。') +
    '<div class="between checkhead"><strong id="total" aria-live="polite"></strong><div class="actions">' +
    btn('saveCheck', '导出清单', 'Download', 'plain') +
    btn('checkJSON', '导出 JSON 备份', 'Download') +
    btn('checkRestore', '从 JSON 恢复', 'RotateCcw') +
    '</div></div><div class="meter"><i id="progress">' +
    icon('Plane', 19) +
    '</i></div>' +
    '<div class="checknav"><button id="nextTask"></button><button class="soft" id="remaining" aria-pressed="false">只看待办</button></div><div class="checkgrid">' +
    steps
      .map(
        ([t, items, links], i) =>
          '<section id="stage-' +
          i +
          '" class="surface"><h3><span class="tag">0' +
          (i + 1) +
          '</span>' +
          t +
          '<small></small></h3>' +
          items
            .map(
              (label, j) =>
                '<label class="todo"><input type="checkbox" value="' +
                i +
                j +
                '" ' +
                (done.has(i + '' + j) ? 'checked' : '') +
                '>' +
                label +
                '</label>'
            )
            .join('') +
          refs(links) +
          '</section>'
      )
      .join('') +
    '</div><p class="note">进度只保存在当前页面。文本清单可供打印，JSON 备份可在相同版本的小梦里恢复。刷新或关闭前请自行导出。</p>'
  $('#remaining').onclick = (e) => {
    const button = e.currentTarget
    button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'))
    progress()
  }
  progress()
  for (const el of document.querySelectorAll('.todo input'))
    el.onchange = () => {
      if (el.checked) done.add(el.value)
      else done.delete(el.value)
      const next = progress()
      if (el.parentElement.hidden) (next || $('#remaining')).focus()
    }
}
export const saveCheck = () =>
  download(
    steps
      .map(
        ([t, items], i) =>
          t + '\n' + items.map((s, j) => (done.has(i + '' + j) ? '☑ ' : '☐ ') + s).join('\n')
      )
      .join('\n\n'),
    '小梦-申请清单'
  )
export const tools = { catalog, money, check: checklist }

// Keep profile values finite and stable. Only identifiers are stored in a backup.
function choices(id, text, data, val, placeholder = '暂未确定') {
  return (
    '<label>' +
    text +
    '<select id="p-' +
    id +
    '">' +
    opts([['', placeholder], ...data], val) +
    '</select></label>'
  )
}
const pair = (values) => values.map((v) => [v, v])
function choiceFilter(id, placeholder, initial, list) {
  const input = $('#find-' + id),
    select = $('#p-' + id),
    note = $('#count-' + id)
  function update(value) {
    const search = norm(input.value)
    const result = search ? list.filter((x) => x.search.includes(search)) : list
    const selected = result.some((x) => x.value === value)
      ? value
      : search && result.length === 1
        ? result[0].value
        : ''
    select.innerHTML = opts([['', placeholder], ...result.map((x) => [x.value, x.label])], selected)
    note.textContent = result.length
      ? '可选 ' + result.length + ' 项'
      : '未匹配，请更换关键词或清空筛选'
  }
  update(initial)
  input.oninput = () => update(select.value)
}
function searchable(id, label, hint) {
  return (
    '<div class="choices"><label>' +
    label +
    '<input type="search" maxlength="100" id="find-' +
    id +
    '" placeholder="' +
    hint +
    '" autocomplete="off"></label><select aria-label="选择' +
    label +
    '" id="p-' +
    id +
    '"></select><small id="count-' +
    id +
    '" aria-live="polite"></small></div>'
  )
}
export function profileForm(profile) {
  const providerList = getPlaces().map(({ i, id, terms }) => ({
    value: profileInstitutionValue(i),
    label: nameOf(i) + ' · ' + id,
    search: terms.join('|'),
  }))
  const disciplines = [
    ...['计算机', '商科'].map((value) => ({
      value,
      label: value + ' · 精研方向',
      search: norm(value),
    })),
    ...fieldKeys.map((key) => ({
      value: key,
      label: key + ' · ' + subjects[key][0],
      search: norm(key + subjects[key].join(' ')),
    })),
  ]
  dialog(
    '填写咨询背景',
    '<p>仅当前对话使用，选填。输入学校或专业关键词后，在下拉列表选中目标。直接提问时可切换目标。</p>' +
      '<div class="stack profileForm">' +
      searchable('school', '意向学校', '中文简称、英文校名或机构代码') +
      searchable('track', '意向方向', '如 护理、建筑、翻译 或 学科代码') +
      '<div class="formgrid">' +
      choices('level', '目标学历', pair(Object.keys(studyLevels)), profile.level) +
      choices('region', '意向州或领地', Object.entries(regionNames), profile.region) +
      '</div>' +
      choices('background', '现有背景', pair(backgrounds), profile.background, '暂未填写') +
      '</div><div class="actions">' +
      btn('setProfile', '应用背景', 'Check', 'primary') +
      btn('clearProfile', '清除') +
      '</div>'
  )
  choiceFilter('school', '不限定学校', profile.school, providerList)
  choiceFilter('track', '不限定方向', profile.track, disciplines)
}
export const readProfile = () => Object.fromEntries(profileKeys.map((k) => [k, $('#p-' + k).value]))
