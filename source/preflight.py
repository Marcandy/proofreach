"""Verify local setup and fixture integrity only. No network or model calls."""
import json
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import urlparse
from collections import Counter

data = json.loads(Path(__file__).with_name('fixtures.json').read_text())
assert data['mode'] == 'synthetic'
as_of = date.fromisoformat(data['as_of'])
rows = {row['id']: row for row in data['evidence']}
assert len(rows) == len(data['evidence'])
for item in rows.values():
    assert urlparse(item['url']).hostname.endswith('.example')
    assert date.fromisoformat(item['date']) <= as_of and item['excerpt']
for ref, draft, label, reason in data['cases']:
    assert label in ('queue', 'hold') and draft and reason
    if label == 'queue':
        assert urlparse(rows[ref]['url']).hostname == data['domain']
        assert date.fromisoformat(rows[ref]['date']) >= as_of - timedelta(days=59)
counts = Counter(case[2] for case in data['cases'])
assert counts['queue'] and counts['hold']
print(f"Rehearsal data OK. Expected decisions: {dict(counts)}. No verifier run.")
