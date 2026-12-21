import { gunzipSync } from 'three/addons/libs/fflate.module.js'

function bytesFromBase64(text) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(text)
  const s = atob(text),
    a = new Uint8Array(s.length)
  for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i)
  return a
}
export function unpack(text) {
  return new TextDecoder('utf-8', { fatal: true }).decode(gunzipSync(bytesFromBase64(text)))
}
