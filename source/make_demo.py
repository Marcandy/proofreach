from pathlib import Path
import json,sys
base=Path(__file__).parent
def read(name):return (base/name).read_text()
def data(name):return json.loads(read(name))
records=data('sources.json')
f=data('fixtures.json')
r=f['evidence'][0]
records.append(dict(r,company=f['company'],domain=f['domain'],stage='seed',amount='$5 million',location='Philadelphia, PA',publisher='Synthetic fixture',hq=r['excerpt'],us=True,note='Rehearsal only. No real prospect or outbound delivery.',question='Would a quick conversation about startup coverage be useful?',mock=True))
outfile=base/'ProofReach.html'
if '--ai' in sys.argv:
    decisions=data("local/reviews.json")
    for row in records:
        if not row.get("mock"):
            row["review"]=decisions[row["id"]]
    outfile=base/"local/AI-review.html"
content=read('template.html').replace('/*ENGINE*/',read('verify.js')).replace('/*DATA*/',json.dumps(records).replace('<',r'\u003c'))
outfile.write_text(content)
