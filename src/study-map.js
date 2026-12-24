import {
  Group,
  Color,
  Vector2,
  Vector3,
  Mesh,
  Shape,
  Path,
  ExtrudeGeometry,
  MeshStandardMaterial,
  LineLoop,
  LineBasicMaterial,
  BufferGeometry,
} from 'three'
import boundaries from './australia.json' with { type: 'json' }
import { mountSurface } from './surface.js'
import { regionNames } from './registry.js'
import { icon } from './art.js'

// Schematic equirectangular projection centred on Australia, not a campus map.
// Coordinates in the compact source file are hundredths of a degree.
const width = 49,
  height = 34.8,
  tilt = -0.47
const positions = {
  WA: [23, 44],
  NT: [50, 29],
  QLD: [72, 34],
  SA: [50, 59],
  NSW: [74, 59],
  VIC: [65, 76],
  TAS: [73, 90],
  ACT: [90, 71],
}
const shortNames = {
  WA: '西澳',
  NT: '北领地',
  QLD: '昆州',
  SA: '南澳',
  NSW: '新州',
  VIC: '维州',
  TAS: '塔州',
  ACT: '首都领地',
}
const codes = Object.keys(positions)
const project = (arr) => {
  const list = []
  for (let i = 0; i < arr.length; i += 2)
    list.push(new Vector2((arr[i] / 100 - 133.5) * 0.92, arr[i + 1] / 100 + 27))
  return list
}
function geometry() {
  return codes.map((code) => ({ code, rings: boundaries[code].map(project) }))
}

function flatMap(shapes) {
  return (
    '<svg viewBox="-24.5 -17.4 49 34.8" class="landscape" aria-hidden="true">' +
    shapes
      .map(({ code, rings }) => {
        const d = rings
          .map(
            (r) =>
              'M' +
              r.map((p) => p.x.toFixed(3) + ',' + (-p.y * Math.cos(tilt)).toFixed(3)).join('L') +
              'Z'
          )
          .join('')
        return '<path data-land="' + code + '" d="' + d + '"/>'
      })
      .join('') +
    '</svg>'
  )
}

function makeRegion(world, { code, rings }, picks) {
  const group = new Group()
  world.add(group)
  const face = new MeshStandardMaterial({ color: 0x82c6ff, roughness: 0.72 })
  const side = new MeshStandardMaterial({ color: 0x467dbd })
  const stroke = new LineBasicMaterial({ color: 0xf1faff })
  const base = code === 'ACT' ? 0.04 : 0
  rings.forEach((points, i) => {
    const shape = new Shape(points)
    if (code === 'NSW' && !i) shape.holes.push(new Path(project(boundaries.ACT[0])))
    const geo = new ExtrudeGeometry(shape, { depth: 1.19, bevelEnabled: false })
    geo.translate(0, 0, -1.19)
    const land = new Mesh(geo, [face, side])
    land.userData.id = code
    picks.push(land)
    const boundary = new BufferGeometry().setFromPoints(
      points.map((p) => new Vector3(p.x, p.y, 0.027))
    )
    group.add(land, new LineLoop(boundary, stroke))
  })
  const target = new Color()
  let lift = base
  return {
    set(color, mode) {
      lift = base + (mode === 'selected' ? 1.35 : mode === 'hover' ? 0.66 : 0)
      target.set(color)
    },
    frame(t) {
      const next = group.position.z + (lift - group.position.z) * t
      group.position.z = Math.abs(lift - next) < 0.003 ? lift : next
      face.color.lerp(target, t)
      if (
        Math.abs(face.color.r - target.r) +
          Math.abs(face.color.g - target.g) +
          Math.abs(face.color.b - target.b) <
        0.006
      )
        face.color.copy(target)
      side.color.copy(face.color).multiplyScalar(0.57)
      return group.position.z !== lift || !face.color.equals(target)
    },
  }
}

export function mountMap(root, select) {
  const shapes = geometry()
  root.innerHTML =
    flatMap(shapes) +
    codes
      .map((code) => {
        const [x, y] = positions[code]
        return (
          '<button class="pin pin-' +
          code +
          '" data-pin="' +
          code +
          '" style="left:' +
          x +
          '%;top:' +
          y +
          '%"><b><em>' +
          shortNames[code] +
          '</em>' +
          code +
          '</b><span></span></button>'
        )
      })
      .join('') +
    '<i class="north" aria-hidden="true">N' +
    icon('ArrowUp', 18) +
    '</i>'
  const pins = [...root.querySelectorAll('.pin')]
  const paths = [...root.querySelectorAll('[data-land]')]
  let active = '',
    hovered = '',
    stats,
    peak
  function hover(code = '') {
    if (hovered === code) return
    hovered = code
    paint()
  }
  const model = mountSurface(root, width, height, (scene, invalidate) => {
    const world = new Group()
    world.rotation.x = tilt
    scene.add(world)
    const pick = []
    const regions = shapes.map((s) => makeRegion(world, s, pick))
    return {
      pick,
      hover,
      select,
      paint(i, color, mode) {
        regions[i].set(color, mode)
        invalidate()
      },
      frame(t) {
        let moving = false
        for (const region of regions) if (region.frame(t)) moving = true
        return moving
      },
    }
  })
  for (const el of [...pins, ...paths]) {
    const id = el.dataset.pin || el.dataset.land
    el.onclick = () => select(id)
    el.onpointerenter = el.onfocus = () => hover(id)
    el.onpointerleave = el.onblur = () => hover()
  }
  function paint() {
    if (!stats) return
    codes.forEach((code, i) => {
      const on = code === active
      const hot = code === hovered
      const mode = on ? 'selected' : hot ? 'hover' : ''
      const n = stats[code].count
      const ratio = Math.sqrt(n / peak)
      const shade =
        ratio > 0.8
          ? '#528df5'
          : ratio > 0.53
            ? '#66adf5'
            : ratio > 0.25
              ? '#82c9fb'
              : n
                ? '#a0dcfb'
                : '#d3deef'
      const color = on ? '#ffb849' : hot ? '#58d2c4' : shade
      model?.paint(i, color, mode)
      paths[i].style.fill = color
      pins[i].setAttribute('aria-pressed', String(on))
      pins[i].classList.toggle('hot', hot)
    })
  }
  return (bins, code) => {
    stats = bins
    active = code
    peak = Math.max(1, ...codes.map((c) => bins[c].count))
    pins.forEach((pin) => {
      const k = pin.dataset.pin,
        n = bins[k].count.toLocaleString('zh-CN')
      pin.querySelector('span').textContent = n
      pin.setAttribute('aria-label', regionNames[k] + ' ' + n + ' 条课程登记')
      pin.title = regionNames[k] + ' · ' + n + ' 条'
    })
    paint()
  }
}
