// Executed only by the Windows host after review in browser chrome. No
// selectors, event handlers, script or URLs come from the model or site.
(request => {
  if (location.href !== request.url || location.protocol !== 'https:' ||
      !['search', 'city', 'subject', 'title', 'company'].includes(request.field) ||
      document.querySelector('input[type=password], [autocomplete*="cc-" i], [autocomplete~="one-time-code" i], [autocomplete*="password" i]')) return false
  const candidates = [...document.querySelectorAll('input,textarea')].filter(el => {
    if (!['text','search','textarea'].includes(el.type) || el.readOnly ||
        el.matches(':disabled, [aria-disabled=true i], [aria-readonly=true i]') ||
        el.closest('[inert], [hidden], [aria-hidden=true i]')) return false
    const hint = el.autocomplete.toLowerCase().split(/\s+/).pop()
    if (hint && !['on', 'off', {city:'address-level2',company:'organization'}[request.field]].includes(hint)) return false
    const identifiers = [el.name, el.id, el.placeholder, ...Array.from(el.labels || [], x => x.innerText)].join(' ')
    if (/pass(word|code)|secret|token|otp|security.?code|credit.?card|cvc|cvv|card.?number|account.?number|pin.?code|email|phone/i.test(identifiers)) return false
    const names = [el.getAttribute('aria-label'), el.labels?.[0]?.innerText, el.name, el.placeholder]
    const label = names.find(x => x?.trim())?.trim().toLowerCase()
    const box = el.getBoundingClientRect()
    const style = getComputedStyle(el)
    return label === request.field && style.visibility === 'visible' && Number(style.opacity) > 0 &&
      box.width >= 20 && box.height >= 10 && document.elementFromPoint(box.x+box.width/2,box.y+box.height/2) === el
  })
  if (candidates.length !== 1) return false
  const el = candidates[0]
  if (el.value !== '' || (el.maxLength >= 0 && request.value.length > el.maxLength)) return false
  el.value = request.value
  return el.isConnected && el.value === request.value
})
