// Rule testing stays on device. Only the static files are fetched, never the typed URL.
let loadedRules
function loadRules() {
  if (!loadedRules)
    loadedRules = Promise.all(
      ['light.txt', 'extra.txt'].map(async (name) => {
        const response = await fetch('filters/' + name)
        if (!response.ok) throw new Error('rule data unavailable')
        return await response.text()
      }),
    )
      .then((lists) => {
        const data = new Set(
          lists
            .join('\n')
            .split(/\r?\n/)
            .filter((line) => line && !line.startsWith('#')),
        )
        if (!data.has('doubleclick.net') || data.size < 100000)
          throw new Error('incomplete list')
        return data
      })
      .catch((e) => {
        loadedRules = null
        throw e
      })
  return loadedRules
}
async function testDomain(value) {
  const result = $('#ruleResult')
  const ticket = uid()
  result.dataset.ticket = ticket
  let domain
  try {
    const u = new URL(value.includes('://') ? value : 'https://' + value)
    if (
      !['http:', 'https:'].includes(u.protocol) ||
      u.username ||
      u.password ||
      !u.hostname.includes('.')
    )
      throw new Error()
    domain = u.hostname.toLowerCase().replace(/\.$/, '')
  } catch {
    result.textContent = 'Enter a domain like example.org.'
    return
  }
  result.textContent = 'Checking local rules…'
  try {
    const rules = await loadRules()
    if (result.dataset.ticket !== ticket) return
    const labels = domain.split('.')
    while (labels.length > 1) {
      const match = labels.join('.')
      if (rules.has(match)) {
        result.textContent =
          'Listed under ' +
          match +
          '. Piplo blocks matching resources and frames on unrelated sites.'
        return
      }
      labels.shift()
    }
    result.textContent =
      'No match for ' +
      domain +
      '. A list check cannot determine whether a website is safe.'
  } catch {
    if (result.dataset.ticket !== ticket) return
    result.textContent = 'The list could not be loaded. Try again.'
  }
}
function privacyPanel(t) {
  const f = runtime(t).filter
  const here = t.url ? new URL(t.url).hostname.replace(/\.$/, '') : ''
  const connected = host && here && here === f?.site
  let out =
    '<section class="shieldIntro">' +
    ic(connected && !f.enabled ? 'shield-alert' : 'shield-check') +
    '<div><strong>' +
    esc(connected ? here : 'Ad & tracker blocking') +
    '</strong><small>' +
    (connected
      ? f.enabled
        ? f.strict
          ? 'Strict'
          : 'Standard'
        : 'Paused'
      : 'Windows preview') +
    ' · ' +
    (f?.rules || 103306).toLocaleString('en-US') +
    ' domains</small></div></section>'
  if (connected) {
    out += `<div class="blockTotal"><strong class="count">${f.count}</strong><div>Requests blocked<small>${f.frames || 0} embedded frames included</small></div></div>
  <div class="modeBar" role="group" aria-label="Protection mode">
  <button data-do="standard" aria-pressed="${f.enabled && !f.strict}">Standard</button>
  <button data-do="strict" aria-pressed="${!!(f.enabled && f.strict)}">Strict</button>
  </div>
  <p>${f.enabled ? (f.strict ? 'Also hides common ad slots. Switch to Standard if content disappears.' : 'Blocks listed third-party resources and embedded frames.') : 'Requests are allowed for this site. Choose a mode to resume.'}</p>
  ${act('toggleFilter', f.enabled ? 'pause' : 'play', f.enabled ? 'Pause filtering' : 'Resume filtering', f.enabled ? 'Pause on this site' : 'Resume on this site', 'row')}
  <small>Changes reload the current tab. Other tabs on this host use the new setting for future requests. Settings reset when you close this window.</small>
  ${f.domains.length ? '<details class="requests"><summary>Blocked hosts (' + f.domains.length + (f.domains.length >= 40 ? '+' : '') + ')</summary><ul class="blocked">' + f.domains.map((v) => '<li>' + esc(v) + '</li>').join('') + '</ul></details>' : ''}`
  } else {
    out += host
      ? '<p>Open a website for live counts, stricter ad hiding, or a site exception.</p>'
      : '<p>This web preview checks the same list as the Windows app. Only the installed browser can block requests.</p>'
  }
  if (host)
    out += act(
      'private',
      'moon',
      'Open private window',
      'Open private window',
      'row',
    )
  if(host)out+='<label class="pick secureOnly"><input type="checkbox" id="httpsOnly" '+(state.httpsOnly?'checked':'')+'>Require HTTPS for future page visits</label>'
  if(host && t.url&&!searchTerm(t.url)){
    out+='<section class="labBox"><strong>'+(t.isolated?'Isolated tab':'Privacy firewall')+'</strong><p>Isolated tabs use a fresh private profile, HTTPS, strict tracking prevention and fewer fingerprinting APIs. Cross-host web resources and frames are restricted. Some sites may break. History remains in normal windows.</p>'+
      (t.isolated?'Protection stays active even if list filtering is paused.':act('isolate','shield-check','Open isolated tab','Open isolated tab','dark'))+'</section>'
  }
  return (
    out +
    `<section class="cleaner"><h3>Test a domain</h3><p>Check the bundled list without visiting a site.</p>
 <form id="testDomain"><input id="targetDomain" aria-label="Domain to check" spellcheck="false" maxlength="2048" placeholder="example.org" required><button class="dark">Check</button></form><p id="ruleResult" role="status"></p></section>
 <section class="cleaner"><h3>Clean a link</h3><p>Remove common tracking tags. Check signed links before sharing.</p><label>Original link<input id="dirty" type="url" placeholder="https://…" value="${esc(t.url)}"></label><label>Clean link<textarea readonly id="clean" class="excerpt" rows="3">${esc(cleanLink(t.url))}</textarea></label>${act('copyLink', 'copy', 'Copy clean link', 'Copy clean link', 'dark')}</section>`
  )
}
function showReader(t) {
  const r = runtime(t)
  if (r.article) {
    r.article = null
    draw()
    return
  }
  if (r.loading || r.error) return notify('Open a readable page first.')
  r.readerTicket = uid()
  post('reader', { id: t.id, url: t.url, ticket: r.readerTicket })
}
function readerPage(t) {
  const r = runtime(t),
    words = r.article.trim().split(/\s+/).length
  return `<div class="reading" tabindex="0" aria-label="Reader view">
 <div class="readerTools">
 ${act('fontDown', 'minus', 'Smaller text', '', '', t.id)}
 ${act('fontUp', 'plus', 'Larger text', '', '', t.id)}
 ${act('exitReader', 'x', 'Exit reader', 'Close reader', '', t.id)}</div>
 <div class="story"><small>${esc(new URL(t.url).hostname)} · ${Math.ceil(words / 220)} min read</small><h1>${esc(t.title)}</h1><div class="prose size${state.textSize || 2}">${esc(r.article)}</div>${r.article.length >= 180000 ? '<small>Showing the first 180,000 characters.</small>' : ''}</div></div>`
}
