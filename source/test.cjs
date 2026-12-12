const assert=require('node:assert/strict'), fs=require('fs')
const {allowed,check}=require('./verify.js')
const f=require('./fixtures.json'), rows=require('./sources.json')
for(const [id,line,expected] of f.cases){
 const src=f.evidence.find(x=>x.id===id)
 const record=src&&{...src,company:src.excerpt.startsWith('Other Orbit')?'Other Orbit':f.company,domain:f.domain,stage:'seed',amount:'$5 million',us:true,hq:src.excerpt}
 assert.equal(check(record,f.company,f.as_of,line)?'hold':'queue',expected,line)
}
for(const r of rows){
 const line=allowed(r)[0]
 assert.equal(check(r,r.company,f.as_of,line),'')
 assert(check(r,r.company,f.as_of,line.replace(r.amount,'$90 million')))
 assert(check(r,r.company,f.as_of,line+' You need insurance.'))
 assert(check({...r,us:false},r.company,f.as_of,line))
}
const script=fs.readFileSync('ProofReach.html','utf8').split('<script>')[1].split('</script>')[0]
const elements={}
function make(){return {dataset:{},reset(){},append(){},replaceChildren(){},value:''}}
const document={createElement:make,getElementById:id=>elements[id]??=make()}
require('node:vm').runInNewContext(script,{document})
assert.equal(elements.status.textContent,'In review')
elements.wrong.onclick();assert(elements.approve.disabled)
elements.restore.onclick();elements.approve.onclick();assert.equal(elements.status.textContent,'Approved')
elements.over.onclick();assert.equal(elements.status.textContent,'Held')
console.log('PASS: 11 fixture decisions, 8 public record checks and simulated review controls.')
