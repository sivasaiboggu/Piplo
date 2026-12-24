// Compare only the sources the user picked. No page text is written to storage
// until the user explicitly chooses "Save to notes".
const research = new Map()
let previewText = ['', '']
function session(t) {
  if (!research.has(t.id) || research.get(t.id).url !== t.url)
    research.set(t.id, {
      url: t.url,
      second: '',
      sources: [],
      body: '',
      prompt: '',
    })
  return research.get(t.id)
}
function commonWords(a, b) {
  const tokenize = (s) =>
    new Set(
      (s.toLocaleLowerCase().match(/[\p{L}]{5,}/gu) || []).filter(
        (x) =>
          ![
            'where',
            'there',
            'these',
            'those',
            'their',
            'about',
            'which',
            'would',
            'could',
            'should',
            'other',
            'every',
            'after',
            'before',
            'through',
            'between',
            'under',
            'first',
          ].includes(x),
      ),
    )
  const right = tokenize(b)
  return [...tokenize(a)].filter((x) => right.has(x)).slice(0, 7)
}
function combineSections(a, b) {
  if (!b) return passages(a)
  const common = commonWords(a, b)
  return (
    (common.length ? 'Shared terms\n' + common.join(' · ') + '\n\n' : '') +
    '[1] Key passages\n' +
    passages(a) +
    '\n\n[2] Key passages\n' +
    passages(b)
  )
}
function researchPanel(t) {
  if (searchTerm(t.url)) {
    return (
      '<p>Ask a question in the results page, or save the numbered source links to this space. Open an article to compare it with other tabs.</p>' +
      act('dismiss', 'search', 'Back to results', 'Back to results', 'row') +
      (host
        ? act(
            'settings',
            'settings',
            'Local model settings',
            'Local model settings',
            'row',
          )
        : '')
    )
  }
  const data = session(t)
  const peers = tabs().filter(
    (other) =>
      other !== t &&
      other.url &&
      live.has(other.id) &&
      !runtime(other).loading &&
      !runtime(other).error,
  )
  if (!peers.some((a) => a.id === data.second)) data.second = ''
  let out = ''
  if (!host) {
    out =
      '<p>Try the passage finder with your own text. The Windows app can read selected tabs directly.</p>' +
      previewText
        .map(
          (v, i) =>
            '<label>Source ' +
            (i + 1) +
            (i ? ' · optional' : '') +
            '<textarea rows="3" class="excerpt" data-source="' +
            i +
            '" maxlength="18000" placeholder="Paste text here">' +
            esc(v) +
            '</textarea></label>',
        )
        .join('')
  } else if (!t.url) {
    return (
      '<p>Open a page, then choose the feather to find key passages. Select another open tab to compare two sources.</p>' +
      act(
        'settings',
        'settings',
        'Local model settings',
        'Local model settings',
        'row',
      )
    )
  } else {
    out =
      '<div class="sourceTitle">' +
      ic('book-open') +
      esc(new URL(t.url).hostname) +
      '</div><label>Compare with<select id="peer"><option value="">This tab only</option>' +
      peers
        .map(
          (p) =>
            '<option value="' +
            p.id +
            '" ' +
            (p.id === data.second ? 'selected' : '') +
            '>' +
            esc(p.title + ' · ' + new URL(p.url).hostname) +
            '</option>',
        )
        .join('') +
      '</select></label><p>Uses your selection or up to 18,000 characters per page. Passage finding runs on this device.</p>'
  }
  out += act(
    'extract',
    'scan-text',
    'Find key passages',
    data.second ? 'Compare passages' : 'Find key passages',
    'dark',
  )
  if (host)
    out += state.model
      ? `<form id="ask"><input required placeholder="Ask about these sources" aria-label="Ask about these sources" maxlength="600" value="${esc(data.prompt)}"><button class="dark" aria-label="Ask">${ic('arrow-up')}</button></form><small>Ask sends text from the listed tabs to ${esc(state.model)} via local Ollama.</small>`
      : act('settings', 'settings', 'Set up Ollama', 'Set up local Q&A', 'row')
  out += '<div class="result" aria-live="polite">' + esc(data.body) + '</div>'
  if (data.body && !data.pending) {
    out += data.sources
      .map((src, i) =>
        act(
          'source',
          'external-link',
          src.url,
          '<span>[' + (i + 1) + '] ' + esc(src.title) + '</span>',
          'row',
          String(i),
        ),
      )
      .join('')
    out += act(
      'clipBrief',
      'notebook-pen',
      'Save to notes',
      'Save to notes',
      'row',
    )
  }
  return out
}
function startBrief(t, ask, question) {
  const d = session(t)
  if (!host) {
    if (!previewText[0].trim()) return notify('Paste text into Source 1 first.')
    d.body = combineSections(previewText[0], previewText[1].trim())
    drawer()
    return
  }
  const peer = tabs().find((x) => x.id === d.second)
  if (runtime(t).loading || runtime(t).error)
    return notify('Wait for a readable page to load.')
  d.sources = [t, ...(peer ? [peer] : [])].map(({ id, title, url }) => ({
    id,
    title,
    url,
  }))
  d.pending = true
  d.ticket = uid()
  d.body = 'Reading…'
  d.prompt = question
  post(ask ? 'ask' : 'brief', {
    id: t.id,
    url: t.url,
    model: state.model,
    prompt: question,
    second: peer?.id,
    secondUrl: peer?.url,
    ticket: d.ticket,
  })
  drawer()
}
function finishBrief(t, m) {
  const d = session(t)
  if (t.url !== m.url || !d.pending || m.ticket !== d.ticket) return
  d.pending = false
  if (d.sources.some((x) => lookup(x.id)?.url !== x.url)) {
    d.sources = []
    d.body = 'A source changed. Choose your tabs again.'
  } else
    d.body = m.type === 'extract' ? combineSections(m.body, m.other) : m.body
  if (panel === 'brief' && active() === t) drawer()
}
function cleanLink(raw) {
  let u
  try {
    u = new URL(raw.trim())
  } catch {
    return ''
  }
  if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password)
    return ''
  // Do not re-encode retained parameters, including repeated parameters.
  const keep = u.search
    .slice(1)
    .split('&')
    .filter((pair) => {
      const key = pair.split('=')[0]
      return !/^(utm_[a-z0-9_]+|fbclid|msclkid|gclid|dclid|igshid|mc_cid|mc_eid|twclid|gbraid|wbraid|ttclid)$/i.test(
        key,
      )
    })
  u.search = keep.join('&')
  return u.href
}
