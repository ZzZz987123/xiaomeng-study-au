import * as T from 'three'
import land from 'world-atlas/land-110m.json' with { type: 'json' }
import { feature } from 'topojson-client'

const rad = Math.PI / 180
// Paint the embedded coastlines once. No tiles, external texture or font loads.
function oceanTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 1536
  canvas.height = 768
  const c = canvas.getContext('2d')
  const ocean = c.createLinearGradient(0, 0, 0, 768)
  ocean.addColorStop(0, '#aeeaff')
  ocean.addColorStop(0.4, '#62c6fd')
  ocean.addColorStop(1, '#2261de')
  c.fillStyle = ocean
  c.fillRect(0, 0, 1536, 768)
  c.scale(1536 / 360, 768 / 180)
  c.translate(180, 90)
  c.strokeStyle = '#ffffff4f'
  c.lineWidth = 0.27
  c.beginPath()
  for (let i = -180; i <= 180; i += 15) {
    c.moveTo(i, -90)
    c.lineTo(i, 90)
    if (Math.abs(i) < 90) {
      c.moveTo(-180, i)
      c.lineTo(180, i)
    }
  }
  c.stroke()
  const regions = feature(land, land.objects.land).features[0].geometry.coordinates
  c.lineJoin = 'round'
  for (const poly of regions) {
    const australia = poly[0].every(([lng, lat]) => lng > 111 && lng < 155 && lat < -9 && lat > -45)
    c.beginPath()
    for (const ring of poly) {
      // Unroll dateline crossings first (notably Fiji), then wrap copies at both edges.
      let x = ring[0][0]
      const track = ring.map(([lon, lat]) => {
        x = lon + 360 * Math.round((x - lon) / 360)
        return [x, -lat]
      })
      for (const offset of [-360, 0, 360]) {
        c.moveTo(track[0][0] + offset, track[0][1])
        for (const [lon, y] of track) c.lineTo(lon + offset, y)
        if (Math.abs(x - track[0][0]) > 300) {
          c.lineTo(x + offset, 90)
          c.lineTo(track[0][0] + offset, 90)
        }
        c.closePath()
      }
    }
    c.fillStyle = australia ? '#ffe082' : '#91edd3'
    c.strokeStyle = australia ? '#fff7cb' : '#d3fff0'
    c.lineWidth = australia ? 0.65 : 0.29
    c.fill('evenodd')
    c.stroke()
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}
function paint(color) {
  return new T.MeshStandardMaterial({ color, roughness: 0.51 })
}

function airplane(group, oval, white, blue, gold) {
  const plane = new T.Group()
  group.add(plane)
  oval(plane, white, 0, 0, 0, 0.52, 0.16, 0.16)
  oval(plane, blue, 0.336, 0.057, 0.054, 0.121, 0.071, 0.109)
  for (let i = 0; i < 3; i++) oval(plane, blue, 0.11 - i * 0.12, 0.046, 0.155, 0.034, 0.037, 0.017)
  const fin = oval(plane, blue, -0.389, 0.131, 0, 0.089, 0.189, 0.048)
  fin.rotation.z = 0.44
  for (const d of [-1, 1]) {
    const wing = oval(plane, blue, -0.045, -0.029, d * 0.316, 0.136, 0.038, 0.375)
    wing.rotation.y = -d * 0.4
    wing.rotation.x = -d * 0.12
    oval(plane, gold, 0.053, -0.104, d * 0.304, 0.165, 0.083, 0.08)
    const tail = oval(plane, blue, -0.408, 0.043, d * 0.15, 0.073, 0.025, 0.135)
    tail.rotation.y = -d * 0.32
  }
  plane.rotation.order = 'ZXY'
  plane.rotation.set(0.44, -0.32, 0.37)
  return plane
}
function flightLine(scene) {
  const path = new T.CatmullRomCurve3(
    [
      [-0.03, -1.22, -0.9],
      [-1.36, -1.2, 0.81],
      [-2.51, -0.69, 0.9],
      [-2.69, 0.19, 0.72],
      [-2.42, 0.84, 0.54],
      [-1.86, 1.28, 0.49],
    ].map((pos) => new T.Vector3(...pos))
  )
  const route = new T.Line(
    new T.BufferGeometry().setFromPoints(path.getPoints(90)),
    new T.LineDashedMaterial({
      color: 0xffffff,
      dashSize: 0.085,
      gapSize: 0.065,
      transparent: true,
      opacity: 0.95,
    })
  )
  route.computeLineDistances()
  scene.add(route)
}

export function travelScene(scene) {
  const ball = new T.SphereGeometry(1, 16, 10)
  const white = paint(0xfffefd),
    blue = paint(0x214db9),
    gold = paint(0xffb52b),
    red = paint(0xff473e)
  function oval(parent, material, x, y, z, w, h, d) {
    const m = new T.Mesh(ball, material)
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    parent.add(m)
    return m
  }
  const pivot = new T.Group()
  pivot.position.set(-1.05, 0.04, -0.97)
  scene.add(pivot)
  const globe = new T.Mesh(
    new T.SphereGeometry(1.26, 56, 36),
    new T.MeshStandardMaterial({ map: oceanTexture(), roughness: 0.61 })
  )
  pivot.add(globe)
  // Marker is a geographic reference to Australia, never to one campus.
  const marker = new T.Group()
  const lon = 135 * rad,
    lat = -26 * rad
  marker.position
    .set(Math.cos(lon) * Math.cos(lat), Math.sin(lat), -Math.sin(lon) * Math.cos(lat))
    .multiplyScalar(1.25)
  marker.rotation.y = lon + Math.PI / 2
  globe.add(marker)
  const point = new T.Mesh(new T.ConeGeometry(0.105, 0.245, 22), red)
  point.rotation.z = Math.PI
  point.position.set(0, 0.135, 0.061)
  marker.add(point)
  const pin = oval(marker, red, 0, 0.277, 0.07, 0.154, 0.154, 0.084)
  const dot = oval(marker, white, 0, 0.29, 0.147, 0.065, 0.066, 0.018)
  const shadow = oval(marker, paint(0xf6a134), 0, 0.005, 0, 0.105, 0.038, 0.049)
  const clouds = []
  for (const [x, y, z, k] of [
    [-2.2, -0.58, 0.24, 0.76],
    [-0.27, 1.13, -0.59, 0.58],
    [-0.05, -1.02, 0.51, 0.92],
  ]) {
    const cloud = new T.Group()
    cloud.position.set(x, y, z)
    cloud.scale.setScalar(k)
    scene.add(cloud)
    oval(cloud, white, 0, 0, 0, 0.49, 0.124, 0.15)
    oval(cloud, white, -0.21, 0.07, 0, 0.225, 0.19, 0.18)
    oval(cloud, white, 0.058, 0.12, 0, 0.225, 0.246, 0.194)
    oval(cloud, white, 0.26, 0.032, 0, 0.188, 0.142, 0.16)
    clouds.push({ cloud, x })
  }
  flightLine(scene)
  const plane = airplane(scene, oval, white, blue, gold)
  return (t, angle, hover, energy) => {
    pivot.rotation.x = (-16 + Math.sin(t * 0.78) * 1.9) * rad
    globe.rotation.y = 139 * rad + Math.sin(t * 0.49) * 0.109 + angle
    const lift = hover * 0.09 + energy * 0.12
    pivot.scale.setScalar(1 + hover * 0.026)
    point.scale.y = 1 + lift * 3
    point.position.y = 0.135 + lift * 0.35
    pin.position.y = 0.277 + lift
    dot.position.y = 0.29 + lift
    shadow.scale.x = 0.105 - lift * 0.09
    plane.position.set(
      -1.76 + 0.105 * Math.sin(t * 0.82),
      1.31 + 0.065 * Math.sin(t * 1.22) + lift * 0.61,
      0.56
    )
    plane.rotation.z = 0.29 + 0.07 * Math.sin(t * 1.38) + hover * 0.09
    clouds.forEach(({ cloud, x }, i) => {
      cloud.position.x = x + 0.07 * Math.sin(t * 0.79 + i)
    })
  }
}

// Direct manipulation is available even when idle animation is disabled.
export function globeControl(hit, redraw) {
  const events = new AbortController()
  const { signal } = events
  let drag = null,
    delta = 0,
    hovered = 0,
    hover = 0,
    moved = false
  hit.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || e.button !== 0) return
      moved = false
      drag = { id: e.pointerId, x: e.clientX, from: delta }
      hit.setPointerCapture(e.pointerId)
    },
    { signal }
  )
  hit.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerId !== drag?.id) return
      const dx = e.clientX - drag.x
      if (Math.abs(dx) > 5) moved = true
      if (moved) {
        delta = drag.from + (dx * 3.8) / hit.offsetWidth
        redraw()
      }
    },
    { signal }
  )
  hit.addEventListener(
    'lostpointercapture',
    (e) => {
      if (e.pointerId === drag?.id) {
        drag = null
        redraw()
      }
    },
    { signal }
  )
  hit.addEventListener(
    'click',
    (e) => {
      if (moved && e.detail) {
        e.preventDefault()
        e.stopPropagation()
      }
      moved = false
    },
    { signal }
  )
  hit.addEventListener(
    'pointerenter',
    () => {
      hovered = 1
      redraw()
    },
    { signal }
  )
  hit.addEventListener(
    'pointerleave',
    () => {
      hovered = 0
      redraw()
    },
    { signal }
  )
  return {
    frame(fixed) {
      if (!drag) delta *= fixed ? 0 : 0.88
      hover += (hovered - hover) * (fixed ? 1 : 0.19)
      return [delta, hover]
    },
    dispose() {
      events.abort()
    },
  }
}
