// Return only text. Do not pass third-party markup into the browser interface.
(() => {
  const roots = [...document.querySelectorAll('article, [role="article"], main, [role="main"]')]
  const text = roots.map(el => el.innerText || '').sort((a,b)=>b.length-a.length)[0]
  return (text || document.body?.innerText || '').trim().slice(0, 180000)
})()
