import { schools } from './knowledge.js'
import {
  fields,
  fieldKeys,
  coreIds,
  providerCodes,
  providerIndex,
  nameOf,
  nameFor,
  studyLevels,
  regionNames,
} from './registry.js'

export const backgrounds = [
  '计算机相关',
  '非计算机专业',
  '高中或预科',
  '大专或高职',
  '本科在读',
  '本科已毕业',
  '研究生在读或已毕业',
  '已有工作经验',
]
const preset = ['计算机', '商科']
export const profileKeys = ['track', 'level', 'school', 'region', 'background']
const schoolIds = new Map(schools.map((s) => [s.name, s.id]))
const namesByCode = new Map(schools.map((s) => [coreIds[s.id], s.name]))
const valid = {
  track: new Set([...preset, ...fieldKeys]),
  level: new Set(Object.keys(studyLevels)),
  school: new Set([...schoolIds.keys(), ...providerCodes]),
  region: new Set(Object.keys(regionNames)),
  background: new Set(backgrounds),
}
export const emptyProfile = () => Object.fromEntries(profileKeys.map((k) => [k, '']))
export function validProfile(p) {
  return (
    !!p &&
    typeof p === 'object' &&
    !Array.isArray(p) &&
    Object.getPrototypeOf(p) === Object.prototype &&
    Object.keys(p).length === profileKeys.length &&
    profileKeys.every((k) => Object.hasOwn(p, k) && (p[k] === '' || valid[k].has(p[k])))
  )
}
export function profileSummary(p) {
  const i = providerIndex(p.school)
  return [
    i >= 0 ? nameOf(i) : p.school,
    fields[p.track]?.[0] || p.track,
    p.level,
    regionNames[p.region],
    p.background,
  ]
    .filter(Boolean)
    .join(' · ')
}
export const profileInstitutionValue = (i) => namesByCode.get(providerCodes[i]) || providerCodes[i]
export function profileContext(p = {}) {
  const id = schoolIds.get(p.school)
  const index = providerIndex(id ? coreIds[id] : p.school)
  const track = preset.includes(p.track) ? p.track : ''
  const key = fields[p.track] ? p.track : track === '计算机' ? '0201' : track === '商科' ? '08' : ''
  const level = p.level || '',
    region = p.region || ''
  const ctx = { track, schools: id ? [id] : [], background: p.background || '' }
  const isDirectory = !!(
    (index >= 0 && !id) ||
    region ||
    fields[p.track] ||
    (level && (!id || level !== '硕士'))
  )
  if (isDirectory)
    ctx.directory = {
      ids: index >= 0 ? [index] : [],
      key,
      label: key ? nameFor(key) : '',
      level,
      region,
      codes: [],
      shown: [],
    }
  return ctx
}
