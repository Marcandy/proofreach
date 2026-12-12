"""One explicit recovery for a rejected Exa quote. No network calls."""
import json, shutil, sys, uuid
from pathlib import Path
root=Path('local')
def load(name):
    return json.loads((root/name).read_text())
def check():
    old=load('order.json')
    data=load('exa.json')
    marker=load('pending')
    err=old.get('error') or {}
    purchase=marker['purchase']
    if not (old.get('status')=='rejected' and old.get('order_id','missing') is None
            and old.get('receipt_cost_microusd','missing') is None and old.get('execution_attempts')==1
            and err.get('http_status')==409 and err.get('code')=='quote_invalid'
            and old.get('quote_id') and old['quote_id']==marker['quote']['id']==purchase['quote_id']
            and data=={'order_id':None,'results':[]}
            and purchase['product_id']=='prd_d32da6c3a794b60deffaa0e7'
            and purchase['max_cost_microusd']=='10000'
            and not (root/'rejected-quote').exists()):
        raise ValueError('Not a recoverable first quote rejection. No new order.')
    return {k:purchase[k] for k in ['product_id','input','max_cost_microusd']}
def main():
    if len(sys.argv)>1 and sys.argv[1]=='ready':
        if not (root/'exa.json').exists():sys.exit('No results yet. Check Micro Activity before taking any further action.')
        data=load('exa.json')
        if not data.get('order_id'):sys.exit('No confirmed order. Check Micro Activity. Use ./run retry only for a confirmed rejected quote.')
        if not data.get('results'):sys.exit('Order returned no usable results. Keep the receipt. No automatic retry.')
        return
    payload=check()
    if sys.argv[1:]==['check']:
        print('Eligible rejection format. No changes. Account status must still be confirmed.')
        return
    answer=input('Check Micro Activity first. Only if NO matching order, reservation, or charge exists, type CLEAR to request one new Exa quote and purchase up to $0.01: ')
    if answer.strip()!='CLEAR':sys.exit('Stopped. No changes.')
    if payload!=check():sys.exit('State changed. Stopping.')
    archive=root/'rejected-quote'
    archive.mkdir()
    for name in ['order.json','pending','exa.json']:
        shutil.copy2(root/name,archive/name)
    marker={'status':'recovery reserved','idempotency_key':'proofreach-'+uuid.uuid4().hex,'request':payload}
    (root/'pending').write_text(json.dumps(marker,indent=2))
    for name in ['order.json','exa.json']:(root/name).unlink()
    print('Rejected attempt archived. Stay at Terminal 1 for the quote and purchase prompts.')
if __name__=='__main__':
    try:main()
    except (ValueError,KeyError,TypeError,OSError,EOFError) as exc:sys.exit('Stopped: '+str(exc))
