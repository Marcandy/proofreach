function friendly(iso){
 return new Date(iso+'T12:00:00Z').toLocaleDateString('en-US',{month:'long',day:'numeric',timeZone:'UTC'})
}
function allowed(r){
 if(r.micro||r.web)return [r.opener]
 return ['Congratulations on announcing your '+r.amount+' '+r.stage+' round.',
 'I saw your '+friendly(r.date)+' funding announcement.',
 'Congratulations on your '+r.amount+' '+r.stage+' announcement.']
}
function check(r,company,asOf,line){
 if(!r)return 'No matching evidence record.'
 if(r.block)return r.block
 if(r.company!==company || !r.excerpt.includes(company))return 'The announcement names a different company.'
 const days=(Date.parse(asOf)-Date.parse(r.date))/86400000
 if(!Number.isFinite(days)||days<0||days>=60)return 'Announcement outside the 60-day window.'
 if(/plan to raise|planning to raise/i.test(r.excerpt))return 'Planned funding does not prove a completed round.'
 if(!['seed','Series A'].includes(r.stage)||!r.amount||!r.excerpt.includes(r.amount)||!r.excerpt.toLowerCase().includes(r.stage.toLowerCase())||!/(announced|closed|raised|secured|raises)/i.test(r.excerpt))return 'No supported seed or Series A announcement.'
 if(!r.hq || (!r.micro&&!r.hq.includes(company)) || !r.us)return 'US headquarters not confirmed.'
 if(!r.url.startsWith('https://')||!r.domain)return 'Source or company domain missing.'
 if(/insurance|coverage|policy|investor/i.test(line))return 'This announcement cannot establish insurance needs or investor requirements.'
 if(/closed on/i.test(line))return 'Publication date does not establish the closing date.'
 if(line.includes('$')&&!line.includes(r.amount))return 'Amount mismatch. Source states '+r.amount+'.'
 if(!allowed(r).includes(line.trim()))return 'Outside the reviewed wording. Hold for a source check.'
 return ''
}
if(typeof module!=='undefined')module.exports={friendly,allowed,check}
