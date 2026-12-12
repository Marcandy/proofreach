import unittest, json, subprocess,tempfile
from pathlib import Path
from live import prepare,render

class Pipeline(unittest.TestCase):
    def setUp(self):
        self.r=json.loads(Path('sources.json').read_text())[0]
        self.r['raw']=[self.r['excerpt'],self.r['hq']]
    def record(self,**fields):
        return prepare({'order_id':'test-only','results':[dict(self.r,**fields),self.r]})[0]
    def test_pass(self):
        self.assertNotIn('block',self.record())
    def test_combined(self):
        for phrase in ['across its seed and Series A rounds','in equity capital across Seed and Series A financings']:
            line='Formal raised $35 million '+phrase
            row=self.record(excerpt=line,raw=[line,self.r['hq']])
            self.assertIn('Combined',row['block'])
            self.assertNotIn('$35 million',row['opener'])
    def test_no_implied_review(self):
        row=self.record(question='How are you reviewing coverage as you open your office?')
        self.assertEqual(row['question'],'Would you like a short overview of coverage options for startups?')
    def test_no_hq(self):
        self.assertIn('block',self.record(hq=''))
    def test_wrong_extraction(self):
        self.assertIn('block',self.record(excerpt='invented'))
    def test_link(self):
        self.assertIn('block',self.record(url='javascript:alert(1)'))
    def test_dedupe(self):
        self.assertEqual(len(prepare({'order_id':'test','results':[self.r,self.r]})),1)
    def test_receipt(self):
        with self.assertRaises(ValueError):prepare({'results':[self.r]})
    def test_dashboard(self):
        for verdict in ['queue','hold']:
            row=self.record(note='</script><script>bad()</script>')
            row['review']={'verdict':verdict,'reason':'simulation'}
            with tempfile.TemporaryDirectory() as t:
                dest=Path(t)/'test.html'
                render([row],dest)
                html=dest.read_text()
                self.assertNotIn('<script>bad()',html)
                code=html.split('<script>')[1].split('</script>')[0]
                js="""const els={};function m(){return {dataset:{},reset(){},replaceChildren(){},append(){}}}
                const document={getElementById:id=>els[id]??=m(),createElement:m}
                const assert=require('assert').strict
                require('vm').runInNewContext(require('fs').readFileSync(0,'utf8'),{document,URL})
                assert.equal(els.approve.disabled,process.argv[1]==='hold')
                els.wrong.onclick();assert(els.approve.disabled);assert(els.line.value.includes('$350 million'))
                els.restore.onclick();assert.equal(els.approve.disabled,process.argv[1]==='hold')
                """
                subprocess.run(['node','-e',js,verdict],input=code,text=True,check=True)
