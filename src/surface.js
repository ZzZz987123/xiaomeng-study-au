// The atlas and cost chart are mutually exclusive. Keep a single GPU context for
// both and drop scene resources each time a view is replaced.
import {
  WebGLRenderer,
  Scene,
  OrthographicCamera,
  HemisphereLight,
  DirectionalLight,
  Raycaster,
  Vector2,
} from 'three'

let shared
let active
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

export function releaseView(reason) {
  active?.dispose(reason)
  active = null
}

function createRenderer() {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  const opts = { alpha: true, antialias: true }
  const context = canvas.getContext('webgl2', opts)
  if (!context) return null
  const renderer = new WebGLRenderer({ ...opts, canvas, context })
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      if (shared === renderer) {
        releaseView('context-lost')
        shared = null
        renderer.dispose()
      }
    },
    { once: true }
  )
  return renderer
}
function disposeScene(scene) {
  const resources = new Set()
  scene.traverse((obj) => {
    if (obj.geometry) resources.add(obj.geometry)
    if (obj.material) for (const m of [obj.material].flat()) resources.add(m)
  })
  for (const resource of resources) resource.dispose()
  scene.clear()
}

export function mountSurface(host, width, height, create) {
  releaseView()
  host.dataset.render = 'flat'
  try {
    shared ??= createRenderer()
    if (!shared) {
      host.dataset.fallback = 'webgl-unavailable'
      return null
    }
    delete host.dataset.fallback
    const canvas = shared.domElement
    const scene = new Scene()
    const camera = new OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.1, 160)
    camera.position.z = 85
    const sun = new DirectionalLight(0xfffbef, 1.62)
    sun.position.set(-5, 7, 10)
    scene.add(new HemisphereLight(0xfafcff, 0xc4d9ff, 2.15), sun)
    let frame = 0,
      previous = 0,
      visible = true
    const events = new AbortController()
    const signal = events.signal
    const observer = new ResizeObserver(size)
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      invalidate()
    })
    function dispose(reason) {
      if (reason) host.dataset.fallback = reason
      events.abort()
      cancelAnimationFrame(frame)
      observer.disconnect()
      visibility.disconnect()
      canvas.remove()
      host.dataset.render = 'flat'
      disposeScene(scene)
      shared?.renderLists.dispose()
    }
    active = { dispose }
    function invalidate() {
      if (!signal.aborted && !frame && visible && !document.hidden)
        frame = requestAnimationFrame(draw)
    }
    const model = create(scene, invalidate)
    function draw(now) {
      frame = 0
      if (signal.aborted || !visible || document.hidden) return
      const dt = Math.min(64, now - previous || 16)
      previous = now
      try {
        const more = model.frame(reduced.matches ? 1 : 1 - Math.exp(-dt / 95))
        shared.render(scene, camera)
        host.dataset.render = 'three'
        if (more && !reduced.matches) invalidate()
      } catch {
        releaseView('render-error')
      }
    }
    function size() {
      if (signal.aborted) return
      const ratio = Math.min(2, devicePixelRatio || 1)
      const w = Math.max(1, Math.round(host.clientWidth * ratio))
      const h = Math.max(1, Math.round(host.clientHeight * ratio))
      if (canvas.width !== w || canvas.height !== h) shared.setSize(w, h, false)
      invalidate()
    }
    host.prepend(canvas)
    observer.observe(host)
    visibility.observe(host)
    document.addEventListener('visibilitychange', invalidate, { signal })
    reduced.addEventListener('change', invalidate, { signal })
    if (model.pick) bindPicking(canvas, camera, model, signal)
    size()
    return model
  } catch {
    host.dataset.fallback = 'init-error'
    releaseView()
    return null
  }
}

function bindPicking(canvas, camera, model, signal) {
  const ray = new Raycaster()
  const vector = new Vector2()
  function target(e) {
    const r = canvas.getBoundingClientRect()
    vector.set((2 * (e.clientX - r.left)) / r.width - 1, 1 - (2 * (e.clientY - r.top)) / r.height)
    ray.setFromCamera(vector, camera)
    return ray.intersectObjects(
      model.pick.filter((mesh) => mesh.visible),
      false
    )[0]?.object.userData.id
  }
  canvas.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch') return
      const id = target(event)
      canvas.style.cursor = id === undefined ? 'default' : 'pointer'
      model.hover(id)
    },
    { signal }
  )
  canvas.addEventListener('pointerleave', () => model.hover(), { signal })
  canvas.addEventListener(
    'click',
    (event) => {
      const id = target(event)
      if (id !== undefined) model.select(id)
    },
    { signal }
  )
}
