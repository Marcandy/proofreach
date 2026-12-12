// A website can support identity only. Never override the funding verdict.
function websiteCheck(r,payload){
 const list=payload?.results
 if(!Array.isArray(list)||list.length!==1)throw Error('Expected one extracted page.')
 const page=list[0], url=new URL(page.url)
 const host=x=>x.toLowerCase().replace(/^www\./,'')
 if(url.protocol!=='https:'||url.username||url.password||url.port)
   throw Error('Expected a public HTTPS website URL.')
 if(host(url.hostname)!==host(r.domain))
   throw Object.assign(Error('Domain mismatch. Check the issuer website.'),{conflict:typeof page.raw_content==='string'&&!!page.raw_content.trim()})
 const text=[page.title,page.raw_content].filter(x=>typeof x==='string').join(' ')
 const words=x=>x.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).join(' ')
 if(!page.raw_content?.trim()||!words(r.company)||!(' '+words(text)+' ').includes(' '+words(r.company)+' '))
   throw Error('Company name missing from the extracted page.')
 return 'Name and domain match · '+r.company+' on '+url.hostname
}
// Identity belongs to the prospect, independent of draft revision.
const comparisons=new Map()
function showWebsite(r){
 const key=JSON.stringify([r.company,r.domain,r.url])
 if(!comparisons.has(key))comparisons.set(key,{})
 const evidence=comparisons.get(key)
 const domain=s=>s.trim().toLowerCase().replace(/^www\./,'').replace(/\.$/,'')
 const name=s=>s.trim().toLowerCase().replace(/\s+/g,' ')
 const form=el('profileForm')
 function display(){
   const profile=evidence.profile
   put('profileStatus',profile?profile.label:'No enrichment loaded.')
   const conflicts=[evidence.site==='conflict'?'website domain':'',profile?.difference].filter(Boolean)
   const matches=[evidence.site==='match'?'website':'',profile&&!profile.difference?'enrichment':''].filter(Boolean)
   el('agreement').dataset.conflict=String(!!conflicts.length)
   put('agreement',conflicts.length?'Identity conflict · '+conflicts.join(' and '):
     matches.length?'Identity match · '+matches.join(' and '):'No comparable identity evidence yet.')
 }
 form.reset()
 form.onsubmit=event=>{
   event.preventDefault()
   const company=el('profileName').value.trim(),host=domain(el('profileDomain').value)
   if(!company||!/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)){
     display()
     put('profileStatus',el('profileStatus').textContent+' Enter a company name and a valid bare domain.')
     return
   }
   const fields=[]
   if(name(company)!==name(r.company))fields.push('name')
   if(host!==domain(r.domain))fields.push('domain')
   evidence.profile={label:'Manually entered · '+company+' · '+host,
     difference:fields.length?'enrichment '+fields.join(' and '):''}
   form.reset()
   display()
 }
 el('clearProfile').onclick=()=>{delete evidence.profile;form.reset();display()}
 r.siteCheck=evidence.summary
 el('website').hidden=!r.micro
 if(r.micro&&r.company==='Formal'&&r.domain==='formal.ai'&&!r.siteCheck){
   r.siteCheck=websiteCheck(r,{results:[{url:'https://formal.ai',title:'Formal - Network security for the agentic era',raw_content:'Control every byte that leaves your sandboxes'}]})+' · Saved homepage, Dec 12, 2026'
 }
 if(!evidence.summary&&r.siteCheck){
   evidence.summary=r.siteCheck
   evidence.site='match'
 }
 display()
 el('siteInput').value=''
 put('siteStatus',r.siteCheck||'No website check loaded.')
 el('siteCheck').onclick=()=>{
   evidence.site='unknown'
   try{
     const payload=JSON.parse(el('siteInput').value)
     r.siteCheck=websiteCheck(r,payload)
     evidence.site='match'
   }
   catch(err){
     if(err.conflict)evidence.site='conflict'
     r.siteCheck='Unverified · '+(err instanceof SyntaxError?'Paste valid Tavily JSON.':err.message)
   }
   el('siteInput').value=''
   evidence.summary=r.siteCheck
   put('siteStatus',r.siteCheck)
   display()
 }
}
if(typeof module!=='undefined')module.exports=websiteCheck
