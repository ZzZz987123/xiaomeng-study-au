import { unpack } from './codec.js'
import { schoolCodes, registryBase64 } from './registry-data.js'
import meta from './registry-meta.json' with { type: 'json' }

// Only these short identifiers are needed before the first directory request.
export const providerCodes = schoolCodes.match(/.{6}/g)
const positions = new Map(providerCodes.map((code, i) => [code, i]))
export const providerIndex = (code) => positions.get(code) ?? -1
let data, records, providers, byCode
export function registryLoaded() {
  return !!data
}

export function columns() {
  if (data) return data
  const packet = registryBase64()
  const d = JSON.parse(unpack(packet))
  const n = meta.courseCount
  const columns = [
    d.levels,
    d.weeks,
    d.registrationFees,
    d.titles[1],
    d.primary[1],
    d.secondary[1],
    d.regions[1],
  ]
  if (
    d.v !== 1 ||
    d.providers.length !== meta.providers ||
    d.codes.length !== n * 7 ||
    d.offsets.length !== meta.providers + 1 ||
    d.offsets.at(-1) !== n ||
    columns.some((c) => c.length !== n)
  )
    throw new Error('Unexpected CRICOS layout')
  data = d
  return d
}
export function getProviders() {
  return (providers ??= columns().providers.map((p, i) => [providerCodes[i], ...p]))
}
// Materialize records once for the public lookup API. All filters return stable
// references to these rows, never separately populated copies of admissions data.
export function allRows() {
  if (records) return records
  const {
    offsets,
    codes,
    levels,
    weeks,
    registrationFees,
    titles: [titles, ti],
    primary: [a, ai],
    secondary: [b, bi],
    regions: [states, si],
  } = columns()
  const n = meta.courseCount,
    list = new Array(n)
  for (let p = 0; p < providerCodes.length; p++)
    for (let i = offsets[p]; i < offsets[p + 1]; i++) {
      list[i] = [
        codes.slice(i * 7, i * 7 + 7),
        p,
        titles[ti[i]],
        levels[i],
        a[ai[i]],
        b[bi[i]],
        weeks[i],
        states[si[i]],
        registrationFees[i],
      ]
    }
  records = list
  return records
}
export function row(code) {
  const list = allRows()
  if (!byCode) {
    byCode = new Map()
    for (const r of list) byCode.set(r[0], r)
  }
  return byCode.get(String(code).toUpperCase())
}
