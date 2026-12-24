// Best-effort reduction of exposed fingerprinting surfaces. No bridge.
(() => {
  const hide = (obj, key) => {
    try { Object.defineProperty(obj, key, {value: undefined, configurable: false}) } catch {}
  }
  for (const key of ['deviceMemory', 'hardwareConcurrency', 'getBattery', 'gpu'])
    hide(Navigator.prototype, key)
  for (const kind of ['WebGLRenderingContext', 'WebGL2RenderingContext'])
    if (window[kind]) hide(window[kind].prototype, 'getExtension')
  for (const kind of ['HTMLCanvasElement', 'OffscreenCanvas'])
    if (window[kind]) for (const key of ['toDataURL', 'toBlob', 'convertToBlob']) hide(window[kind].prototype, key)
})()
