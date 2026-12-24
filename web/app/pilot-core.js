// Pure functions. Plans never consume page markup, search results or memory.
const PilotCore = (() => {
  const secret = /[\x00-\x1f\u202a-\u202e\u2066-\u2069]|(?:\d[ -]?){6}|\b(password|passcode|otp|token|api key|credit card|secret|authorization|bearer)\b|(?:sk-|ghp_|github_pat_)\w{8}/i
  function address(text) {
    try {
      const u = new URL(text)
      if (u.protocol === 'https:' && !u.username && !u.password &&
          !/\s/.test(text) && !secret.test(decodeURIComponent(u.href)) &&
          !/[?&](?:key|code|sig|auth|session|access_token)=/i.test(u.href)) return u.href
    } catch {}
    return ''
  }
  function parse(text, goal = null) {
    const lines = text.trim().split(/\r?\n|\s+(?:and )?then\s+/i)
    if (lines.length > 8 || text.length > 1600) throw Error('Use at most eight short steps.')
    return lines.map(line => {
      line = line.trim()
      if (secret.test(line)) throw Error('Keep passwords, keys and long numbers out of Pilot.')
      if (/^checkpoint$/i.test(line)) return {op:'checkpoint'}
      if (/^save (?:this )?page$/i.test(line)) return {op:'save'}
      const m = line.match(/^(search(?: for)?|open|compare|note) (.{1,360})$/i)
      if (m) {
        const op = m[1].toLowerCase().split(' ')[0], value = m[2].trim()
        if (!value || (goal !== null && op === 'note')) throw Error('Check the proposed steps.')
        if (op === 'open') {
          const url = address(value)
          if (!url || (goal !== null && !goal.split(/\s+/).some(word => address(word) === url)))
            throw Error('Use a complete HTTPS address from your request.')
          return {op,value:url}
        }
        return {op,value}
      }
      const draft = line.match(/^fill (city|search|subject|title|company) with (.{1,160})$/i)
      if (goal === null && draft && draft[2].trim()) return {op:'draft',field:draft[1].toLowerCase(),value:draft[2].trim()}
      throw Error('Unknown step. Try search, open, save page, checkpoint, compare, note or fill.')
    })
  }
  const describe = s => ({
    open:'Open '+s.value, search:'Search for '+s.value, note:'Note '+s.value,
    draft:'Fill '+s.field+' with '+s.value, save:'Save page', checkpoint:'Checkpoint',compare:'Compare '+s.value
  })[s.op]
  const words = s => [...new Set((s.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[])
    .filter(w => !/^(the|this|was|that|did|where|what|when|and|are|have|for|from|with|about|how|read|does|has|will|not|is|of|to|in|on|a|an|i)$/.test(w)))]
  const index=new WeakMap()
  function rank(rows, query) {
    const keys=words(query)
    return rows.map(row => {
      if(!index.has(row))index.set(row,new Set(words([row.title,row.body,row.url].join(' '))))
      const tokens=index.get(row)
      return {row,score:keys.filter(k=>tokens.has(k)).length}
    }).filter(hit=>!keys.length||hit.score).sort((a,b)=>b.score-a.score).map(x=>x.row)
  }
  // Surface candidate disagreements. A different number or a negation is
  // only a cue for review. Preserve the original sentence for inspection.
  function compare(rows,claim) {
    const keys=words(claim)
    if(!keys.length)throw Error('Enter a specific claim or topic.')
    const hits=[]
    for(const row of rows) {
      let best
      for(const text of row.body.split(/(?<=[.!?])\s+|\n+/u)){
        const tokens=new Set(words(text))
        const score=keys.filter(k=>tokens.has(k)).length
        if(score<Math.min(2,keys.length)||score<keys.length*.45||score<=(best?.score||0))continue
        best={text,score,row,negative:/\b(no|never|not|cannot|without)\b|n['’]t\b/i.test(text),
          amounts:(text.match(/\d+(?:[.,]\d+)*%?/g)||[]).join(' ')}
      }
      if(best)hits.push(best)
    }
    const independent=new Set(hits.map(h=>h.row.url?new URL(h.row.url).host:'note'))
    const flags=[]
    if(new Set(hits.map(h=>h.negative)).size>1)flags.push('Different wording about whether this happens')
    if(new Set(hits.map(h=>h.amounts).filter(Boolean)).size>1)flags.push('Different numbers')
    return {hits,flags,sites:[...independent].filter(x=>x!=='note').length}
  }
  return {parse,describe,rank,compare,secret,address,words}
})()
if(typeof module!=='undefined')module.exports=PilotCore
