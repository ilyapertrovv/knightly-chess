from pathlib import Path
import re,tarfile,zipfile,hashlib
base=Path(__file__).resolve().parents[1]
root=base/'ship'
out=base.parent/'Knightly-2.8.17-Embarko'
include='assets.mjs operations.mjs backup.mjs auth.mjs storage.mjs stream.mjs server.mjs package.json package-lock.json embarko.json'.split()
include+=['logic/'+s+'.mjs' for s in 'study desk game private social support pairing gold relay'.split()]
include+=['public/'+s for s in 'index.html about/index.html privacy.html terms.html share.html app.css app.js sw.js manifest.webmanifest version.json knight.svg knight-192.png knight-512.png inter.woff2 manrope.woff2 robots.txt sitemap.xml NOTICES.txt'.split()]
pattern=rb'(?:-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY|(?:AKIA|ASIA)[A-Z0-9]{16}|gh[pousr]_[0-9a-zA-Z]{35,}|github_pat_[a-zA-Z0-9_]{40,}|sk-(?:proj-)?[A-Za-z0-9_-]{38,}|AIza[\w-]{35}|xox[bp]-[\w-]{28,}|(?:postgres|mysql|mongodb)://[^\s/]+:[^\s]+@)'
def check(p):
 assert p.is_file() and not p.is_symlink() and not re.search(pattern,p.read_bytes()),p
for file in include:check(root/file)
for directory in ['src','scripts','tests']:
 for p in (base/directory).rglob('*'):
  if p.suffix in ('.js','.mjs','.ts','.tsx','.css','.sh') and 'node_modules' not in p.parts:check(p)
def readable(t):
 t.mode=0o644
 t.uid=t.gid=0
 t.uname=t.gname=''
 return t
with tarfile.open(str(out)+'.tar.gz','w:gz') as tar, zipfile.ZipFile(str(out)+'.zip','w',zipfile.ZIP_DEFLATED) as z:
 for file in include:
  tar.add(root/file,arcname=file,filter=readable)
  item=zipfile.ZipInfo.from_file(root/file,file)
  item.external_attr=0o100644<<16
  z.writestr(item,(root/file).read_bytes(),compress_type=zipfile.ZIP_DEFLATED)
print('Checked',len(include),'files. ZIP digest',hashlib.sha256(Path(str(out)+'.zip').read_bytes()).hexdigest())
