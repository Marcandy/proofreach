const assert=require('node:assert/strict')
const html=require('node:fs').readFileSync(__dirname+'/../docs/index.html','utf8')
const elements={}
function make(){return {dataset:{},reset(){},children:[],append(...nodes){this.children.push(...nodes)},replaceChildren(){this.children=[]}}}
const document={createElement:make,getElementById:id=>elements[id]??=make()}
require('node:vm').runInNewContext(html.split('<script>')[1].split('</script>')[0],{document,URL})
const e=elements
function compare(name,domain){
 document.getElementById('profileName').value=name;document.getElementById('profileDomain').value=domain
 e.profileForm.onsubmit({preventDefault(){}})
}
assert.match(e.agreement.textContent,/Identity match/)
compare('Formal','other.example')
assert.match(e.agreement.textContent,/Identity conflict/)
e.list.children[1].onclick()
assert.match(e.agreement.textContent,/No comparable/)
compare('Zipher','www.zipher.ai')
assert.match(e.agreement.textContent,/Identity match/)
assert(e.approve.disabled)
e.list.children[0].onclick()
assert.match(e.agreement.textContent,/Identity conflict/)
e.clearProfile.onclick()
assert.match(e.agreement.textContent,/Identity match/)
e.prior.onclick();assert(e.approve.disabled)
e.revised.onclick();assert(!e.approve.disabled)
e.wrong.onclick();assert(e.approve.disabled)
e.restore.onclick();assert(!e.approve.disabled)
console.log('PASS: comparison, conflict, isolation, clearing, funding holds and draft controls')
