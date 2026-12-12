const assert = require('node:assert/strict')
const {execFileSync} = require('node:child_process')
const vm = require('node:vm')

async function run() {
  const env = {...process.env, PYTHONDONTWRITEBYTECODE:'1'}
  const bin = require('node:path').resolve(__dirname,'../.venv/bin')
  if (!env.VIRTUAL_ENV && require('node:fs').existsSync(bin+'/python3'))
    env.PATH = bin+':'+env.PATH
  const html = execFileSync('python3', ['-c', 'import app;print(app.home())'], {
    encoding: 'utf8', cwd:__dirname, env
  })
  const [markup, script] = html.split('<script>')
  let download, blob, request, response, confirmations = 0
  function make(tag) {
    return {
      tag, dataset:{},reset(){},value:'', textContent:'', children:[], disabled:false,
      append(...nodes) { this.children.push(...nodes) },
      replaceChildren(...nodes) { this.children = nodes },
      getAttribute(key) { return this[key] },
      setAttribute(key,value) { this[key] = value },
      click() { if (tag === 'a' && this.href === 'blob:local') download = blob }
    }
  }
  const ids = {}
  for (const [,tag,id,content] of markup.matchAll(/<(\w+)\b[^>]*\bid="([^"]+)"[^>]*>([^<]*)/g))
    ids[id] = Object.assign(make(tag), {textContent:content})
  const form = ids.campaign
  const fields = {}
  const attr = (s,key) => s.match(new RegExp('\\b'+key+'="([^"]*)"'))?.[1]
  form.elements = Array.from(markup.split('<form ')[1].split('</form>')[0]
    .matchAll(/<(input|select|button)\b[^>]*>(?:<option [^>]*>)?/g), ([source,tag]) => {
      const node = ids[attr(source,'id')] || make(tag)
      node.name = attr(source,'name')
      if (node.name) fields[node.name] = node
      node.value = node.defaultValue = attr(source,'value') || ''
      return node
    })
  form.querySelectorAll = tag => form.elements.filter(n => n.tag === tag)
  form.reset = () => form.elements.forEach(n => n.value = n.defaultValue)
  const grid = make('div')
  const selectors = {'.grid':grid, '.intro':make('p'), 'header small':make('small')}
  const document = {createElement:make, getElementById:id=>ids[id], querySelector:s=>selectors[s]}
  function FormData(form) {
    return form.elements.filter(n=>n.name && !n.disabled).map(n=>[n.name,n.value])
  }
  vm.runInNewContext(script.split('</script>')[0], {
    document, FormData, Blob,
    URL:class extends URL {static createObjectURL(b){blob=b; return 'blob:local'} static revokeObjectURL(){}},
    confirm(){ confirmations++; return true },
    setTimeout:fn=>fn(), setInterval(){}, clearInterval(){},
    async fetch(url,opts) {
      request = {url, method:opts.method, header:opts.headers['X-ProofReach'], body:JSON.parse(opts.body)}
      return {ok:!response.detail, json:async()=>response}
    }
  })
  function input(node,value) {
    node.value = value
    node.oninput({target:node})
  }
  async function submit(result) {
    response = result
    request = null
    let prevented = false
    const pending = form.onsubmit({preventDefault(){prevented=true}})
    assert(prevented && grid.inert && ids.list.inert && form.elements.every(n=>n.disabled))
    await pending
    assert(request && request.url === '/api/prospects' && request.method === 'POST' && request.header === 'local')
    assert(!grid.inert && !ids.list.inert && form.elements.every(n=>!n.disabled))
    assert.equal(form.getAttribute('aria-busy'),'false')
  }

  assert(ids.list.children.length > 0)
  const row = {
    id:'qa', company:'Example', domain:'example.test', url:'https://example.test/news',
    date:'2026-12-10', stage:'seed', amount:'$3 million', location:'Boston', us:true,
    excerpt:'Example announced a $3 million seed round.', hq:'Example is based in Boston, US.',
    micro:true, opener:'Congratulations on your $3 million seed round.',
    question:'Would a demo help?', note:'Test', review:{verdict:'queue',reason:'Matched'}
  }
  const result = {rows:[row], asOf:'2026-12-12'}
  input(fields.seller,'Maple')
  assert.equal(fields.mode.value,'write')
  input(fields.offering,'payroll tools')
  input(fields.target,'US software startups')
  await submit(result)
  assert.deepEqual(request.body,{seller:'Maple',offering:'payroll tools',target:'US software startups',stage:'any',mode:'write'})
  assert.equal(ids.offerText.textContent,'Maple offers payroll tools.')
  assert.equal(ids.signer.textContent,'Maple')
  assert.equal(ids.status.textContent,'In review')
  assert(!ids.approve.disabled)
  ids.approve.onclick()
  assert.equal(ids.status.textContent,'Approved')

  // A trailing space passes the trimmed rule check but changes the AI-reviewed text.
  input(ids.line,row.opener+' ')
  assert.match(ids.ai.textContent,/expired/i)
  assert.match(ids.reason.textContent,/AI pass/)
  assert(ids.approve.disabled)
  ids.approve.onclick()
  assert.equal(ids.status.textContent,'Held')
  assert.match(ids.counts.textContent,/1 held/)
  ids.restore.onclick()
  assert.equal(ids.line.value,row.opener)
  assert.match(ids.ai.textContent,/queue/)
  assert.equal(ids.status.textContent,'In review')
  assert(!ids.approve.disabled)
  ids.approve.onclick()

  input(fields.seller,'Birch')
  fields.mode.value='web'
  fields.mode.onchange()
  await submit({detail:'Search failed'})
  assert.equal(request.body.mode,'web')
  assert.equal(request.body.seller,'Birch')
  assert.equal(confirmations,1)
  assert.match(ids.progress.textContent,/Search failed.*retained/)
  assert.equal(ids.status.textContent,'Approved')
  assert.equal(ids.list.children.length,1)
  assert(!grid.hidden && !ids.export.disabled)
  ids.export.onclick()
  const exported = JSON.parse(await download.text())
  assert.equal(exported.length,1)
  assert.equal(exported[0].decision,'Approved')
  assert.equal(exported[0].issue,'')
  assert.equal(exported[0].draft,['Hi Example team,',row.opener,'Maple offers payroll tools. '+row.question,'Best,\nThe Maple team'].join('\n\n'))

  await submit({rows:[],asOf:result.asOf})
  assert.match(ids.progress.textContent,/No matches/)
  assert.equal(ids.list.children.length,0)
  assert(grid.hidden && ids.export.disabled)
  assert.match(ids.counts.textContent,/0 found.*0 ready.*0 held/)
  await submit(result)
  assert(!grid.hidden && !ids.export.disabled)
  assert.equal(ids.signer.textContent,'Birch')
  assert.equal(ids.status.textContent,'In review')
  console.log('PASS: custom seller, stale review, restore, failed search, approved export, empty results and recovery.')
}

run().catch(error=>{
  const frame = error.stack?.split('\n').find(line=>line.includes('test_campaign_ui.cjs:'))
  console.error('FAIL',error.name,frame?.trim() || 'dashboard assembly')
  process.exitCode=1
})
