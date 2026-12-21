import { unpack } from './codec.js'
// The page and national directory share this decoder. Only read the app here.
try {
  const script = document.createElement('script')
  script.unpack = unpack
  script.textContent = unpack(document.getElementById('app-gz').textContent)
  document.body.appendChild(script)
  script.remove()
} catch {
  const warning = document.createElement('p')
  warning.role = 'alert'
  warning.textContent = '页面资源不完整，请从交付包重新解压 HTML 后，用新版浏览器打开。'
  document.body.prepend(warning)
}
