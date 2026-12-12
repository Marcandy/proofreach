let asOf='2026-12-12'
const form=el('campaign')
function countRows(){
 const n=rows.filter((r,j)=>status(j)==='In review').length
 put('counts',rows.length+' found · '+n+' ready · '+rows.filter((r,j)=>reason(j)).length+' held')
}
function modeInfo(){
 put('progress',el('modeSelect').value==='saved'?'Saved Corgi results · No network search.':'Uses ChatGPT via Codex · No Micro purchase · Up to three US companies.')
}
for(const input of form.querySelectorAll('input'))input.oninput=()=>{
 if(el('modeSelect').value==='saved')el('modeSelect').value='write'
 modeInfo()
}
el('modeSelect').onchange=modeInfo
el('preset').onclick=()=>{form.reset();modeInfo()}
form.onsubmit=async event=>{
 event.preventDefault()
 if(form.getAttribute('aria-busy')==='true')return
 if(state.some(s=>s.decision||s.line!==allowed(rows[state.indexOf(s)])[0])&&!confirm('Replace this review? Export first if you need your decisions.'))return
 const body=Object.fromEntries(new FormData(form))
 form.setAttribute('aria-busy','true')
 for(const control of form.elements)control.disabled=true
 document.querySelector('.grid').inert=true
 el('list').inert=true
 const start=Date.now()
 const busy=()=>put('progress',(body.mode==='web'?'Researching, drafting and verifying':body.mode==='write'?'Drafting and verifying':'Loading saved results')+' · '+Math.round((Date.now()-start)/1000)+'s · Previous results below')
 busy()
 const timer=setInterval(busy,1000)
 try{
  const resp=await fetch('/api/prospects',{method:'POST',headers:{'Content-Type':'application/json','X-ProofReach':'local'},body:JSON.stringify(body)})
  const result=await resp.json()
  if(!resp.ok)throw Error(typeof result.detail==='string'?result.detail:'Check all campaign fields.')
  rows=result.rows;asOf=result.asOf;i=0
  state=rows.map(r=>({line:allowed(r)[0],decision:''}))
  const label=body.mode==='web'?'Codex web · Check source links':rows.some(r=>r.micro)?'Micro / Exa · Saved search':'Public replay'
  document.querySelector('header small').textContent=body.seller+' / '+label
  document.querySelector('.intro').textContent=body.target+' · US funding announcements · 60 days ending '+asOf
  put('offerText',body.seller.trim()+' offers '+body.offering.trim().replace(/[.]$/,'')+'.')
  put('signer',body.seller.trim())
  el('list').replaceChildren()
  document.querySelector('.grid').hidden=!rows.length
  el('export').disabled=!rows.length
  if(rows.length)render()
  countRows()
  put('progress',rows.length?label+' · Check the original source before approving.':'No matches. Try both stages or broaden your target.')
 }catch(e){put('progress',e.message+' Previous results retained.')}
 finally{
  clearInterval(timer);form.setAttribute('aria-busy','false')
  for(const control of form.elements)control.disabled=false
  document.querySelector('.grid').inert=false;el('list').inert=false
 }
}
