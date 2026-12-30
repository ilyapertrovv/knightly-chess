from pathlib import Path
import json,zipfile,sys
deps={}
for base in (Path('.'),Path('ship')):
 for key,package in json.loads((base/'package-lock.json').read_text())['packages'].items():
  if key:deps.setdefault(key.split('node_modules/')[-1],set()).add(package['version'])
matches=set()
checked=0
with zipfile.ZipFile(sys.argv[1]) as z:
 for f in z.namelist():
  if not f.rsplit('/',1)[-1].startswith('MAL-') or not f.endswith('.json'):continue
  record=json.loads(z.read(f))
  if record.get('withdrawn'):continue
  checked+=1
  for item in record.get('affected',[]):
   name=item['package']['name']
   if name in deps:matches.add((record['id'],name))
print(len(deps),'distinct lockfile names checked against',checked,'active npm malware advisories.',len(matches),'name overlaps',sorted(matches)[:15])
assert checked>1000
