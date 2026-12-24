import { $, esc, btn, refs } from './ui.js'
import { icon } from './art.js'
import { fieldKeys, nameFor, regionNames, studyLevels, nameOf, getProviders } from './registry.js'
import { byLocation, leadingProviders, matchingFields } from './locations.js'
import { mountMap } from './study-map.js'

const pretty = (n) => n.toLocaleString('zh-CN')
const scope = { region: '', level: '', key: '' }
const opt = (v, t) => '<option value="' + esc(v) + '">' + esc(t) + '</option>'

function filters() {
  const levels = Object.keys(studyLevels)
    .map((k) => opt(k, k))
    .join('')
  return (
    '<div class="map-filters">' +
    '<label>查找学科<input type="search" maxlength="64" autocomplete="off" id="mapSearch" placeholder="输入护理、IT 或分类代码"></label>' +
    '<label>学科方向<select id="mapField"></select></label>' +
    '<label>学历层次<select id="mapLevel">' +
    opt('', '全部学历') +
    levels +
    '</select></label>' +
    '<label>州或领地<select id="mapRegion">' +
    opt('', '全澳') +
    Object.entries(regionNames)
      .map(([c, n]) => opt(c, n))
      .join('') +
    '</select></label>' +
    '<button class="plain" id="mapReset">' +
    icon('RotateCcw', 15) +
    ' 重置</button></div>'
  )
}
function summary(bin) {
  const providers = leadingProviders(bin)
  return (
    '<div class="area-name">' +
    icon('MapPin', 22) +
    '<h2>' +
    esc(regionNames[scope.region] || '全澳概览') +
    '</h2>' +
    (scope.region ? '<button class="plain" id="mapAll">返回全澳</button>' : '') +
    '</div>' +
    '<div class="map-stats"><div><strong>' +
    pretty(bin.count) +
    '</strong><span>课程登记</span></div>' +
    '<div><strong>' +
    pretty(bin.schools.size) +
    '</strong><span>匹配机构代码</span></div></div>' +
    (bin.count
      ? '<h3>可以从这些院校看起</h3><p>按匹配课程数列出前三项，点击查看。</p><div class="map-schools">' +
        providers
          .map(([id, n]) => {
            const name = esc(nameOf(id))
            return (
              '<button data-school="' +
              id +
              '" title="' +
              name +
              '"><span><b>' +
              name +
              '</b><small>' +
              esc(getProviders()[id][0]) +
              '</small></span><strong>' +
              pretty(n) +
              ' 条</strong>' +
              icon('ChevronRight', 15) +
              '</button>'
            )
          })
          .join('') +
        '</div>' +
        '<button id="mapOpen" class="primary">查看 ' +
        pretty(bin.count) +
        ' 条课程 ' +
        icon('ArrowRight', 18) +
        '</button>'
      : '<h3>这个组合暂无登记记录</h3><p>尝试切换州、放宽学历或查看相邻学科。登记分类和大学的主修名称可能不同。</p><button id="mapBroaden" class="soft">重新选择条件</button>')
  )
}

export function atlas(open, initial) {
  if (initial) Object.assign(scope, initial)
  $('#tools').innerHTML =
    '<div class="toolhead atlas-title"><h1>地图选校</h1><p>点选州或领地，查看与学科、学历匹配的课程。</p></div>' +
    filters() +
    '<div id="mapEmpty" class="surface" role="status" hidden><h3>没有找到这个学科</h3><p class="note">试试中文、英文或分类代码。查具体学校或课程名称，可以打开全澳院校。</p><div class="actions">' +
    btn('directory', '到全澳院校查课程', 'Search') +
    '</div></div>' +
    '<div class="atlas-layout"><section class="map-card">' +
    '<div class="map-hint">' +
    icon('MapPin', 16) +
    ' 点选地图切换地区</div>' +
    '<div id="mapWorld" role="group" aria-label="澳大利亚课程分布"></div>' +
    '<div class="map-legend"><span>课程少</span><i></i><span>多</span><b></b>当前选择</div></section>' +
    '<section id="mapSummary" class="surface" aria-live="polite"></section></div>' +
    '<p class="note">依据 CRICOS 2026-12-01 快照，按登记学科或相关课程名称筛选。跨州授课的课程在各州分别显示，全国去重。地点待核的记录仅计入全澳。地图为州级示意，不表示校区地址、招生状态或院校排名。</p>' +
    refs(['register', 'cricos', 'asced']) +
    '<p class="map-credit">州界示意采用 <a href="https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/" target="_blank" rel="noopener noreferrer">Natural Earth</a> 数据，经简化处理。</p>'
  let bins
  const query = $('#mapSearch'),
    field = $('#mapField'),
    level = $('#mapLevel'),
    region = $('#mapRegion')
  const drawMap = mountMap($('#mapWorld'), (r) => selectRegion(r === scope.region ? '' : r))
  function selectRegion(code) {
    scope.region = region.value = code
    drawMap(bins, code)
    const info = $('#mapSummary')
    info.innerHTML = summary(bins[code])
    for (const el of info.querySelectorAll('[data-school]')) {
      el.onclick = () => open({ ...scope, ids: [Number(el.dataset.school)] })
    }
    if ($('#mapAll'))
      $('#mapAll').onclick = () => {
        selectRegion('')
        region.focus({ preventScroll: true })
      }
    if ($('#mapOpen')) $('#mapOpen').onclick = () => open({ ...scope })
    if ($('#mapBroaden')) $('#mapBroaden').onclick = reset
  }
  function refresh() {
    field.value = scope.key
    level.value = scope.level
    bins = byLocation(scope)
    selectRegion(scope.region)
  }
  function search() {
    const keys = matchingFields(query.value)
    const empty = keys.length === 0
    $('#mapEmpty').hidden = !empty
    $('.atlas-layout').hidden = empty
    field.disabled = empty
    field.innerHTML =
      (query.value.trim() ? '' : opt('', '全部学科')) +
      (empty ? opt('', '无匹配') : keys.map((k) => opt(k, nameFor(k) + ' · ' + k)).join(''))
    if (!empty) {
      if (query.value.trim()) scope.key = keys[0]
      refresh()
    }
  }
  query.oninput = (e) => {
    if (!e.isComposing) {
      if (!query.value.trim()) scope.key = ''
      search()
    }
  }
  query.oncompositionend = search
  function reset() {
    Object.assign(scope, { level: '', key: '', region: '' })
    query.value = ''
    search()
  }
  field.onchange = () => {
    scope.key = field.value
    refresh()
  }
  level.onchange = () => {
    scope.level = level.value
    refresh()
  }
  region.onchange = () => selectRegion(region.value)
  $('#mapReset').onclick = reset
  search()
}

export function mapLink(directory) {
  if (
    !directory ||
    directory.excludeCore ||
    directory.tafe ||
    directory.ids?.length ||
    directory.codes?.length ||
    directory.text
  )
    return ''
  if (!fieldKeys.includes(directory.key) && !regionNames[directory.region]) return ''
  return btn(
    'answerAtlas',
    '查看地区分布',
    'MapPin',
    'soft',
    [directory.key, directory.level, directory.region].join('|')
  )
}
export function mapScope(value) {
  const [key, level, region] = value.split('|')
  return {
    key: fieldKeys.includes(key) ? key : '',
    level: Object.hasOwn(studyLevels, level) ? level : '',
    region: Object.hasOwn(regionNames, region) ? region : '',
  }
}
