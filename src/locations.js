import { regionNames, findRows, fields, fieldKeys, norm } from './registry.js'

// One course may have locations in several regions. Within a region, count it
// once. The national total also includes records with no place on file.
export function byLocation(scope) {
  const bins = Object.fromEntries(
    ['', ...Object.keys(regionNames)].map((k) => [k, { count: 0, schools: new Map() }])
  )
  function add(bin, id) {
    bin.count++
    bin.schools.set(id, (bin.schools.get(id) || 0) + 1)
  }
  for (const row of findRows({ key: scope.key, level: scope.level })) {
    add(bins[''], row[1])
    for (const k of row[7].split('/')) if (k && bins[k]) add(bins[k], row[1])
  }
  return bins
}

export function leadingProviders(bin) {
  return [...bin.schools].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 3)
}
const options = fieldKeys.map((key) => ({ key, names: [key, ...fields[key]].map(norm) }))
export function matchingFields(query) {
  const text = norm(query) === 'it' ? '02' : norm(query)
  if (!text) return fieldKeys
  const exact = [],
    other = []
  for (const { key, names } of options) {
    if (names.includes(text)) exact.push(key)
    else if (names.some((v) => v.includes(text))) other.push(key)
  }
  return exact.concat(other)
}
