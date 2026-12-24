import { BufferGeometry, Shape, ExtrudeGeometry, MeshStandardMaterial, Mesh, Group } from 'three'
import { mountSurface } from './surface.js'
import { num } from './budget.js'

const tau = Math.PI * 2
const colors = ['#4778fc', '#36c5ba', '#ffb348', '#9c82ed']
const names = ['学费', '房租', '生活费', '其他支出']
function portion(start, end) {
  const arc = new Shape()
  const gap = Math.min(0.015, (end - start) * tau * 0.06)
  const from = Math.PI / 2 - start * tau - gap,
    to = Math.PI / 2 - end * tau + gap
  arc.absarc(0, 0, 2.5, from, to, true)
  arc.absarc(0, 0, 1.56, to, from, false)
  arc.closePath()
  const geo = new ExtrudeGeometry(arc, {
    depth: 0.39,
    curveSegments: Math.max(5, Math.ceil(48 * (end - start))),
    bevelEnabled: end - start > 0.015,
    bevelThickness: 0.025,
    bevelSize: 0.019,
    bevelSegments: 2,
  })
  geo.translate(0, 0, -0.25)
  return geo
}

function makeChart(host, hover, select) {
  return mountSurface(host, 6.35, 5.4, (scene, invalidate) => {
    const platter = new Group()
    platter.rotation.x = -0.66
    scene.add(platter)
    const slices = colors.map((color, id) => {
      const top = new MeshStandardMaterial({ color, roughness: 0.44 })
      const side = top.clone()
      side.color.multiplyScalar(0.58)
      const mesh = new Mesh(undefined, [top, side])
      mesh.userData.id = id
      platter.add(mesh)
      return mesh
    })
    let picked = -1
    return {
      hover,
      select,
      pick: slices,
      layout(ratios) {
        let cursor = 0
        slices.forEach((mesh, i) => {
          const amount = ratios[i]
          if (mesh.userData.start === cursor && mesh.userData.amount === amount) {
            cursor += amount
            return
          }
          const mid = tau * (cursor + amount / 2)
          Object.assign(mesh.userData, {
            start: cursor,
            amount,
            x: Math.sin(mid),
            y: Math.cos(mid),
          })
          mesh.geometry.dispose()
          mesh.geometry = amount ? portion(cursor, cursor + amount) : new BufferGeometry()
          mesh.visible = amount > 0
          cursor += amount
        })
        invalidate()
      },
      focus(i) {
        picked = i
        invalidate()
      },
      frame(t) {
        let moving = false
        for (const mesh of slices) {
          if (!mesh.visible) continue
          const { id, x, y } = mesh.userData
          const aim = picked === id ? 1 : 0
          const z = mesh.position.z + (aim * 0.31 - mesh.position.z) * t
          const diff = Math.abs(z - aim * 0.31)
          const lift = diff < 0.002 ? aim * 0.31 : z
          mesh.position.set(x * lift * 0.61, y * lift * 0.61, lift)
          if (diff >= 0.002) moving = true
        }
        return moving
      },
    }
  })
}

function percent(n) {
  return n > 0 && n < 0.0005 ? '<0.1%' : (Math.round(n * 1000) / 10).toLocaleString('zh-CN') + '%'
}
export function mountCosts(host) {
  const surface = host.querySelector('#ring')
  const flat = host.querySelector('.flat-ring')
  const summary = host.querySelector('.ring-text')
  const stage = host.querySelector('.chart-area')
  const legend = host.querySelector('.chart-legend')
  const rows = names.map((name, i) => {
    const el = document.createElement('button')
    el.type = 'button'
    el.innerHTML = '<i></i><span></span><small></small><b></b>'
    el.style.setProperty('--tone', colors[i])
    el.onclick = () => select(i)
    el.onpointerenter = (event) => {
      if (event.pointerType !== 'touch') hover(i)
    }
    el.onpointerleave = () => hover()
    el.onblur = () => hover()
    el.onfocus = () => hover(i)
    legend.append(el)
    return el
  })
  let locked = -1,
    pointed = -1,
    ratios = [],
    amounts = []
  const model = makeChart(surface, hover, select)
  function hover(i = -1) {
    pointed = i
    paint()
  }
  function select(i) {
    if (!amounts[i]) return
    locked = i === locked ? -1 : i
    pointed = -1
    paint()
  }
  function paint() {
    const index = pointed >= 0 ? pointed : locked
    const active = index >= 0 && amounts[index]
    rows.forEach((r, i) => {
      r.setAttribute('aria-pressed', String(i === locked))
      r.classList.toggle('chosen', i === index)
    })
    summary.querySelector('b').textContent = active ? percent(ratios[index]) : '支出占比'
    summary.querySelector('span').textContent = active ? names[index] : '点选查看'
    model?.focus(index)
  }
  flat.onclick = (event) => {
    const box = flat.getBoundingClientRect()
    const x = (event.clientX - box.left) / box.width - 0.5,
      y = (event.clientY - box.top) / box.height - 0.5
    const fraction = (Math.atan2(x, -y) / tau + 1) % 1
    let cursor = 0
    for (let i = 0; i < ratios.length; i++) {
      cursor += ratios[i]
      if (cursor > fraction) {
        select(i)
        break
      }
    }
  }
  return (result, weeks) => {
    const { parts, total } = result
    amounts = parts
    ratios = parts.map((v) => (total ? v / total : 0))
    if (!parts[locked]) locked = -1
    if (!parts[pointed]) pointed = -1
    const labels = ['学费', '房租 × ' + weeks + ' 周', '生活费 × 12 个月', '其他支出']
    stage.hidden = !total
    let current = 0
    const stops = ratios.map((v, i) => {
      const start = current
      current += v
      const r = rows[i]
      r.querySelector('span').textContent = labels[i]
      r.querySelector('small').textContent = percent(v)
      r.querySelector('b').textContent = 'A$ ' + num(parts[i])
      r.disabled = parts[i] === 0
      return colors[i] + ' ' + start * 100 + '% ' + current * 100 + '%'
    })
    flat.style.background = 'conic-gradient(' + stops.join(',') + ')'
    if (!surface.dataset.fallback) model?.layout(ratios)
    paint()
  }
}
