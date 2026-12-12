const assert=require('node:assert/strict'), check=require('./website.js')
const company={company:'Formal',domain:'formal.ai'}
const page=(url,raw_content)=>({results:[{url,raw_content}]})
assert.match(check(company,page('https://www.formal.ai','Formal | security')),/match/)
for(const response of [page('https://formal.ai.example','Formal'),page('https://formal.ai','Informal'),page('http://formal.ai','Formal'),{results:[]},{}])assert.throws(()=>check(company,response))
console.log('Website check passed')
