const frame = document.querySelector('iframe'),
  pane = document.querySelector('.window'),
  ice = document.querySelector('#ice'),
  btn = document.querySelector('#clear'),
  hint = document.querySelector('#hint'),
  reduced = matchMedia('(prefers-reduced-motion: reduce)')
const ctx = ice.getContext('2d')
const mask = document.createElement('canvas'),
  brushCtx = mask.getContext('2d')
let clear = false,
  previous = null,
  distance = 0,
  queued = false,
  maskFrame
function setClear(value) {
  clear = value
  pane.classList.toggle('clear', clear)
  frame.inert = !clear
  frame.tabIndex = clear ? 0 : -1
  hint.textContent = clear
    ? 'Try a space, a split tab, or a quick note.'
    : 'Move across the glass, or tap to clear it.'
  btn.innerHTML = clear
    ? 'Frost again'
    : 'Reveal browser <svg class="diag"><use href="#diagonal"/></svg>'
  if (!clear) freeze()
}
function freeze() {
  previous = null
  distance = 0
  const w = (ice.width = pane.clientWidth),
    h = (ice.height = pane.clientHeight)
  const noise = ctx.createImageData(w, h)
  for (let i = 0; i < noise.data.length; i += 4) {
    const shade = Math.random() * 35
    noise.data[i] = 249 - shade * 0.3
    noise.data[i + 1] = 248 - shade * 0.48
    noise.data[i + 2] = 246 - shade * 0.62
    noise.data[i + 3] = 70 + shade * 3.6
  }
  ctx.putImageData(noise, 0, 0)
  ice.style.maskImage = 'none'
  mask.width = Math.ceil(w / 6)
  mask.height = Math.ceil(h / 6)
  brushCtx.fillRect(0, 0, mask.width, mask.height)
  brushCtx.scale(mask.width / w, mask.height / h)
  brushCtx.globalCompositeOperation = 'destination-out'
}
function melt(x, y) {
  const r = Math.min(132, ice.width * 0.22)
  const brush = brushCtx.createRadialGradient(x, y, r * 0.3, x, y, r)
  brush.addColorStop(0, '#000')
  brush.addColorStop(0.67, '#000b')
  brush.addColorStop(1, '#0000')
  brushCtx.fillStyle = brush
  brushCtx.fillRect(x - r, y - r, 2 * r, 2 * r)
  if (!maskFrame)
    maskFrame = requestAnimationFrame(() => {
      maskFrame = 0
      ice.style.maskImage = 'url(' + mask.toDataURL() + ')'
    })
}
function touch(e) {
  if (clear || reduced.matches) return
  const b = ice.getBoundingClientRect(),
    x = ((e.clientX - b.left) * ice.width) / b.width,
    y = ((e.clientY - b.top) * ice.height) / b.height
  const d = previous ? Math.hypot(x - previous.x, y - previous.y) : 0
  if (previous && d < 6) return
  if (previous && d < 200) distance += d
  for (let i = 0; previous && i < d; i += 18)
    melt(
      previous.x + ((x - previous.x) * i) / d,
      previous.y + ((y - previous.y) * i) / d,
    )
  melt(x, y)
  previous = { x, y }
  if (distance > Math.min(640, ice.width * 0.84)) setClear(true)
}
ice.addEventListener('pointermove', touch)
ice.addEventListener('pointerleave', () => (previous = null))
ice.addEventListener('click', () => setClear(true))
btn.onclick = () => setClear(!clear)
new ResizeObserver(() => {
  if (!clear) freeze()
}).observe(pane)
setClear(reduced.matches)
const guide = document.querySelector('#tour')
function scroll() {
  if (queued) return
  queued = true
  requestAnimationFrame(() => {
    queued = false
    const top = guide.getBoundingClientRect().top
    const t = Math.min(
      1,
      Math.max(0, (top - innerHeight * 0.15) / (innerHeight * 0.74)),
    )
    pane.style.transform = reduced.matches
      ? 'none'
      : 'perspective(1600px) rotateX(' +
        t * 5 +
        'deg) scale(' +
        (1 - t * 0.047) +
        ')'
  })
}
window.addEventListener('scroll', scroll, { passive: true })
scroll()
document.querySelector('.tour').onclick = () => setClear(true)
document.querySelectorAll('[data-show]').forEach(
  (b) =>
    (b.onclick = () => {
      setClear(true)
      frame.contentWindow.postMessage({ tour: b.dataset.show }, location.origin)
      guide.scrollIntoView({ block: 'start' })
    }),
)
const appear = new IntersectionObserver(
  (entries) => {
    for (const x of entries)
      if (x.isIntersecting) {
        if (!reduced.matches)
          x.target.animate(
            [
              { transform: 'translateY(18px)', opacity: 0 },
              { transform: 'none', opacity: 1 },
            ],
            { duration: 580, easing: 'cubic-bezier(.2,.76,.2,1)' },
          )
        appear.unobserve(x.target)
      }
  },
  { threshold: 0.08 },
)
document
  .querySelectorAll('.guide h2,.features button,.faq,.outro')
  .forEach((el) => appear.observe(el))
