import * as T from 'three'
import { travelScene, globeControl } from './travel.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// A single orthographic scene, in model space. The camera faces +Z-facing surfaces.
let sphere
const point = (x, y, z) => new T.Vector3(x, y, z)
const mat = (color, roughness = 0.75) => new T.MeshStandardMaterial({ color, roughness })
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
function mesh(g, geo, material, x, y, z) {
  const m = new T.Mesh(geo, material)
  m.position.set(x, y, z)
  g.add(m)
  return m
}
function oval(g, m, x, y, z, w, h, d, rot = 0) {
  const o = mesh(g, sphere, m, x, y, z)
  o.scale.set(w, h, d)
  o.rotation.z = rot
  return o
}
function tube(g, m, pts, r) {
  const p = new T.CatmullRomCurve3(pts.map((p) => point(...p)))
  return mesh(g, new T.TubeGeometry(p, 28, r, 10, false), m, 0, 0, 0)
}
function makeKoala(scene) {
  sphere ??= new T.SphereGeometry(1, 28, 18)
  const body = group(scene, 0, -0.32, 0)
  const fur = mat(0xb3bfd4),
    velvet = mat(0xe0e6f0),
    inner = mat(0xffc4bb),
    rose = mat(0xff989f)
  const blue = mat(0x2361ed),
    navy = mat(0x172e63),
    gold = mat(0xffad20),
    white = mat(0xfffbef)
  const ink = mat(0x19182c, 0.26),
    nose = mat(0x29263a, 0.44)
  const glint = new T.MeshBasicMaterial({ color: 0xffffff })
  oval(body, blue, 0, -0.97, 0, 0.84, 0.94, 0.57)
  oval(body, navy, 0, -0.51, 0.14, 0.79, 0.35, 0.58)
  oval(body, blue, 0, -0.58, 0.19, 0.89, 0.35, 0.59)
  // Shoulder bag, hood and drawstrings.
  oval(body, gold, 0.41, -1.04, -0.42, 0.61, 0.71, 0.46, 0.21)
  for (const side of [-1, 1]) {
    tube(
      body,
      white,
      [
        [side * 0.23, -0.66, 0.68],
        [side * 0.23, -0.88, 0.61],
        [side * 0.32, -1.1, 0.59],
      ],
      0.026
    )
    oval(body, white, side * 0.32, -1.1, 0.59, 0.036, 0.065, 0.04)
    oval(body, gold, side * 0.66, -1.02, 0.34, 0.105, 0.51, 0.116, side * 0.23)
  }
  const head = group(body, 0, 0.37, 0.03)
  const eyes = []
  for (const s of [-1, 1]) {
    const ear = group(head, s * 0.99, 0.17, -0.08)
    ear.rotation.z = -s * 0.25
    oval(ear, fur, 0, 0, 0, 0.565, 0.62, 0.345)
    oval(ear, velvet, s * 0.014, 0, 0.128, 0.482, 0.535, 0.285)
    oval(ear, inner, 0, -0.004, 0.221, 0.364, 0.418, 0.212)
    oval(ear, velvet, -s * 0.06, -0.26, 0.335, 0.216, 0.112, 0.065, s * 0.12)
  }
  const skull = new T.SphereGeometry(1, 40, 28)
  const pos = skull.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    pos.setXYZ(
      i,
      pos.getX(i) * (1.132 - 0.12 * y),
      y * 0.98 - 0.004,
      pos.getZ(i) * (0.868 - 0.101 * y)
    )
  }
  skull.computeVertexNormals()
  mesh(head, skull, fur, 0, 0, 0)
  oval(head, white, 0, -0.408, 0.68, 0.504, 0.368, 0.208)
  for (const s of [-1, 1]) {
    const eye = group(head, s * 0.459, -0.11, 0.816)
    eye.rotation.y = s * 0.35
    oval(eye, ink, 0, 0, 0, 0.092, 0.123, 0.074)
    oval(eye, glint, -0.021, 0.045, 0.063, 0.029, 0.03, 0.015)
    eyes.push(eye)
    const cheek = oval(head, rose, s * 0.69, -0.307, 0.691, 0.148, 0.079, 0.039, -s * 0.1)
    cheek.rotation.y = s * 0.59
    tube(
      head,
      nose,
      [
        [s * 0.404, 0.145, 0.802],
        [s * 0.478, 0.174, 0.781],
        [s * 0.554, 0.159, 0.752],
      ],
      0.021
    )
  }
  oval(head, nose, 0, -0.174, 0.868, 0.221, 0.245, 0.176)
  oval(head, mat(0x777587), -0.049, -0.066, 1.016, 0.055, 0.024, 0.013, 0.19)
  tube(
    head,
    nose,
    [
      [0, -0.372, 0.914],
      [0, -0.436, 0.897],
      [0, -0.473, 0.88],
    ],
    0.015
  )
  tube(
    head,
    nose,
    [
      [-0.14, -0.465, 0.887],
      [-0.072, -0.51, 0.884],
      [0, -0.476, 0.896],
      [0.072, -0.51, 0.884],
      [0.14, -0.465, 0.887],
    ],
    0.017
  )
  const cap = group(head, 0.012, 0.817, 0)
  cap.rotation.z = -0.107
  cap.rotation.x = 0.24
  oval(cap, navy, 0, -0.058, 0, 0.765, 0.212, 0.68)
  const ring = mesh(cap, new T.CylinderGeometry(0.716, 0.736, 0.21, 64), navy, 0, 0.042, 0)
  ring.scale.z = 0.89
  const top = mesh(
    cap,
    new RoundedBoxGeometry(1.61, 0.104, 1.61, 4, 0.044),
    mat(0x203b7e),
    0,
    0.177,
    0
  )
  top.rotation.y = 0.785
  oval(cap, gold, 0, 0.242, 0, 0.103, 0.039, 0.103)
  const tassel = group(cap)
  tube(
    tassel,
    gold,
    [
      [0, 0.24, 0.01],
      [-0.4, 0.241, 0.17],
      [-0.818, 0.242, 0.307],
      [-0.906, 0.113, 0.361],
      [-0.936, -0.246, 0.53],
    ],
    0.026
  )
  oval(tassel, gold, -0.936, -0.256, 0.533, 0.068, 0.082, 0.068)
  mesh(
    tassel,
    new T.CylinderGeometry(0.047, 0.094, 0.274, 24),
    gold,
    -0.944,
    -0.423,
    0.56
  ).rotation.z = -0.09
  const waving = group(body, 0.93, -0.876, 0.34)
  oval(waving, blue, 0.055, 0.23, 0.03, 0.262, 0.48, 0.256, -0.13)
  oval(waving, mat(0x417bfd), 0.096, 0.556, 0.043, 0.277, 0.128, 0.269, -0.08)
  oval(waving, fur, 0.13, 0.796, 0.039, 0.238, 0.306, 0.243)
  oval(waving, inner, 0.13, 0.78, 0.259, 0.12, 0.115, 0.03)
  for (let i = -1; i < 2; i++)
    oval(waving, inner, 0.13 + i * 0.113, 0.945 - Math.abs(i) * 0.037, 0.235, 0.047, 0.048, 0.032)
  oval(waving, fur, -0.063, 0.732, 0.147, 0.116, 0.146, 0.099)
  oval(body, blue, -0.802, -0.974, 0, 0.264, 0.5, 0.266, -0.23)
  return { body, head, waving, eyes, tassel }
}
export function mountKoala(container) {
  const poster = container.querySelector('img')
  const canvas = container.querySelector('canvas')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let renderer
  function fallback() {
    container.dataset.render = 'poster'
    canvas.hidden = true
    poster.hidden = false
  }
  try {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
    })
    if (!gl) {
      fallback()
      return
    }
    renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true })
  } catch {
    fallback()
    return
  }
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-2.9, 2.9, 1.9, -1.42, 0.1, 30)
  camera.position.set(0, 0, 9)
  const mascot = group(scene, 1.13, -0.01, 0.45)
  mascot.scale.setScalar(0.96)
  const model = makeKoala(mascot)
  let animateTravel
  try {
    animateTravel = travelScene(scene)
  } catch {
    renderer.dispose()
    fallback()
    return
  }
  scene.add(new T.HemisphereLight(0xffffff, 0xffe3ff, 1.56))
  function light(color, intensity, x, y, z) {
    const l = new T.DirectionalLight(color, intensity)
    l.position.set(x, y, z)
    scene.add(l)
  }
  light(0xfff7ef, 2.14, -3, 5, 4)
  light(0xcde4ff, 1.13, 3, 2, 2)
  light(0xe0f3ff, 2.9, 3, 4, -3)
  renderer.setPixelRatio(1)
  renderer.setSize(1044, 598, false)
  let mouseX = 0,
    mouseY = 0,
    active = false,
    frame = 0,
    last = 0,
    cheer = -6000
  let lost = false
  const orbit = globeControl(container.parentElement.querySelector('.globe-hit'), () => {
    if (!lost && reduced.matches) draw(0)
  })
  const move = (e) => {
    if (lost || !active || reduced.matches) return
    const rect = container.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    mouseX = Math.max(-1, Math.min(1, (e.clientX - rect.left - rect.width / 2) / rect.width))
    mouseY = Math.max(-1, Math.min(1, (e.clientY - rect.top - rect.height / 2) / rect.height))
  }
  function draw(now = 0) {
    const t = now / 1000
    const energy = reduced.matches ? 0 : Math.max(0, 1 - (now - cheer) / 1450)
    const [angle, hover] = orbit.frame(reduced.matches)
    animateTravel(t, angle, hover, energy)
    model.head.rotation.y += (-0.108 + mouseX * 0.265 - model.head.rotation.y) * 0.14
    model.head.rotation.x += (mouseY * 0.128 - model.head.rotation.x) * 0.14
    model.head.rotation.z = -0.051 + 0.031 * Math.sin(t * 1.68) + energy * 0.1
    model.body.position.y =
      -0.286 + 0.028 * Math.sin(t * 2.1) + energy * Math.abs(Math.sin(7 * t)) * 0.17
    model.waving.rotation.z =
      -0.835 + (0.129 + energy * 0.32) * Math.sin(t * (energy > 0 ? 11 : 3.4))
    model.tassel.rotation.x = 0.025 * Math.cos(t * 3.1)
    for (const eye of model.eyes)
      eye.scale.y = 1 - 0.92 * Math.pow(Math.max(0, Math.sin(t * 1.61 - 1.9)), 115)
    renderer.render(scene, camera)
  }
  function tick(now) {
    if (!active || document.hidden || reduced.matches) return
    if (now - last >= 40) {
      draw(now)
      last = now
    }
    frame = requestAnimationFrame(tick)
  }
  function sync() {
    if (lost) return
    cancelAnimationFrame(frame)
    if (active && !document.hidden && !reduced.matches) frame = requestAnimationFrame(tick)
    else draw(0)
  }
  function cheerUp() {
    cheer = performance.now()
    if (reduced.matches) draw(0)
  }
  container.addEventListener('click', cheerUp)
  document.addEventListener('pointermove', move, { passive: true })
  document.addEventListener('visibilitychange', sync)
  reduced.addEventListener('change', sync)
  const observer = new IntersectionObserver((entries) => {
    active = entries[0].isIntersecting
    sync()
  })
  observer.observe(container)
  canvas.addEventListener('webglcontextlost', () => {
    lost = true
    active = false
    orbit.dispose()
    observer.disconnect()
    cancelAnimationFrame(frame)
    container.removeEventListener('click', cheerUp)
    document.removeEventListener('pointermove', move)
    document.removeEventListener('visibilitychange', sync)
    reduced.removeEventListener('change', sync)
    fallback()
  })
  draw(0)
  poster.hidden = true
  canvas.hidden = false
  container.dataset.render = 'three'
}
