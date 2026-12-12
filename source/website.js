// A website can support identity only. Never override the funding verdict.
function websiteCheck(r,payload){
 const list=payload?.results
 if(!Array.isArray(list)||list.length!==1)throw Error('Expected one extracted page.')
 const page=list[0], url=new URL(page.url)
 const host=x=>x.toLowerCase().replace(/^www\./,'')
 if(url.protocol!=='https:'||url.username||url.password||url.port||host(url.hostname)!==host(r.domain))
   throw Error('Domain mismatch. Check the issuer website.')
 const text=[page.title,page.raw_content].filter(x=>typeof x==='string').join(' ')
 const words=x=>x.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).join(' ')
 if(!page.raw_content?.trim()||!words(r.company)||!(' '+words(text)+' ').includes(' '+words(r.company)+' '))
   throw Error('Company name missing from the extracted page.')
 return 'Name and domain match · '+r.company+' on '+url.hostname
}
function showWebsite(r){
 el('website').hidden=!r.micro
 el('siteInput').value=''
 put('siteStatus',r.siteCheck||'No website check loaded.')
 el('siteCheck').onclick=()=>{
   try{r.siteCheck=websiteCheck(r,JSON.parse(el('siteInput').value))}
   catch(err){r.siteCheck='Unverified · '+(err instanceof SyntaxError?'Paste valid Tavily JSON.':err.message)}
   el('siteInput').value=''
   put('siteStatus',r.siteCheck)
 }
}
if(typeof module!=='undefined')module.exports=websiteCheck
