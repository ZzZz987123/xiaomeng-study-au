import {
  getProviders,
  providerIndex,
  row,
  regionNames,
  studyLevels,
  levelNames,
  nameFor,
  fieldKeys,
  broad,
  courseLink,
  fmt,
  nameOf,
} from './registry.js'
import { searchCourses, searchInstitutions } from './directory-query.js'
import { guidance } from './coach.js'
import { $, esc, btn, refs, notice, dialog, download } from './ui.js'
const E = esc
const go = (k, t, v = '', style = 'soft') => btn(k, t, '', style, v)
const option = (value, text, selected = '') =>
  '<option value="' +
  E(value) +
  '" ' +
  (value === selected ? 'selected' : '') +
  '>' +
  E(text) +
  '</option>'
const head = (a, b) => '<div class="between"><h2>' + E(a) + '</h2>' + b + '</div>'
const ext = (url, label) =>
  '<a class="ledgerlink" href="' +
  E(url) +
  '" target="_blank" rel="noopener noreferrer">' +
  E(label) +
  ' ↗</a>'
const homepage = (i) =>
  getProviders()[i][3] ? ext('https://' + getProviders()[i][3], '机构网站') : ''
export const courseURL = (r, label = '查注册原文') => ext(courseLink(r[0]), label)
let picked = new Set(),
  mode = 'course',
  filter = {},
  page = 1,
  all = [],
  query = ''
const per = 12
let pending
function selects() {
  const level = Object.keys(studyLevels)
    .map((k) => option(k, k, filter.level))
    .join('')
  const state = Object.entries(regionNames)
    .map(([k, v]) => option(k, v, filter.region))
    .join('')
  return (
    '<div class="dbtools"><label class="search"><input type="search" id="dbsearch" maxlength="160" autocomplete="off" value="' +
    E(query) +
    '" placeholder="' +
    (mode === 'course'
      ? '试试 迪肯 护理 本科 VIC 或课程代码'
      : '输入机构中文名、英文名或注册代码') +
    '" aria-label="检索学校或专业"></label><select id="dblevel" aria-label="学历">' +
    option('', '全部学历') +
    level +
    '</select><select id="dbregion" aria-label="所在州">' +
    option('', '所有州及领地') +
    state +
    '</select>' +
    go('dbreset', '重置') +
    '</div>'
  )
}
const tag = (k) => '<span class="tag">' + E(k) + '</span>'
function fieldList() {
  const key = filter.key || '',
    bit = key.slice(0, 2)
  const list = fieldKeys.filter((id) => id.startsWith(bit) && id.length === 4)
  return (
    '<div class="fieldlabels">' +
    go('field', '全部学科', '', !bit ? 'primary' : 'plain') +
    broad.map((k) => go('field', nameFor(k), k, k === bit ? 'primary' : 'plain')).join('') +
    '</div>' +
    (list.length
      ? '<div class="dbtools subfields"><select id="dbfine" aria-label="细分专业">' +
        option(bit, '全部分支') +
        list
          .map(
            (k) =>
              '<optgroup label="' +
              E(nameFor(k)) +
              '">' +
              [k, ...fieldKeys.filter((x) => x.length === 6 && x.startsWith(k))]
                .map((x) => option(x, x + ' · ' + nameFor(x), key))
                .join('') +
              '</optgroup>'
          )
          .join('') +
        '</select><p class="note">' +
        E(guidance(key)[0]) +
        '</p></div>'
      : '')
  )
}
function comparisonTray() {
  const tray = $('#picks')
  tray.hidden = !picked.size
  tray.innerHTML = [...picked]
    .map((id) => {
      const r = row(id)
      const text = E(nameOf(r[1]) + ' · ' + r[2])
      return (
        '<div><span title="' +
        text +
        '">' +
        text +
        '</span><button data-do="dbremove" data-v="' +
        E(id) +
        '" aria-label="从对比中移除 ' +
        text +
        '">×</button></div>'
      )
    })
    .join('')
}
function renderPage() {
  const n = all.length,
    pages = Math.max(1, Math.ceil(n / per))
  page = Math.min(page, pages)
  const actions =
    '<div class="line">' +
    go('dbprev', '上一页', '', 'plain') +
    '<span>' +
    page +
    ' / ' +
    pages +
    '</span>' +
    go('dbnext', '下一页', '', 'plain') +
    '</div>'
  comparisonTray()
  const bar = $('#dbbar')
  bar.innerHTML =
    '<span>匹配 <b>' +
    n.toLocaleString('zh-CN') +
    '</b> ' +
    (mode === 'course' ? '条课程登记' : '个机构代码') +
    '</span><div class="line">' +
    (picked.size ? go('dbclear', '清空', '', 'plain') : '') +
    go('dbcompare', '对比 ' + picked.size + ' / 3', '', 'primary') +
    '</div>'
  bar.querySelector('[data-do=dbcompare]').disabled = picked.size < 2
  const fragment = document.createDocumentFragment(),
    part = document.createElement('template')
  for (const item of all.slice((page - 1) * per, page * per)) {
    part.innerHTML = card(item)
    fragment.append(part.content)
  }
  if (!n) {
    part.innerHTML =
      '<section class="surface nomatch"><h3>没有匹配的' +
      (mode === 'course' ? '课程' : '机构') +
      '</h3><p class="note">请先减少筛选条件，或改用学校英文名及注册代码。主修方向可能只在校方手册中列出。</p><div class="actions">' +
      go('dbreset', '清除条件，重新查找', '', 'primary') +
      go('question', '整理人工核实清单', '找人工咨询') +
      '</div>' +
      refs(['cricos', 'studyFind']) +
      '</section>'
    fragment.append(part.content)
  }
  $('#dbrows').replaceChildren(fragment)
  $('#dbpages').innerHTML = n > per ? actions : ''
  if (n > per) {
    $('#dbpages [data-do=dbprev]').disabled = page <= 1
    $('#dbpages [data-do=dbnext]').disabled = page >= pages
  }
}
function card(item) {
  if (mode === 'provider') {
    const i = item.i,
      [code, name, brand] = getProviders()[i]
    return (
      '<article class="program dbcard">' +
      tag(code) +
      '<h3>' +
      E(nameOf(i)) +
      '</h3><p>' +
      E(name) +
      '</p><small>' +
      E(brand) +
      '</small><div class="between">' +
      homepage(i) +
      go('dbschool', '看课程', code) +
      '</div></article>'
    )
  }
  const r = item,
    on = picked.has(r[0]),
    i = r[1]
  return (
    '<article class="program dbcard ' +
    (on ? 'selected' : '') +
    '"><div class="between">' +
    tag(levelNames[r[3]]) +
    '<small>' +
    E(r[0]) +
    '</small></div><h3>' +
    E(r[2]) +
    '</h3><p>' +
    E(nameOf(i)) +
    '</p><small>' +
    E(nameFor(r[4])) +
    ' · ' +
    (r[6] ? r[6] + ' 周' : '时长待核') +
    ' · ' +
    E(r[7] || '地点待核') +
    '</small><div class="between">' +
    go('dbdetail', '课程详情', r[0], 'plain') +
    go('dbpick', on ? '已选 ✓' : '＋ 对比', r[0]) +
    '</div></article>'
  )
}
function search() {
  clearTimeout(pending)
  page = 1
  all = mode === 'provider' ? searchInstitutions(query) : searchCourses(query, filter)
  renderPage()
}
function draw() {
  clearTimeout(pending)
  const scoped = (filter.ids || []).map(nameOf).join('、')
  const lab = [
    scoped,
    filter.label,
    filter.text,
    filter.excludeCore ? '八校以外' : '',
    filter.tafe ? '机构名称含 TAFE' : '',
    filter.codes?.join('、'),
  ]
    .filter(Boolean)
    .join(' · ')
  $('#tools').innerHTML =
    '<div class="toolhead dbhead"><div class="dbtabs">' +
    go('dbmode', '查课程', 'course', mode === 'course' ? 'primary' : 'plain') +
    go('dbmode', '找学校', 'provider', mode === 'provider' ? 'primary' : 'plain') +
    go('catalog', '17 项精研 →', '', 'plain') +
    '</div><h1>全澳院校与专业</h1><p>1,543 个机构注册代码　·　24,917 条课程登记　·　12 个学科大类</p></div>' +
    selects() +
    (mode === 'course' ? '<div id="dbfields">' + fieldList() + '</div>' : '') +
    (lab
      ? '<p class="note">所选范围　' +
        E(lab) +
        '　' +
        go('dbreset', '查看全部', '', 'plain') +
        '</p>'
      : '') +
    '<div id="picks" aria-label="已选课程" role="group" hidden></div><div id="dbbar" class="between" aria-live="polite"></div><div id="dbrows"></div><div id="dbpages"></div><p class="note">澳大利亚政府 CRICOS 2026-12-01 快照，排除过期课程。机构代码不等于独立大学数，包含中小学、职业教育和语言机构等。课程可通过登记分类或相关标题命中，按登记顺序展示。具体招生以院校回复为准。</p>' +
    refs(['register', 'cricos', 'asced', 'studyFind']) +
    '<p class="note">课程与机构数据经筛选整理，源自澳大利亚教育部（CC BY 2.5 AU）。学科分类源自澳大利亚统计局 ASCED 2001，中文译名仅辅助查找。</p>'
  const input = $('#dbsearch')
  const schedule = () => {
    clearTimeout(pending)
    query = input.value
    pending = setTimeout(() => {
      if (input.isConnected && !$('#tools').hidden) search()
    }, 40)
  }
  input.oninput = (e) => {
    if (!e.isComposing) schedule()
  }
  input.oncompositionend = schedule
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      query = input.value
      search()
    }
  }
  $('#dblevel').disabled = $('#dbregion').disabled = mode !== 'course'
  $('#dblevel').onchange = (e) => {
    filter.level = e.target.value
    search()
  }
  $('#dbregion').onchange = (e) => {
    filter.region = e.target.value
    search()
  }
  if ($('#dbfine'))
    $('#dbfine').onchange = (e) => {
      filter.key = e.target.value
      filter.label = ''
      draw()
    }
  search()
}
export function directory(extra) {
  if (extra) {
    filter = { ...extra }
    mode = 'course'
    query = ''
  }
  draw()
}
function detail(ids) {
  const data = ids.map(row).filter(Boolean)
  if (!data.length) return
  const single = data.length === 1
  const rows = [
    ['课程', (r) => E(r[2])],
    ['院校', (r) => E(nameOf(r[1])) + '<br>' + E(getProviders()[r[1]][1])],
    ['注册代码', (r) => courseURL(r, r[0])],
    ['层级', (r) => E(levelNames[r[3]])],
    ['教学地点', (r) => E(r[7] || '待核实')],
    ['登记时长', (r) => (r[6] ? r[6] + ' 周' : '请查短课实际课时')],
    [
      '登记领域',
      (r) =>
        E(
          [r[4], r[5]]
            .filter(Boolean)
            .map((k) => k + ' ' + nameFor(k))
            .join(' / ')
        ),
    ],
    ['核实重点', (r) => E(guidance(r[4])[0])],
    ['院校入口', (r) => homepage(r[1]) + ' ' + go('question', '咨询此课程', r[0] + ' 申请条件')],
  ]
  const table =
    '<div class="scroll"><table><tbody>' +
    rows
      .map(
        ([k, fn]) =>
          '<tr><th>' + k + '</th>' + data.map((r) => '<td>' + fn(r) + '</td>').join('') + '</tr>'
      )
      .join('') +
    '</tbody></table></div>'
  dialog(
    single ? '课程登记详情' : '逐项比较课程',
    table +
      '<p class="note">登记地点按州汇总。注册不代表本轮开放申请、职业认可或录取保证。收费、先修课、语言和开放学期须在课程官网核实。若链接未能定位，请在 CRICOS 搜索完整代码。</p>' +
      refs([...new Set(['cricos', 'register', ...data.flatMap((r) => guidance(r[4])[1])])]) +
      '<div class="actions">' +
      go('dbexport', '导出核实清单', ids.join(','), 'primary') +
      '</div>',
    true
  )
}
function exportList(v) {
  const lines = v
    .split(',')
    .map((k) => row(k))
    .map((r) =>
      [getProviders()[r[1]][1], r[2], fmt(r), courseLink(r[0]), guidance(r[4])[0]].join('\n')
    )
  download(
    '小梦 · CRICOS 2026-12-01 登记信息\n\n' +
      lines.join('\n\n') +
      '\n\n请核对国际生招生季、先修、英语单项、各学年费用与职业认证。以上不构成录取承诺。',
    '小梦-专业核实清单'
  )
}
function changePage(delta) {
  page = Math.max(1, page + delta)
  renderPage()
  $('#dbbar').scrollIntoView({ block: 'start' })
}
export const nationalTools = {
  dbmode: (v) => {
    mode = v
    query = ''
    filter = {}
    draw()
  },
  dbreset: () => {
    filter = {}
    query = ''
    draw()
  },
  field: (key) => {
    filter = { ...filter, key, label: '', codes: [] }
    query = ''
    draw()
  },
  dbschool: (code) => {
    mode = 'course'
    filter = { ids: [providerIndex(code)] }
    query = ''
    draw()
  },
  dbprev: () => changePage(-1),
  dbnext: () => changePage(1),
  dbpick: (id) => {
    if (picked.has(id)) picked.delete(id)
    else if (picked.size < 3) picked.add(id)
    else notice('可同时选 3 项，请先取消一项。')
    renderPage()
  },
  dbremove: (id) => {
    picked.delete(id)
    renderPage()
    const next = $('#picks button') || $('#dbsearch')
    next.focus({ preventScroll: true })
  },
  dbclear: () => {
    picked.clear()
    renderPage()
  },
  dbdetail: (id) => detail([id]),
  dbcompare: () => detail([...picked]),
  dbexport: exportList,
}
