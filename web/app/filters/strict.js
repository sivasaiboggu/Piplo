// Injected into the top document only when the user chooses Strict.
(() => {
  if (!document.head || document.querySelector('style[data-piplo-slots]')) return
  const style = document.createElement('style')
  style.dataset.piploSlots = 'true'
  style.textContent = `
    ins.adsbygoogle, [data-ad-slot], [data-ad-unit], [data-google-query-id],
    [id^="div-gpt-ad-"], [id^="google_ads_iframe_"], [id^="ad_slot_"],
    .advertisement, .ad-placement, .ad-banner, .ad-container, .ad-slot,
    iframe[title="Advertisement" i], [aria-label="Advertisement" i],
    [data-testid="ad-slot"], [data-testid="ad-container"] {
      display: none !important;
    }`
  document.head.appendChild(style)
})()
