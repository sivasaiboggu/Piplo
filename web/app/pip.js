// Use a fresh SVG ID space for every bird on the page.
const still = matchMedia('(prefers-reduced-motion: reduce)')
const asset = new URL('assets/pip.svg', document.currentScript.src)
const svgText = fetch(asset)
  .then((x) => x.text())
  .catch(() => null)
let controller,
  serial = 0
async function perch() {
  const code = await svgText
  if (!code || !document.querySelector('.pip:empty')) return
  controller?.abort()
  controller = new AbortController()
  document.querySelectorAll('.pip:empty').forEach((host) => {
    const i = serial++
    host.innerHTML = code.replace(
      /(id="|#)(egg|wing|body|eye|edge|soft|bill|bib)\b/g,
      '$1p' + i + '$2',
    )
    const bird = host.querySelector('svg')
    bird.setAttribute('aria-hidden', 'true')
    if (host.tagName !== 'BUTTON') return
    let frame = 0,
      dx = 0,
      dy = 0
    window.addEventListener(
      'pointermove',
      (e) => {
        if (still.matches || e.pointerType === 'touch') return
        dx = e.clientX
        dy = e.clientY
        if (!frame)
          frame = requestAnimationFrame(() => {
            frame = 0
            const r = host.getBoundingClientRect()
            if (r.bottom < 0 || r.top > innerHeight) return
            const x = Math.tanh((dx - r.x - r.width / 2) / 240),
              y = Math.tanh((dy - r.y - r.height / 2) / 220)
            bird.querySelector('.face').style.transform =
              'translate(' + x * 9 + 'px,' + y * 6 + 'px)'
            bird.style.rotate = x * 7 + 'deg'
          })
      },
      { passive: true, signal: controller.signal },
    )
    let flight
    host.addEventListener('click', () => {
      if (still.matches) return
      flight?.cancel()
      flight = bird.animate(
        [
          { transform: 'translateY(0)' },
          { transform: 'translateY(6%) scale(1.11,.88)', offset: 0.14 },
          { transform: 'translate(10%,-23%) rotate(-13deg)', offset: 0.5 },
          { transform: 'translate(0,-9%) rotate(6deg)', offset: 0.78 },
          { transform: 'none' },
        ],
        { easing: 'cubic-bezier(.32,0,.23,1)', duration: 760 },
      )
    })
  })
}
perch()
document.addEventListener('perch', () => {
  controller?.abort()
  perch()
})
