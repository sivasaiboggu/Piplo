// Loaded before app.js. Only browser chrome dispatches these controls.
const Desk = (() => {
  const core=PilotCore
  const names={pilot:'Pilot',memory:'Memory',lens:'TruthLens',flows:'Flows'}
  const btn=(op,label,id='',style='')=>'<button type="button" class="'+style+'" data-lab="'+op+'" data-key="'+esc(id)+'">'+esc(label)+'</button>'
  const input=(key,label,placeholder='',type='text')=>'<label>'+label+'<input autocomplete="off" type="'+type+'" data-entry="'+key+'" placeholder="'+esc(placeholder)+'" value="'+esc(values[key])+'" maxlength="500"></label>'
  const area=(key,label,placeholder)=>'<label>'+label+'<textarea data-entry="'+key+'" placeholder="'+esc(placeholder)+'" maxlength="1600">'+esc(values[key])+'</textarea></label>'
  const values={plan:'',name:'',query:'',note:'',claim:'',question:'',model:''}
  const sample='Search for solar panels\nSave page\nCheckpoint\nCompare solar panels'
  const pending=new Map(),sharing=new Map()
  let center='',plan=[],run=null,undo=[],choice=new Set(),recording=null,result=null,answer='',sources=[],status='',busy=false,flowId='',provider='Ollama',generation=0
  const db=()=>space().work ||= {clips:[],flows:[],log:[]}
  const available=()=>Object.hasOwn(names,panel)
  function reset(){
    stop()
    center='';recording=null;choice.clear();result=null;plan=[];undo=[];sources=[]
    for(const key in values)values[key]=''
    answer=status=flowId=''
    provider='Ollama'
  }
  function refresh(){
    if(available())drawer()
    indicator()
  }
  function indicator(){
    const el=$('#activity')
    if(!el)return
    const label=sharing.size?[...new Set(sharing.values())].join(' + '):recording?'Recording':run?'Pilot active':''
    el.hidden=!label
    el.textContent=label
    el.title=label?label+' · Open Pilot':''
  }
  function track(op,m){
    if(!m.ticket||!['ask','searchAsk','gemini','memoryAsk','plan'].includes(op))return
    sharing.set(m.ticket,op==='gemini'?'Gemini':'Ollama')
    indicator()
    setTimeout(()=>{sharing.delete(m.ticket);indicator()},95000)
  }
  function call(op,data={}){
    if(!host)throw Error('This step needs the installed Windows browser.')
    const ticket=uid()
    return new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>{
        pending.delete(ticket);reject(Error('Request timed out. Check the page.'))
      },['capture','draft'].includes(op)?10000:95000)
      pending.set(ticket,{resolve,reject,timeout,data:{id:data.id,url:data.url}})
      post(op,{...data,ticket})
    })
  }
  function receive(m){
    if(sharing.delete(m.ticket))indicator()
    if(m.type!=='tool')return false
    const task=pending.get(m.ticket)
    if(!task)return true
    clearTimeout(task.timeout);pending.delete(m.ticket)
    const {id,url}=task.data
    if(m.error)task.reject(Error(m.error))
    else if(typeof m.body!=='string'||(id&&(id!==m.id||url!==m.url||lookup(id)?.url!==url)))
      task.reject(Error('Source changed. Review again.'))
    else task.resolve(m.body)
    return true
  }
  function log(message){
    db().log.unshift({message,time:Date.now()})
    db().log.length=Math.min(100,db().log.length)
    save()
  }
  const date=time=>new Date(time).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})
  const chosen=()=>db().clips.filter(c=>choice.has(c.id))
  const marked=()=>choice.size?chosen():db().clips
  function show(key){
    if(panel!==key){panel=key;draw()}
    else refresh()
  }
  function release(job){
    for(const id of job.opened)post('releasePilot',{id})
  }
  function stop(){
    generation++
    if(run){
      const tab=lookup(run.waiting)
      if(tab){
        runtime(tab).find?.abort.abort()
        if(host&&runtime(tab).loading)post('stop',{id:tab.id})
      }
      release(run)
      log('Stopped at step '+(run.index+1))
    }
    for(const task of pending.values()){clearTimeout(task.timeout);task.reject(Error('Cancelled'))}
    pending.clear()
    run=null;busy=false;status='Stopped. Completed steps remain.'
    refresh()
  }
  function remember(t,body,title=t.title,url=t.url){
    if(!body.trim())throw Error('Nothing to save.')
    if(db().clips.length>=100)throw Error('Remove an older item first. This space holds 100 clips.')
    const row={id:uid(),tab:t.id,origin:t.title,title,url:url?toUrl(url):'',body:body.slice(0,12000),time:Date.now()}
    db().clips.unshift(row)
    if(run)undo.push({clip:row.id})
    log('Saved a source')
    return row
  }
  const citation=c=>'<small>'+esc(date(c.time))+' · '+esc(c.origin)+' · Tab '+esc(c.tab.slice(0,8))+'</small>'+
    (c.url?btn('source',c.url,c.id,'ref'):'<small>Personal note</small>')
  function graph(rows){
    if(rows.length<2)return ''
    const focus=rows.find(c=>c.id===center)||rows[0]
    const related=core.rank(rows.filter(c=>c!==focus),focus.title+' '+focus.body.slice(0,350)).slice(0,3)
    if(!related.length)return ''
    const points=related.length===1?[78]:related.length===2?[49,107]:[32,78,124]
    return '<section class="graph"><b>Related sources</b><small>Choose a source to explore shared words.</small><div class="nodes count'+related.length+'">'+
      '<svg aria-hidden="true" viewBox="0 0 300 156" preserveAspectRatio="none">'+related.map((c,i)=>'<path d="M104 78 C153 78 151 '+points[i]+' 199 '+points[i]+'"/>').join('')+'</svg>'+
      btn('center',focus.title,focus.id,'hub')+related.map((r,i)=>btn('center',r.title,r.id,'node n'+i)).join('')+'</div></section>'
  }
  function memory(){
    const rows=core.rank(db().clips,values.query)
    return '<div class="labActions">'+btn('capture','Save page or selection','','dark')+btn('spaceNote','Save space notes')+'</div>'+
      input('query','Find a source','Where did I read that?')+
      '<div id="matches">'+cards(rows)+'</div>'+
      '<details class="labBox"><summary>Add a note or passage</summary>'+area('note','Text','Paste a quotation or add a thought')+
      btn('note','Save note','','dark')+'</details>'+
      '<div class="labActions">'+btn('lens','Compare sources')+btn('clearClips','Clear memory')+'</div>'
  }
  function cards(rows){
    if(!rows.length)return '<p>No matching sources. Save a page or add a note to start.</p>'
    return graph(rows)+(center?[...rows].sort((a,b)=>Number(b.id===center)-Number(a.id===center)):rows).map(c=>{
      const related=core.rank(db().clips.filter(x=>x!==c),c.title+' '+c.body.slice(0,200)).slice(0,2)
      return '<section class="labBox"><label class="pick"><input type="checkbox" data-pick="'+esc(c.id)+'" '+(choice.has(c.id)?'checked':'')+'>'+esc(c.title)+'</label>'+
       '<details><summary>'+esc(c.body.slice(0,88))+(c.body.length>88?'…':'')+'</summary><blockquote>'+esc(c.body)+'</blockquote></details>'+
       citation(c)+(related.length?'<small>Related</small>'+related.map(x=>btn('related',x.title,x.id,'ref')).join(''):'')+
       btn('remove','Remove',c.id,'quiet')+'</section>'
    }).join('')
  }
  function lens(){
    const rows=marked()
    return '<p>'+rows.length+' '+(choice.size?'selected':'saved')+' sources in this space. '+btn('memory','Choose sources','','quiet')+'</p>'+
      input('claim','Claim or topic','Solar panels last 25 years')+btn('compare','Check passages','','dark')+
      (result?'<section class="labBox"><strong>'+(!result.hits.length?'No matching evidence':result.sites<2?'Limited coverage':result.flags.length?'Possible disagreement':'Related passages')+'</strong>'+
       '<p>'+esc(result.flags.length?result.flags.join('. ')+'.':'')+' '+result.hits.length+' matches across '+result.sites+' website hosts. Check the context and dates. Word matches do not establish truth.</p>'+
       result.hits.map(({row,text},i)=>'<b>['+(i+1)+'] '+esc(row.title)+'</b><blockquote>'+esc(text)+'</blockquote>'+citation(row)).join('')+'</section>':'')+
      (host?'<hr><h3>Ask selected sources</h3><p>Choose up to six in Memory. Review the exact excerpts before sharing.</p>'+
      '<label>Provider<select id="provider">'+opt(['Ollama','Gemini'],provider)+'</select></label>'+
      (provider==='Gemini'?input('model','Gemini model ID','gemini-…')+'<label>API key for this request<input id="cloudKey" type="password" autocomplete="off" spellcheck="false"></label><small>Google receives the reviewed text. Usage may incur fees.</small>':'<p>Ollama on this PC · '+esc(state.model||'Set your model in Settings')+'</p>')+
      input('question','Question','How do these sources differ?')+btn('ask','Review sharing')+
      (answer?'<div class="labBox wrap">'+esc(answer)+sources.map((c,i)=>'<p>['+(i+1)+'] '+esc(c.title)+'</p>'+citation(c)).join('')+'</div>':''):'')
  }
  function flows(){
    return '<h3>Flow Studio</h3><p>Record typed addresses and searches only. Review them before saving. Draft fields, page clicks and redirects are excluded.</p>'+
      (recording?btn('finish','Finish recording · '+recording.length,'','dark')+btn('discard','Discard'):btn('record','Start recording','','dark'))+
      '<h3>Saved routines</h3>'+ (db().flows.map(f=>'<section class="labBox"><strong>'+esc(f.name)+'</strong><p class="wrap">'+esc(f.text)+'</p>'+
       (f.checked?'<small>Last run '+esc(date(f.checked))+' · '+esc(f.change)+'</small>':'')+
       btn('load','Preview run',f.id,'dark')+btn('forget','Remove',f.id)+'</section>').join('')||'<p>Preview a plan in Pilot to save it here.</p>')+
      '<h3>Recent steps</h3>'+btn('clearLog','Clear log','','quiet')+db().log.map(x=>'<div class="event">'+esc(x.message)+'<small>'+esc(date(x.time))+'</small></div>').join('')
  }
  function pilot(){
    const frozen=run||busy
    const steps=plan.map((s,i)=>'<li class="'+(run?i<run.index?'doneStep':i===run.index?'now':'':'')+'"><span>'+(i+1)+'</span>'+esc(core.describe(s))+'</li>').join('')
    return (frozen?'':area('plan','What should Piplo do?',sample)+
      '<div class="labActions">'+btn('preview','Preview steps','','dark')+btn('sample','Try example')+
      (host&&state.model?btn('suggest','Plan with Ollama'):'')+'</div>')+
      (steps?'<ol class="timeline">'+steps+'</ol>':'<p>Use one step per line. Try “open https://example.org”, “save page”, “note Follow up” or “fill city with Pune”.</p>')+
      (run?'<div class="labActions">'+(run.pause?btn('resume','Continue','','dark'):btn('pause','Pause'))+btn('stop','Stop','','danger')+'</div>':
      plan.length&&!busy?'<div class="labBox"><strong>Permissions for this run</strong><p>'+esc(permissions())+'</p>'+btn('start','Approve and run','','dark')+
      (plan.every(s=>!['note','draft'].includes(s.op))?'<hr>'+input('name','Save as a routine','Weekly reading')+btn('store','Save flow'):'')+'</div>':'')+
      (!frozen&&undo.length?btn('undo','Undo last local change'):'')+
      '<details><summary>How Pilot works</summary><p>Search uses Mwmbl and Wikipedia. Open uses a fresh tab. Save page keeps up to 12,000 characters or up to five search excerpts. Compare uses local word matches. Drafts require separate review and may be visible to the site immediately. Pilot never presses Submit.</p></details>'
  }
  function permissions(){
    const notes={open:'Visit listed HTTPS sites',search:'Send searches to Mwmbl and Wikipedia',save:'Read and store text in Memory',note:'Save notes',compare:'Compare saved sources locally',draft:'Review each field separately',checkpoint:'Pause at checkpoints'}
    return [...new Set(plan.map(s=>notes[s.op]))].join(' · ')
  }
  function render(){
    return '<div class="lab'+(run?' running':'')+'"><div class="labNav" role="group" aria-label="Research tools">'+Object.entries(names).map(([k,v])=>btn(k,v,'',k===panel?'selected':'')).join('')+'</div>'+
     '<div class="labHead"><img src="assets/pip.svg" alt=""><div><b>'+esc(space().name)+'</b><small>'+(isPrivate?'Temporary session':'Saved on this device')+' · '+db().clips.length+' sources</small></div></div>'+
     (status?'<div class="labStatus" role="status">'+esc(status)+'</div>':'')+
     ((busy||run)&&panel!=='pilot'?btn('stop','Stop','','danger'):busy?btn('stop','Cancel'):'')+
     ({pilot,memory,lens,flows}[panel]())+'</div>'
  }
  function record(url){
    if(!recording)return
    const term=searchTerm(url)
    const line=term?'search '+term:'open '+url
    try{
      if(recording.length>=8||(!term&&/[?#]/.test(url))||core.parse(line).length!==1)throw Error()
      recording.push(line)
      notify('Recorded step '+recording.length)
    }catch{notify('Skipped this address. Review it manually.')}
  }
  function target(t){
    const r=runtime(t)
    if(!host||!t.url||searchTerm(t.url)||r.loading||r.error||!r.revision||r.article)
      throw Error('Open a loaded website outside Reader view in Piplo for Windows.')
    return {id:t.id,url:t.url,revision:r.revision}
  }
  async function capture(ticket){
    const t=active(),url=t.url,rev=runtime(t).revision
    const search=runtime(t).find
    if(searchTerm(url)){
      if(!search||search.busy||!search.items.length)throw Error('No search results available.')
      const items=search.items.filter(x=>x.body.trim()).slice(0,5)
      if(!items.length||db().clips.length+items.length>100)throw Error('No readable results or insufficient memory space.')
      for(const x of items)remember(t,x.body,x.title,x.url)
    }else{
      const body=runtime(t).article||await call('capture',target(t))
      if(ticket!==generation||active()!==t||t.url!==url||runtime(t).revision!==rev)throw Error('Source changed.')
      remember(t,body)
    }
  }
  function check(job){
    if(job.opened.some(id=>!lookup(id)||runtime(lookup(id)).error))
      throw Error('A Pilot tab closed or was blocked. Inspect the destination.')
    if(job!==run||job.space!==space()||job.tab!==active()||job.url!==active().url||job.revision!==runtime(active()).revision)
      throw Error('Tab or document changed. Review the plan again.')
  }
  const bind=t=>({tab:t,url:t.url,revision:runtime(t).revision})
  async function navigate(job,s){
    if(s.op==='open'&&!host)throw Error('Website navigation needs Piplo for Windows.')
    const url=s.op==='search'?searchBase+encodeURIComponent(s.value):s.value
    addTab(url,false,null,s.op==='open')
    const t=active(),r=runtime(t)
    if(s.op==='open')job.opened.push(t.id)
    job.waiting=t.id
    undo.push({tab:t.id,url})
    panel='pilot';draw()
    const end=Date.now()+26000
    while(job===run&&active()===t&&t.url===url&&(r.loading||r.find?.busy)&&Date.now()<end)
      await new Promise(resolve=>setTimeout(resolve,90))
    if(job!==run)return
    job.waiting=null
    if(active()!==t||t.url!==url||r.loading||r.error||r.find?.busy||
       (s.op==='search'&&!r.find?.items.length)||(s.op==='open'&&!r.revision))
      throw Error('Destination changed or unavailable. Inspect the new tab.')
    Object.assign(job,bind(t))
  }
  function fingerprint(rows){
    // Small local change detector, not an integrity check.
    let value=0
    for(const char of rows.map(c=>c.url+' '+c.body).join('\n'))value=(value*31+char.charCodeAt(0))|0
    return String(value)
  }
  async function advance(job){
    try{
      while(run===job&&job.index<plan.length){
        check(job)
        if(job.pause){status='Paused before step '+(job.index+1);refresh();return}
        const s=plan[job.index]
        status='Step '+(job.index+1)+' of '+plan.length
        job.inStep=true
        refresh()
        if(s.op==='open'||s.op==='search')await navigate(job,s)
        if(s.op==='save')await capture(generation)
        if(s.op==='note')remember(active(),s.value,'Personal note','')
        if(s.op==='compare') {
          values.claim=s.value
          choice.clear()
          result=core.compare(db().clips,s.value)
          job.compared=true
        }
        if(s.op==='checkpoint')job.pause=true
        if(s.op==='draft'){
          const fields=target(active())
          job.inStep=false
          job.pause=true
          if(!fields.url.startsWith('https:'))throw Error('Drafts require HTTPS.')
          status='Paused. Continue to review this field on '+fields.url
          refresh()
          return confirmAction('Insert a draft?',fields.url+'\n'+s.field+' → '+s.value+'\nThis site may read or transmit the value immediately. Piplo will not submit the form.',async()=>{
            if(run!==job)return
            try{
              check(job)
              job.pause=false;job.inStep=true;refresh()
              await call('draft',{...fields,approved:true,field:s.field,value:s.value})
              if(job!==run)return
              check(job)
              log('Approved draft inserted')
              job.index++
              job.inStep=false
              return advance(job)
            }catch(e){fail(job,e)}
          })
        }
        if(job!==run)return
        check(job)
        job.inStep=false
        log('Completed '+s.op)
        job.index++
      }
      if(job!==run)return
      const flow=db().flows.find(f=>f.id===flowId)
      if(flow){
        const saved=db().clips.filter(c=>undo.some(x=>x.clip===c.id))
        if(saved.length){
          const mark=fingerprint(saved)
          flow.change=flow.mark===undefined?'First capture':flow.mark===mark?'Excerpts unchanged':'Excerpts changed'
          flow.mark=mark
        }else flow.change='Completed'
        flow.checked=Date.now()
      }
      release(job)
      run=null;status='Completed '+plan.length+' steps.'
      log('Finished plan')
      if(job.compared)show('lens')
      else refresh()
    }catch(e){fail(job,e)}
  }
  function fail(job,e){
    if(run!==job)return
    release(job)
    log('Stopped at step '+(job.index+1))
    run=null;status=e.message;refresh()
  }
  async function request(fn){
    if(busy||run)return
    const ticket=++generation
    busy=true;status='Working…';refresh()
    try{
      const message=await fn(ticket)
      if(ticket===generation)status=message
    }catch(e){if(ticket===generation)status=e.message}
    finally{if(ticket===generation){busy=false;refresh()}}
  }
  function preview(text,goal=null){
    plan=[];flowId=''
    const actions=core.parse(text,goal)
    if(actions.some(s=>s.op==='open'&&searchTerm(s.value)))
      throw Error('Use a search step to review which providers receive the query.')
    values.plan=text;plan=actions
    status='Review all '+plan.length+' steps before starting.'
  }
  function question(){
    const rows=chosen(),prompt=values.question.trim(),cloud=provider==='Gemini'
    if(!rows.length||rows.length>6||!prompt)throw Error('Choose one to six sources and enter a question.')
    const model=cloud?values.model.trim():state.model,key=cloud?$('#cloudKey').value.trim():''
    if(!model||cloud&&!key)throw Error('Provide your model and any required API key.')
    if(cloud)$('#cloudKey').value=''
    const excerpts=rows.map((r,i)=>'['+(i+1)+'] '+r.body.slice(0,1900)).join('\n')
    const current=space()
    confirmAction('Send to '+provider+'?',model+'\n'+prompt+'\n\n'+excerpts,()=>{
      if(current!==space()||!rows.every(c=>db().clips.includes(c)))return
      request(async ticket=>{
        const response=await call(cloud?'gemini':'memoryAsk',{model,key,approved:true,prompt,excerpts})
        if(ticket===generation){
          answer=response;sources=rows
          log('Asked '+(cloud?'Gemini':'Ollama')+' with '+rows.length+' excerpts')
        }
        return 'Check the answer against the sources.'
      })
    })
  }
  function clearDerived(){result=null;answer='';sources=[]}
  function action(op,id){
    if(op==='stop')return stop()
    if(op==='pause'&&run){run.pause=true;status='Pausing after this step.';return refresh()}
    if(op==='resume'&&run){
      if(run.inStep){run.pause=false;status='Continuing…';return refresh()}
      run.pause=false
      return advance(run)
    }
    if(run||busy)return notify('Finish or stop the current task first.')
    try{
      status=''
      if(Object.hasOwn(names,op))return show(op)
      switch(op){
        case 'sample':preview(sample);break
        case 'preview':preview(values.plan);break
        case 'suggest':{
          const prompt=values.plan.trim()
          if(!prompt||core.secret.test(prompt.replaceAll('\n',' ')))throw Error('Enter a non-sensitive goal.')
          plan=[]
          return request(async ticket=>{
            const text=await call('plan',{model:state.model,prompt})
            if(ticket===generation)preview(text,prompt)
            return 'Ollama suggestion. Check every destination and search term.'
          })
        }
        case 'start':{
          if(!plan.length)return
          undo=[]
          log('Approved '+plan.map(s=>s.op).join(' → '))
          run={index:0,opened:[],space:space(),...bind(active())}
          return advance(run)
        }
        case 'undo':{
          const item=undo.at(-1)
          if(!item)return
          if(item.tab){
            const t=lookup(item.tab)
            if(t&&t.url!==item.url)throw Error('Tab changed. Close it manually.')
            if(t)closeTab(item.tab)
          }else{
            db().clips=db().clips.filter(c=>c.id!==item.clip)
            choice.delete(item.clip);clearDerived()
          }
          undo.pop();log('Undid a local change');status='Local change undone.';break
        }
        case 'capture':return request(async ticket=>{await capture(ticket);return 'Saved in Memory.'})
        case 'note':remember(active(),values.note,'Personal note','');values.note='';break
        case 'spaceNote':remember(active(),space().note,'Space notes','');break
        case 'remove':
          db().clips=db().clips.filter(c=>c.id!==id);choice.delete(id);clearDerived();save();break
        case 'clearClips':return confirmAction('Clear Memory?','Remove all saved sources in this space.',()=>{
          db().clips=[];choice.clear();clearDerived();save();refresh()
        })
        case 'related':
        case 'center':center=id;values.query='';break
        case 'source':{
          const row=db().clips.find(c=>c.id===id)
          if(!row?.url)return
          if(lookup(row.tab)?.url===row.url&&tabs().includes(lookup(row.tab)))return choose(row.tab)
          return addTab(row.url)
        }
        case 'compare':result=core.compare(marked(),values.claim);break
        case 'ask':return question()
        case 'store':{
          const name=values.name.trim()
          if(!name||name.length>50||db().flows.length>=25||db().flows.some(x=>x.name===name))throw Error('Use a unique short name. Each space holds 25 flows.')
          if(!plan.length||plan.some(s=>['draft','note'].includes(s.op)))throw Error('Preview a reusable route first.')
          db().flows.unshift({id:uid(),name,text:values.plan})
          values.name='';log('Saved routine');return show('flows')
        }
        case 'load':{
          const f=db().flows.find(x=>x.id===id)
          preview(f.text);flowId=id;return show('pilot')
        }
        case 'forget':db().flows=db().flows.filter(x=>x.id!==id);save();break
        case 'record':recording=[];status='Recording typed addresses and searches. Open Flows to finish.';break
        case 'discard':recording=null;break
        case 'finish':
          if(!recording?.length)throw Error('Enter an address or search first.')
          preview(recording.join('\n'));recording=null;return show('pilot')
        case 'clearLog':db().log=[];save();break
        case 'update':return request(async()=>await call('update'))
      }
    }catch(e){status=e.message}
    refresh()
  }
  document.addEventListener('input',e=>{
    const key=e.target.dataset.entry
    if(!Object.hasOwn(values,key))return
    values[key]=e.target.value
    if(key==='query')$('#matches').innerHTML=cards(core.rank(db().clips,values.query))
    if(key==='plan'&&plan.length){
      plan=[];flowId=''
      for(const el of all('.lab .timeline,.lab .labBox,.labStatus'))el.remove()
    }
  })
  document.addEventListener('change',e=>{
    if(e.target.id==='provider'){provider=e.target.value;refresh()}
    const id=e.target.dataset.pick
    if(id){
      if(e.target.checked)choice.add(id)
      else choice.delete(id)
      clearDerived()
    }
  })
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-lab]')
    if(b)action(b.dataset.lab,b.dataset.key)
  })
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&(run||busy)){if($('#confirm').open)$('#confirm').close('cancel');stop();e.preventDefault();e.stopImmediatePropagation()}
  },true)
  async function update(){
    notify('Checking GitHub Releases…')
    try{
      const message=await call('update')
      confirmAction('Piplo updates',message+' Open the official releases page?',()=>addTab('https://github.com/sivasaiboggu/Piplo/releases'))
    }catch(e){notify(e.message)}
  }
  return {update,render,receive,indicator,names,record,reset,track,available,
    guard:()=>{if(run||busy)stop()},recording:()=>!!recording}
})()
