'use strict'
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)]
const host = location.hostname === 'piplo.invalid' && window.chrome?.webview
const isPrivate = !!host && location.search === '?private=1'
const post = (op, data = {}) => {
  if (!host) return
  Desk.track(op,data)
  host.postMessage({ op, ...data })
}
const uid = () => crypto.randomUUID()
const esc = (x) =>
  String(x ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  )
const act = (action, icon, title, text = '', style = '', id = '') =>
  `<button type="button" class="${style}" title="${esc(title)}" aria-label="${esc(title)}" data-do="${action}" data-id="${esc(id)}">${icon ? ic(icon) : ''}${text}</button>`
const blank = () => ({ id: uid(), url: '', title: 'New tab' })
const makeSpace = (name) => {
  let t = blank()
  return { name, tabs: [t], current: t.id, note: '', tasks: [] }
}
const initial = () => ({
  spaces: ['Personal', 'Work', 'Travel'].map(makeSpace),
  space: 0,
  history: [],
  bookmarks: [],
  engine: 'Piplo',
  model: '',
  theme: 'Day',
  timer: 1500,
  end: 0,
  closed: [],
})
let state, recovered=false
function validState(x){
  // The search-result length limit must never discard a legitimate session.
  const address=value=>{
    try{
      const u=new URL(value)
      return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password
    }catch{return false}
  }
  const text=v=>typeof v==='string'
  const validTab=t=>/^[a-f0-9-]{36}$/i.test(t?.id)&&text(t.title)&&(t.url===''||address(t.url))
  const validList=(list,test)=>Array.isArray(list)&&list.every(test)
  const workspace=w=>w===undefined||(
    validList(w?.clips,c=>text(c?.id)&&text(c.tab)&&text(c.body)&&text(c.title)&&(c.url===''||address(c.url)))&&
    validList(w.flows,f=>text(f?.id)&&text(f.name)&&text(f.text))&&
    validList(w.log,e=>text(e?.message)))
  return Array.isArray(x?.spaces)&&Number.isInteger(x.space)&&!!x.spaces[x.space]&&
    ['history','bookmarks'].every(k=>validList(x[k],entry=>address(entry?.url)))&&
    validList(x.closed,validTab)&&x.spaces.every(s=>text(s?.name)&&text(s.note)&&
      validList(s.tabs,validTab)&&s.tabs.some(t=>t.id===s.current)&&Array.isArray(s.tasks)&&workspace(s.work))
}
if(!isPrivate)for(const key of ['piplo-1','piplo-recovery']){
  try{
    const data=JSON.parse(localStorage.getItem(key))
    if(validState(data)){state=data;recovered=key==='piplo-recovery';break}
  }catch{}
}
if(!state)state=initial()
const space = () => state.spaces[state.space],
  tabs = () => space().tabs,
  active = () => tabs().find((t) => t.id === space().current),
  lookup = (id) => state.spaces.flatMap((s) => s.tabs).find((t) => t.id === id)
if (!state.searchVersion) {
  if (state.engine === 'Google') state.engine = 'Piplo'
  state.searchVersion = 1
}
const engines = {
  Piplo: searchBase,
  Brave: 'https://search.brave.com/search?q=',
  Perplexity: 'https://www.perplexity.ai/search?q=',
  Google: 'https://www.google.com/search?q=',
  DuckDuckGo: 'https://duckduckgo.com/?q=',
  Bing: 'https://www.bing.com/search?q=',
}
const panels = {
  ...Desk.names,
  tasks: 'Today',
  notes: 'Notes',
  history: 'History',
  saved: 'Bookmarks',
  settings: 'Settings',
  spaces: 'Spaces',
  brief: 'Research',
  privacy: 'Privacy',
  downloads: 'Downloads',
  timer: 'Focus timer',
  split: 'Open alongside',
  shortcuts: 'Shortcuts',
}
const enginesList = Object.keys(engines)
let panel = '',
  split = '',
  menu = innerWidth >= 900,
  timerNotice,
  lastPanel = '',
  downloadLog = []
const live = new Set(),
  metadata = new Map(),
  runtime = (t) => {
    if (!metadata.has(t.id)) metadata.set(t.id, {})
    return metadata.get(t.id)
  }
function notify(str) {
  clearTimeout(timerNotice)
  $('#toast').textContent = str
  $('#toast').classList.add('show')
  timerNotice = setTimeout(() => $('#toast').classList.remove('show'), 3200)
}
function save() {
  if (isPrivate) return
  try {
    const snapshot=JSON.stringify(state)
    try{localStorage.setItem('piplo-1',snapshot)}
    catch{
      // Prefer retaining current edits over keeping two stale copies at quota.
      localStorage.removeItem('piplo-recovery')
      localStorage.setItem('piplo-1',snapshot)
    }
    // Mirror only the current snapshot. Deletions must not survive in a backup.
    try{localStorage.setItem('piplo-recovery',snapshot)}
    catch{localStorage.removeItem('piplo-recovery')}
  } catch {
    notify('Storage unavailable. Changes will last until you leave.')
  }
}
function toUrl(raw) {
  const v = raw.trim()
  if (!v) return ''
  const direct =
    /^(localhost|\[[0-9a-f:]+\]|[^\s/:]+\.[^\s/:]+)(:\d+)?([/?#]|$)/i.test(v)
  if (!direct && !/^[a-z][\w+.-]*:/i.test(v))
    return (
      (engines[state.engine] || searchBase) +
      encodeURIComponent(v.slice(0, 500))
    )
  try {
    const u = new URL(
      direct
        ? (/^localhost[:/]|^localhost$/.test(v) ? 'http://' : 'https://') + v
        : v,
    )
    if (/^https?:$/.test(u.protocol) && !u.username && !u.password)
      return u.href
  } catch {}
  return ''
}
function openUrl(value, t = active(), pilot = false) {
  let url = toUrl(value)
  if((state.httpsOnly||t.isolated) && url.startsWith('http:')) url='https:'+url.slice(5)
  if (!url) return notify('Enter a search or a valid HTTP or HTTPS address.')
  const r = runtime(t)
  r.find?.abort.abort()
  clearTimeout(r.find?.timeout)
  r.find = null
  const term = searchTerm(url)
  if (term) {
    if (live.delete(t.id)) post('close', { id: t.id })
    research.delete(t.id)
    metadata.set(t.id, {})
    t.url = url
    t.title = term + ' · Piplo'
    record(t)
    panel = ''
    if (innerWidth < 900) menu = false
    draw()
    return findResults(t)
  }
  if (!host) window.open(url, '_blank', 'noopener,noreferrer')
  runtime(t).article = null
  runtime(t).readerTicket = null
  t.url = url
  t.title = new URL(url).hostname
  runtime(t).error = ''
  runtime(t).loading = !!host
  runtime(t).draft = ''
  if (host) {
    live.add(t.id)
    post('navigate', { id: t.id, url, pilot, isolated:!!t.isolated, httpsOnly:!!state.httpsOnly })
  } else record(t)
  draw()
}
function record(t) {
  if (isPrivate) return
  state.history = [
    { url: t.url, title: t.title, time: Date.now() },
    ...state.history.filter((x) => x.url !== t.url),
  ].slice(0, 250)
}
function choose(id) {
  if (!tabs().some((t) => t.id === id)) return
  if (id !== split && id !== space().current) split = ''
  if (id === split) split = space().current
  space().current = id
  if (innerWidth < 900) menu = false
  if (panel === 'split' || panel === 'brief' || innerWidth < 700) panel = ''
  draw()
}
function addTab(url = '', along = false, restore = null, pilot = false) {
  const prev = active(),
    t = restore || blank()
  tabs().push(t)
  if (along) split = prev.id
  else split = ''
  space().current = t.id
  if (innerWidth < 900) menu = false
  if (!along || panel === 'split') panel = ''
  if (url) openUrl(url, t, pilot)
  else {
    draw()
    focusAddress()
  }
}
function closeTab(id) {
  const t = tabs().find((t) => t.id === id)
  if (!t) return
  if (t.url) state.closed = [t, ...state.closed].slice(0, 15)
  const i = tabs().indexOf(t)
  tabs().splice(i, 1)
  if (!tabs().length) tabs().push(blank())
  if (!active()) {
    space().current = split || tabs()[Math.max(0, i - 1)].id
    split = ''
  }
  if (split === id) split = ''
  live.delete(id)
  runtime(t).find?.abort.abort()
  clearTimeout(runtime(t).find?.timeout)
  metadata.delete(id)
  research.delete(id)
  post('close', { id })
  draw()
}
function focusAddress() {
  post('focus')
  $('#addr').focus()
  $('#addr').select()
}
function changePanel(name) {
  panel = panel === name ? '' : name
  if (innerWidth < 900) menu = false
  draw()
  if (panel === 'notes') $('#note').focus()
  if (panel === 'tasks') $('#task')?.focus()
}
function sidebar() {
  const s = space()
  $('#side').innerHTML =
    `<div class="brand"><img alt="" src="assets/pip.svg">${isPrivate ? 'private' : 'piplo'}${act('menu', 'panel-left', 'Hide sidebar')}</div>
 ${act('spaces', ['house', 'briefcase', 'compass'][state.space] || 'folder', 'Switch space', esc(s.name) + ic('chevron-down'), 'row space')}
 ${act('new', 'plus', 'New tab', 'New tab<kbd>Ctrl T</kbd>', 'row new')}
 <div class="tabs">${[...tabs()]
   .sort((a, b) => !!b.pin - !!a.pin)
   .map(
     (
       t,
     ) => `<div class="tab ${t === active() ? 'on' : t.id === split ? 'pair' : ''}">
 ${act('tab', t.isolated ? 'shield-check' : t.pin ? 'pin' : t.url ? 'globe' : 'house', t.title, '<span>' + esc(t.title) + '</span>', 'row', t.id)}
 ${act('close', 'x', 'Close ' + t.title, '', 'cross', t.id)}</div>`,
   )
   .join('')}</div>
 <div class="tools">${act('pilot','compass','Open Pilot','Pilot','row launchPilot')}${act('memory','book-open','Memory','Memory','row')}${act('saved', 'bookmark', 'Bookmarks', 'Bookmarks', 'row')}${act('history', 'history', 'History', 'History', 'row')}${act('downloads', 'download', 'Downloads', 'Downloads', 'row')}</div>
 <div class="bottom">${act('settings', 'settings', 'Settings')}${act('shortcuts', 'layout-grid', 'Keyboard shortcuts')}${act('theme', state.theme === 'Day' ? 'moon' : 'sun', 'Switch theme')}</div>`
}
function bar() {
  const t = active(),
    r = runtime(t),
    bm = state.bookmarks.some((x) => x.url === t.url)
  $('#bar').classList.toggle('loading', !!r.loading)
  $('#bar').innerHTML =
    `${menu ? '' : act('menu', 'panel-left', 'Show sidebar')}
 ${act('back', 'arrow-left', 'Back', '', 'nav')}${act('next', 'arrow-right', 'Forward', '', 'nav forward')}${act(r.loading ? 'stop' : 'reload', r.loading ? 'x' : 'rotate-cw', r.loading ? 'Stop loading' : 'Reload', '', 'nav')}
 <form id="address">${ic(t.url && !searchTerm(t.url) ? (t.url.startsWith('https:') ? 'lock-keyhole' : 'shield-alert') : 'search')}
 <input id="addr" aria-label="Address or search" placeholder="Search or enter address" autocomplete="off" spellcheck="false" value="${esc(searchTerm(t.url) || t.url)}">
 </form>${t.url ? act('mark', bm ? 'star' : 'bookmark', bm ? 'Remove bookmark' : 'Save bookmark', '', bm ? 'lit' : '') : ''}
 ${host && t.url && !searchTerm(t.url) ? act('reader', 'book-open', r.article ? 'Show original' : 'Reader view', '', r.article ? 'lit' : '') : ''}
 ${act('privacy', r.filter?.enabled === false ? 'shield-alert' : 'shield-check', 'Privacy', r.filter?.count ? '<span class="badge">' + r.filter.count + '</span>' : '', panel === 'privacy' || r.filter?.count ? 'lit' : '')}
 ${act('split', 'columns-2', split ? 'Exit split view' : 'Split view', '', split ? 'lit' : '')}
 ${act('notes', 'notebook-pen', 'Notes', '', panel === 'notes' ? 'lit' : '')}
 ${act('brief', 'feather', 'Research', '', panel === 'brief' ? 'lit' : '')}
 ${act('pilot','compass','Pilot workspace','',Desk.available()?'lit':'')}`
  $('[data-do=back]').disabled = !r.back
  $('[data-do=next]').disabled = !r.next
  $('[data-do=reload]')?.toggleAttribute('disabled', !t.url)
  $('#addr').onfocus = (e) => e.target.select()
  $('#addr').onblur = (e) => {
    e.target.value = searchTerm(t.url) || t.url
    if (r.needsRefresh) {
      r.needsRefresh = false
      requestAnimationFrame(bar)
    }
  }
}
function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}
function home(t) {
  let pinned = state.bookmarks.slice(0, 4)
  const n = space().tasks.filter((x) => !x.done).length
  return `<div class="home"><div class="start">
 <div class="hello"><button class="pip" aria-label="Make Piplo fly"></button>${isPrivate ? 'Private window' : greeting()}</div>
 <form class="search" data-tab="${t.id}"><input aria-label="Search the web" placeholder="Search the web or type a URL" autocomplete="off" value="${esc(runtime(t).draft)}" required>
 <div>${act('engine', 'globe', 'Change search engine', esc(state.engine) + ic('chevron-down'), 'engine')}
 <button aria-label="Search" class="go">${ic('arrow-up')}</button></div></form>
 ${isPrivate ? '<div class="privateInfo">Tabs, notes and site data stay in this session. Downloaded files remain on your device.</div>' : ''}
 <div class="quick">${act('brief', 'feather', 'Open research', 'Research')}${act('tasks', 'circle-check', 'Today', n ? n + ' to do' : 'Today')}${act('notes', 'notebook-pen', 'Open notes', 'Notes')}${act('timer', 'timer', 'Focus timer', '<span class="time"></span>')}</div>
 ${pinned.length ? '<div class="quick marks">' + pinned.map((x) => act('visit', 'bookmark', x.title, esc(new URL(x.url).hostname.replace('www.', '')), '', x.url)).join('') + '</div>' : ''}
 </div></div>`
}
function page(t) {
  const r = runtime(t)
  if (!t.url) return home(t)
  if (searchTerm(t.url))
    return '<div class="results">' + resultHTML(t) + '</div>'
  if (r.article) return readerPage(t)
  if (r.error)
    return `<div class="message"><h2>Unable to load this page</h2><p>${esc(r.error)}</p>${act('retry', 'rotate-cw', 'Try again', 'Try again', 'dark', t.id)}</div>`
  if (!host)
    return `<div class="message"><h2>${esc(t.title)}</h2><p>In this preview, sites open in a separate tab. The Windows app keeps them here.</p><a target="_blank" rel="noopener noreferrer" href="${esc(t.url)}">Open site</a></div>`
  if (!live.has(t.id)) {
    runtime(t).loading = true
    live.add(t.id)
    post('navigate', { id: t.id, url: t.url, isolated:!!t.isolated, httpsOnly:!!state.httpsOnly })
  }
  return '<div class="surface"></div>'
}
function layout() {
  const seen = new Set()
  if (
    !$('#confirm').open &&
    !(menu && innerWidth < 900) &&
    !(panel && innerWidth < 700)
  )
    for (const v of all('.surface')) {
      const id = v.closest('article').dataset.id
      const { x, y, width: w, height: h } = v.getBoundingClientRect()
      if (w > 0 && h > 0) {
        post('bounds', { id, on: true, x, y, w, h, scale: devicePixelRatio })
        seen.add(id)
      }
    }
  for (const id of live) if (!seen.has(id)) post('bounds', { id, on: false })
}
const ro = new ResizeObserver(layout)
function draw() {
  Desk.indicator()
  save()
  const hadFocus = document.activeElement?.closest('[data-do]:focus-visible')
  const prevScroll = $('.tabs')?.scrollTop || 0
  const wasSplit = $('#app').classList.contains('split')
  $('#app').className = [
    menu ? 'menu' : '',
    panel ? 'opened' : '',
    split ? 'split' : '',
    state.theme === 'Night' ? 'night' : '',
  ].join(' ')
  sidebar()
  bar()
  ro.disconnect()
  const shown = split
    ? tabs().filter((t) => t === active() || t.id === split)
    : [active()]
  $('#panes').innerHTML = shown
    .map(
      (t) =>
        `<article data-id="${t.id}" class="${t === active() ? 'current' : ''}">${split ? act('tab', t.url ? 'globe' : 'house', t.url || t.title, esc(t.url || t.title), 'caption', t.id) : ''}${page(t)}</article>`,
    )
    .join('')
  if (
    !!split !== wasSplit &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    for (const home of all('.home'))
      home.animate(
        [
          { clipPath: 'inset(0 18% 0 0 round 12px)' },
          { clipPath: 'inset(0 0 0 0 round 12px)' },
        ],
        { duration: 330, easing: 'cubic-bezier(.2,.72,.22,1)' },
      )
  }
  document.dispatchEvent(new Event('perch'))
  for (const v of all('.surface')) ro.observe(v)
  drawer()
  tick()
  layout()
  $('.tabs').scrollTop = prevScroll
  // Only scroll the tab list. Scrolling an iframe element also moves its host page.
  const list = $('.tabs')
  const selected = $('.tab.on')
  if (selected && list.clientHeight) {
    const tabRect = selected.getBoundingClientRect()
    const listRect = list.getBoundingClientRect()
    if (tabRect.top < listRect.top) list.scrollTop += tabRect.top - listRect.top
    else if (tabRect.bottom > listRect.bottom)
      list.scrollTop += tabRect.bottom - listRect.bottom
  }
  if (hadFocus)
    all('[data-do]')
      .find(
        (x) =>
          x.dataset.do === hadFocus.dataset.do &&
          x.dataset.id === hadFocus.dataset.id,
      )
      ?.focus({ preventScroll: true })
}
function itemList(arr, history = false) {
  if (!arr.length)
    return (
      '<p>Nothing here yet. ' +
      (history
        ? 'Pages you visit appear here.'
        : 'Use Ctrl D on a page to save it.') +
      '</p>'
    )
  return arr
    .map(
      (x, i) =>
        `<div class="entry">${act('visit', 'globe', x.url, '<span>' + esc(x.title) + '<small>' + esc(new URL(x.url).hostname) + (history ? ' · ' + new Date(x.time).toLocaleDateString() : '') + '</small></span>', 'row', x.url)}${act('forget', 'x', 'Remove', '', '', i)}</div>`,
    )
    .join('')
}
const opt = (list, v) =>
  list
    .map((x) => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`)
    .join('')
function body() {
  if(Desk.available())return Desk.render()
  const t = active(),
    s = space()
  switch (panel) {
    case 'tasks':
      return (
        `<p>${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} · ${esc(s.name)}</p><form id="todo"><input id="task" required maxlength="200" placeholder="Add a task" aria-label="Add a task"><button class="dark" aria-label="Save task">${ic('plus')}</button></form>` +
        s.tasks
          .map(
            (x, i) =>
              '<div class="entry">' +
              act(
                'done',
                x.done ? 'circle-check' : 'circle',
                x.text,
                esc(x.text),
                'row wrap ' + (x.done ? 'done' : ''),
                i,
              ) +
              act('deleteTask', 'trash-2', 'Delete task', '', '', i) +
              '</div>',
          )
          .join('') +
        (s.tasks.length
          ? ''
          : '<p>Plan something for today. Tasks stay in this space until you remove them.</p>')
      )
    case 'timer':
      return (
        '<p>Set aside 25 minutes to focus.</p><strong class="time"></strong>' +
        act(
          'startTimer',
          state.end ? 'pause' : 'play',
          state.end ? 'Pause' : 'Start',
          state.end ? 'Pause' : 'Start',
          'dark',
        ) +
        act('reset', 'rotate-cw', 'Reset', 'Reset')
      )
    case 'notes':
      return `<p>${isPrivate ? 'Temporary notes' : 'Saved on this device'} · ${esc(s.name)}</p><textarea id="note" maxlength="50000" aria-label="Notes" placeholder="Write something down…">${esc(s.note)}</textarea>${t.url ? act('append', 'link-2', 'Add current link', 'Add current link', 'row') : ''}${act('export', 'download', 'Export text', 'Save as text', 'row')}`
    case 'spaces':
      return (
        state.spaces
          .map(
            (x, i) =>
              '<div class="entry">' +
              act(
                'space',
                state.space === i ? 'check' : 'folder',
                x.name,
                esc(x.name),
                'row',
                i,
              ) +
              (state.spaces.length > 1
                ? act('deleteSpace', 'trash-2', 'Remove space', '', '', i)
                : '') +
              '</div>',
          )
          .join('') +
        '<form id="create"><input placeholder="Name a new space" aria-label="Space name" maxlength="24" required><button class="dark" aria-label="Add space">' +
        ic('plus') +
        '</button></form><p>Each space keeps its tabs, tasks, and notes. Bookmarks, history, and sign-ins are shared.</p>'
      )
    case 'split':
      return (
        act('along', 'plus', 'New tab alongside', 'New tab alongside', 'row') +
        tabs()
          .filter((x) => x !== t)
          .map((x) =>
            act('along', 'columns-2', x.title, esc(x.title), 'row', x.id),
          )
          .join('')
      )
    case 'saved':
      return itemList(state.bookmarks)
    case 'history':
      return (
        act('undo', 'undo-2', 'Restore tab', 'Restore last tab', 'row') +
        (state.history.length
          ? act(
              'clearHistory',
              'trash-2',
              'Clear history',
              'Clear history',
              'row',
            )
          : '') +
        itemList(state.history, true)
      )
    case 'downloads':
      return (
        (host && t.url
          ? act(
              'manager',
              'download',
              'Manage downloads',
              'Manage downloads',
              'row',
            )
          : '') +
        '<p>' +
        (downloadLog.map(esc).join('<br>') ||
          'Download updates appear here for this session.') +
        '</p>'
      )
    case 'privacy':
      return privacyPanel(t)
    case 'brief':
      return researchPanel(t)
    case 'settings':
      return `${host ? act('private', 'moon', 'Open private window', 'Open private window', 'row') : ''}<label>Search with<select id="engine">${opt(enginesList, state.engine)}</select></label><p>Piplo shows results here from Mwmbl and Wikipedia. Code and Books use GitHub and Open Library. Other engines open their own results pages.</p><label>Appearance<select id="theme">${opt(['Day', 'Night'], state.theme)}</select></label>
 ${act('pin', t.pin ? 'pin-off' : 'pin', 'Pin or unpin', t.pin ? 'Unpin tab' : 'Pin tab', 'row')}
 ${host && t.url ? act('mute', runtime(t).muted ? 'volume-2' : 'volume-x', 'Toggle audio', runtime(t).muted ? 'Unmute tab' : 'Mute tab', 'row') : ''}
 ${host ? `<label>Ollama model<input id="model" value="${esc(state.model)}" placeholder="Your installed model" maxlength="96"></label><p>Optional. Use an installed local model on 127.0.0.1:11434. Leave blank to disable Q&A. Only use models you trust with page text.</p>${act('clearData', 'trash-2', 'Clear website data', 'Clear website data', 'row')}` : ''}
 ${act('shortcuts', 'layout-grid', 'Keyboard shortcuts', 'Keyboard shortcuts', 'row')}
 ${host?act('updates','rotate-cw','Check for updates','Check for updates','row'):''}
 <p>Piplo 0.5 · ${host ? 'Windows preview' : 'Web preview'}<br>${isPrivate ? 'Window data is temporary.' : 'Tabs and notes are stored on this device.'}</p>`
    case 'shortcuts':
      return (
        (host
          ? ''
          : '<p>These shortcuts are for the Windows app. Your current browser may reserve them in this preview.</p>') +
        Object.entries({
          'New tab': 'T',
          'Close tab': 'W',
          'Reopen tab': 'Shift T',
          'Address bar': 'L',
          'Save page': 'D',
          History: 'H',
          Notes: 'K',
          Downloads: 'J',
          Sidebar: 'B',
          'Next tab': 'Tab',
          Reload: 'R',
        })
          .map(
            ([n, key]) =>
              '<div class="row">' + n + '<kbd>Ctrl ' + key + '</kbd></div>',
          )
          .join('')
      )
  }
}
function drawer() {
  const el = $('#drawer')
  el.classList.toggle('work', Desk.available())
  if (!panel) {
    el.innerHTML = ''
    lastPanel = ''
    return
  }
  el.innerHTML =
    '<header><h2>' +
    panels[panel] +
    '</h2>' +
    act('dismiss', 'x', 'Close panel') +
    '</header><div class="content">' +
    body() +
    '</div>'
  if (
    lastPanel !== panel &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    el.querySelector('.content').animate(
      [
        { transform: 'translateX(12px)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 220, easing: 'ease-out' },
    )
  lastPanel = panel
}
function confirmAction(title, desc, done) {
  const d = $('#confirm')
  if (d.open || d.onclose) return notify('Finish the current review first.')
  d.querySelector('h2').textContent = title
  d.querySelector('p').textContent = desc
  d.returnValue = ''
  d.showModal()
  layout()
  d.onclose = () => {
    d.onclose = null
    d.querySelector('p').textContent = ''
    layout()
    if (d.returnValue === 'yes') done()
  }
}
function tick() {
  if (state.end) {
    state.timer = Math.max(0, Math.ceil((state.end - Date.now()) / 1000))
    if (!state.timer) {
      state.end = 0
      state.timer = 1500
      notify('Focus session complete')
      save()
      if (panel === 'timer') drawer()
    }
  }
  all('.time').forEach(
    (x) =>
      (x.textContent =
        Math.floor(state.timer / 60) +
        ':' +
        String(state.timer % 60).padStart(2, '0')),
  )
}
function run(action, id = '') {
  if (action==='activity'){
    panel=Desk.recording()?'flows':'pilot'
    draw()
    return
  }
  if(action==='updates')return Desk.update()
  if(action==='isolate'&&host){
    const url=active().url
    if(!url||searchTerm(url))return notify('Open a website first.')
    return confirmAction('Open in an isolated tab?', 'This opens the address over HTTPS in a new temporary website profile. Some embedded services may stop working. The URL is still saved in normal tab history.',()=>addTab(url,false,{...blank(),isolated:true}))
  }
  if(['space','deleteSpace'].includes(action))Desk.reset()
  else if(['new','close','tab','back','next','reload','undo','visit','along','dismiss','clearData','stop'].includes(action))Desk.guard()
  const t = active(),
    s = space(),
    r = runtime(t)
  switch (action) {
    case 'menu':
      menu = !menu
      if (menu && innerWidth < 900) panel = ''
      break
    case 'dismiss':
      panel = ''
      break
    case 'tab':
      return choose(id)
    case 'close':
      return closeTab(id)
    case 'new':
      return addTab()
    case 'undo':
      if (!state.closed.length) return notify('No closed tabs')
      return addTab('', false, state.closed.shift())
    case 'visit':
      panel = ''
      return addTab(id)
    case 'retry':
      return openUrl(lookup(id).url, lookup(id))
    case 'reload':
      if (!t.url) return
      if (searchTerm(t.url)) return findResults(t, r.find?.type)
      if (r.error || !host) return openUrl(t.url)
      post('reload', { id: t.id })
      return
    case 'stop':
      r.loading = false
      post('stop', { id: t.id })
      break
    case 'back':
    case 'next':
    case 'mute':
      post(action, { id: t.id })
      if (action === 'mute') panel = ''
      else r.error = ''
      break
    case 'manager':
      post('downloads', { id: t.id })
      return
    case 'pin':
      t.pin = !t.pin
      break
    case 'mark':
      if (!t.url) return notify('Open a page first')
      if (state.bookmarks.some((x) => x.url === t.url)) {
        state.bookmarks = state.bookmarks.filter((x) => x.url !== t.url)
        notify('Bookmark removed')
      } else {
        state.bookmarks.unshift({ title: t.title, url: t.url })
        notify('Bookmark saved')
      }
      break
    case 'forget':
      state[panel === 'history' ? 'history' : 'bookmarks'].splice(Number(id), 1)
      break
    case 'clearHistory':
      return confirmAction(
        'Clear Piplo history?',
        'This also clears recently closed tabs. Open tabs and website data are kept.',
        () => {
          state.history = []
          state.closed = []
          draw()
        },
      )
    case 'clearData':
      return confirmAction(
        'Clear website data?',
        'This clears runtime history, cookies, cache and site storage across all spaces. You may be signed out. Piplo tabs, bookmarks, notes and tasks remain.',
        () => {
          post('clear')
          state.history = []
          state.closed = []
          draw()
        },
      )
    case 'space':
      state.space = Number(id)
      panel = split = ''
      break
    case 'deleteSpace':
      return confirmAction(
        'Remove ' + state.spaces[id].name + '?',
        'Its tabs, tasks, notes, saved sources, flows and action log will be deleted.',
        () => {
          state.spaces[id].tabs.forEach((x) => {
            live.delete(x.id)
            metadata.delete(x.id)
            post('close', { id: x.id })
          })
          state.spaces.splice(Number(id), 1)
          state.space = 0
          split = ''
          draw()
        },
      )
    case 'done':
      s.tasks[id].done = !s.tasks[id].done
      break
    case 'deleteTask':
      s.tasks.splice(Number(id), 1)
      break
    case 'append':
      s.note = (s.note + '\n' + t.title + '\n' + t.url + '\n').trimStart()
      break
    case 'export': {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([s.note], { type: 'text/plain' }))
      a.download = 'Piplo notes.txt'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
      return
    }
    case 'startTimer':
      clearInterval(tickInterval)
      tickInterval = setInterval(tick, 1000)
      state.end = state.end ? 0 : Date.now() + state.timer * 1000
      break
    case 'reset':
      state.timer = 1500
      state.end = 0
      break
    case 'split':
      if (split) split = ''
      else return changePanel('split')
      break
    case 'along':
      if (!id) return addTab('', true)
      split = id
      panel = ''
      break
    case 'engine':
      changePanel('settings')
      $('#engine').focus()
      return
    case 'theme':
      state.theme = state.theme === 'Day' ? 'Night' : 'Day'
      break
    case 'extract':
    case 'ask':
      return startBrief(t, action === 'ask', id)
    case 'private':
      post('private')
      return
    case 'reader':
      return showReader(t)
    case 'exitReader': {
      const tab = lookup(id)
      if (tab && runtime(tab).article) showReader(tab)
      return
    }
    case 'fontDown':
    case 'fontUp': {
      const size = Math.max(
        1,
        Math.min(4, (state.textSize || 2) + (action === 'fontUp' ? 1 : -1)),
      )
      state.textSize = size
      for (const item of all('.prose')) item.className = 'prose size' + size
      save()
      return
    }
    case 'strict':
    case 'standard':
    case 'toggleFilter':
      if (r.filter) {
        const on = action === 'toggleFilter' ? !r.filter.enabled : true
        const strict =
          action === 'toggleFilter' ? !!r.filter.strict : action === 'strict'
        if (r.filter.enabled === on && !!r.filter.strict === strict) return
        post('filter', { id: t.id, url: r.filter.site, on, strict })
      }
      return
    case 'source': {
      const src = session(t).sources[Number(id)]
      if (!src) return
      if (tabs().some((x) => x.id === src.id && x.url === src.url))
        return choose(src.id)
      return addTab(src.url)
    }
    case 'clipBrief': {
      const d = session(t),
        text =
          d.body +
          '\n' +
          d.sources.map((src, i) => '[' + (i + 1) + '] ' + src.url).join('\n')
      if (s.note.length + text.length > 49996)
        return notify('Export or shorten your notes first.')
      s.note = (s.note + '\n\n' + text).trim()
      notify('Saved to ' + s.name)
      return changePanel('notes')
    }
    case 'copyLink': {
      const field = $('#clean')
      if (!field.value) return notify('Paste an HTTP or HTTPS link first.')
      field.focus()
      field.select()
      const fallback = () => {
        if (document.execCommand('copy')) notify('Clean link copied')
        else notify('Link selected. Use Copy to finish.')
      }
      if (navigator.clipboard)
        navigator.clipboard
          .writeText(field.value)
          .then(() => notify('Clean link copied'), fallback)
      else fallback()
      return
    }
    default:
      if (panels[action]) return changePanel(action)
      return
  }
  draw()
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]')
  if (b) {
    e.preventDefault()
    run(b.dataset.do, b.dataset.id)
    return
  }
  if (menu && innerWidth < 900 && e.target.closest('main')) {
    menu = false
    $('#app').classList.remove('menu')
    bar()
    layout()
  }
})
document.addEventListener('submit', (e) => {
  const f = e.target
  if (f.method === 'dialog') {
    e.preventDefault()
    f.closest('dialog').close(e.submitter?.value || 'cancel')
    return
  }
  e.preventDefault()
  const v = f.querySelector('input').value.trim()
  if (!v) return notify('Enter a value first')
  if (f.matches('.askResults'))
    return askResults(lookup(f.closest('article').dataset.id), v)
  if (f.matches('.refine'))
    return openUrl(searchBase + encodeURIComponent(v), lookup(f.dataset.tab))
  if (f.id === 'testDomain') return testDomain(v)
  if (f.id === 'todo') {
    space().tasks.unshift({ text: v, done: false })
    draw()
    $('#task').focus()
  } else if (f.id === 'create') {
    if (state.spaces.some((x) => x.name.toLowerCase() === v.toLowerCase()))
      return notify('This space already exists')
    state.spaces.push(makeSpace(v))
    run('space', state.spaces.length - 1)
  } else if (f.id === 'ask') run('ask', v)
  else {
    const t = lookup(f.dataset.tab) || active()
    if (t.id === split) {
      split = active().id
      space().current = t.id
    }
    Desk.guard()
    Desk.record(toUrl(v))
    openUrl(v, t)
  }
})
document.addEventListener('input', (e) => {
  const f = e.target
  if (f.closest('.search')) {
    const t = lookup(f.form.dataset.tab)
    if (t) runtime(t).draft = f.value
  }
  if (f.id === 'dirty') $('#clean').value = cleanLink(f.value)
  if (f.dataset.source !== undefined)
    previewText[Number(f.dataset.source)] = f.value
  if (f.form?.id === 'ask') session(active()).prompt = f.value
  if (f.id === 'note') {
    space().note = f.value
    save()
  }
  if (f.id === 'model') {
    state.model = f.value.trim()
    save()
  }
})
document.addEventListener('change', (e) => {
  const f = e.target
  if (f.id === 'httpsOnly') {
    state.httpsOnly=f.checked
    post('httpsOnly',{on:f.checked})
    save()
  }
  if (f.id === 'peer') {
    const d = session(active())
    d.second = f.value
    d.body = ''
    d.sources = []
    d.pending = false
    drawer()
  }
  if (['engine', 'theme'].includes(f.id)) {
    state[f.id] = f.value
    draw()
  }
})
function keypress(k, shift) {
  switch (k) {
    case 'l':
      focusAddress()
      break
    case 'w':
      Desk.guard()
      closeTab(active().id)
      break
    case 'tab':
      Desk.guard()
      choose(
        tabs()[
          (tabs().indexOf(active()) + (shift ? -1 : 1) + tabs().length) %
            tabs().length
        ].id,
      )
      break
    default: {
      const action = {
        t: shift ? 'undo' : 'new',
        d: 'mark',
        h: 'history',
        b: 'menu',
        k: 'notes',
        j: 'downloads',
        r: 'reload',
      }[k]
      if (!action) return false
      run(action)
    }
  }
  return true
}
document.addEventListener('keydown', (e) => {
  if ($('#confirm').open) return
  if (e.key === 'Escape') {
    if (panel) run('dismiss')
    else if (innerWidth < 900 && menu) run('menu')
    else $('#addr').blur()
  }
  if ((e.ctrlKey || e.metaKey) && keypress(e.key.toLowerCase(), e.shiftKey))
    e.preventDefault()
})
function passages(text) {
  const list =
    text.replace(/\s+/g, ' ').match(/[^.!?。]+[.!?。]+|[^.!?。]+$/g) || []
  const counts = new Map()
  const rows = list.map((s, i) => {
    const words = new Set(s.toLowerCase().match(/[\p{L}]{5,}/gu) || [])
    words.forEach((w) => counts.set(w, (counts.get(w) || 0) + 1))
    return { s, i, words }
  })
  for (const x of rows)
    x.score =
      [...x.words].reduce((a, w) => a + Math.log(counts.get(w)), 0) /
      Math.sqrt(1 + x.words.size)
  return (
    rows
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .sort((a, b) => a.i - b.i)
      .map((x) => '• ' + x.s.trim().slice(0, 650))
      .join('\n\n') || 'No passages found.'
  )
}
function receive(e) {
  const m = e.data,
    t = lookup(m.id)
  if (Desk.receive(m))return
  if (m.message) {
    if (m.type === 'download')
      downloadLog = [m.message, ...downloadLog.slice(0, 49)]
    notify(m.message)
    if (panel === 'downloads') drawer()
    return
  }
  if (!t) return
  const r = runtime(t)
  if(Number.isInteger(m.revision))r.revision=m.revision
  if (m.type === 'searchAnswer') {
    if (r.find?.ticket && r.find.ticket === m.ticket && m.url === t.url)
      askDone(t, r.find, m.body, m.error)
    return
  }
  if (searchTerm(t.url) && !['key', 'focus', 'new'].includes(m.type)) return
  switch (m.type) {
    case 'key':
      return keypress(m.key, m.shift)
    case 'focus':
      if (split === t.id) {
        split = active().id
        space().current = t.id
        bar()
        sidebar()
        save()
        all('article').forEach((el) =>
          el.classList.toggle('current', el.dataset.id === t.id),
        )
        if (panel === 'brief' || panel === 'privacy') drawer()
      }
      return
    case 'new':
      if (t === active() || t.id === split) addTab(m.url)
      return
    case 'blocked':
      r.loading = false
      notify((t.isolated||state.httpsOnly)?'HTTPS is required for this tab.':'Only HTTP and HTTPS pages can open here.')
      break
    case 'failed':
      r.error = m.reason
      r.loading = false
      if (t === active() || t.id === split) draw()
      return
    case 'answer':
    case 'extract':
      return finishBrief(t, m)
    case 'article':
      if (t.url !== m.url || r.readerTicket !== m.ticket) return
      r.readerTicket = null
      if (!m.body?.trim()) {
        notify('No readable text found.')
        return
      }
      r.article = m.body
      if (t === active() || t.id === split) draw()
      return
    case 'privacy':
      r.filter = m
      if (t === active()) {
        const button = $('[data-do=privacy]')
        if (button) {
          button.innerHTML =
            ic(m.enabled ? 'shield-check' : 'shield-alert') +
            (m.count ? '<span class="badge">' + m.count + '</span>' : '')
          button.classList.toggle('lit', panel === 'privacy' || !!m.count)
        }
        if (panel === 'privacy') {
          if (!$('#drawer .count')) drawer()
          else {
            const old = $('#drawer .content')
            const scroll = old.scrollTop
            const expanded = old.querySelector('details')?.open
            const next = document.createElement('div')
            next.innerHTML = privacyPanel(t)
            while (
              old.firstChild &&
              !old.firstChild.classList?.contains('cleaner')
            )
              old.firstChild.remove()
            const cleaner = old.firstChild
            while (
              next.firstChild &&
              !next.firstChild.classList?.contains('cleaner')
            )
              old.insertBefore(next.firstChild, cleaner)
            if (expanded && old.querySelector('details'))
              old.querySelector('details').open = true
            old.scrollTop = scroll
          }
        }
      }
      return
    case 'loading':
      r.readerTicket = null
      if (r.article) {
        r.article = null
        draw()
      }
      r.loading = true
      r.error = ''
      break
    case 'loaded':
      r.loading = false
      break
  }
  if (r.article && m.url && m.url !== t.url) {
    r.article = null
    draw()
  }
  if (/^https?:\/\//i.test(m.url) && toUrl(m.url)) t.url = m.url
  if (m.title) t.title = m.title.slice(0, 150)
  if (
    ['brief', 'privacy'].includes(panel) &&
    t === active() &&
    m.type === 'loaded'
  )
    drawer()
  if ('back' in m)
    Object.assign(r, { back: m.back, next: m.next, muted: m.muted })
  if (m.type === 'loaded') record(t)
  save()
  if (t === active()) {
    if (document.activeElement !== $('#addr')) bar()
    else r.needsRefresh = true
  }
  if (tabs().includes(t)) sidebar()
  const cap = $('article[data-id="' + t.id + '"] .caption')
  if (cap) {
    cap.title = t.url
    cap.lastChild.textContent = t.url
  }
}
if (host) host.addEventListener('message', receive)
window.addEventListener('resize', layout)
matchMedia('(max-width:899px)').addEventListener('change', (e) => {
  menu = !e.matches
  draw()
})
let tickInterval = setInterval(tick, 1000)
const requestedSearch =
  !host &&
  window === parent &&
  new URLSearchParams(location.search).get('q')?.trim()
if (requestedSearch) {
  history.replaceState(null, '', location.pathname)
  addTab(searchBase + encodeURIComponent(requestedSearch.slice(0, 500)))
} else draw()
if(recovered)notify('Recovered your last saved session.')
if (!host && parent !== window)
  window.addEventListener('message', (e) => {
    if (
      e.origin !== location.origin ||
      e.source !== parent ||
      !['spaces', 'split', 'notes', 'timer', 'privacy', 'brief', 'pilot', 'memory', 'lens'].includes(
        e.data?.tour,
      )
    )
      return
    if (e.data.tour === 'split') {
      if (!split) addTab('', true)
      else {
        panel = ''
        draw()
      }
    } else {
      panel = ''
      changePanel(e.data.tour)
    }
  })
