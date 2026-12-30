"""Build only the separate AGPL preview. The normal Pages target never runs this script."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib
import sys
import re

site = Path('artifacts/pages-open')
archive = site/'ShuttleMotion-P12.zip'
training = Path('training') if Path('training/pose.npz').exists() else Path('.racket-work/p8-source')
files = {}
def add(path, name=None):
    p = Path(path)
    key = name or p.as_posix()
    if p.is_symlink() or not p.is_file() or '..' in key or ':' in key or key.startswith('/'):
        raise ValueError(key)
    if p.suffix in ('.ts','.mjs','.py','.md','.ps1','.json'):
        data = p.read_text(encoding='utf-8-sig')
        if re.search(r"-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:ghp_|github_pat_)[a-zA-Z0-9_]{16,}|[A-Z]:\\Users\\|_authToken[=][^\s\\]+",data):
            raise ValueError('Review ' + key)
    files[key]=p

for path in ('package-lock.json','package.json','index.html','tsconfig.json','vite.config.ts',
             'eslint.config.js','playwright.config.ts','scripts/setup-vision.mjs','scripts/package-web.ps1',
             'scripts/package-source.py','scripts/OPEN_SOURCE.md','scripts/about.html','scripts/athlete-export.mjs',
             'scripts/fit-motion.mjs','scripts/prepare-motion.py','scripts/pacing-check.mjs',
             'scripts/coach-soak.mjs','scripts/coach-evaluate.py','scripts/coach-fixture.mjs','docs/COACH_VI.md',
             'scripts/check-p11-court.mjs','scripts/check-p11-geometry.mjs','scripts/check-p11-session.mjs',
             'scripts/check-coach-viewer.mjs','docs/P11_VI.md'):
    add(path)
for name in ('index.mjs','lobby.mjs','reports.mjs','dashboard.html','schema.sql','wrangler.toml','rooms.test.mjs','reports.test.mjs'):
    add('cloud/'+name)
add('docs/P12_VI.md')
add('cloud/staging.toml')
for migration in Path('cloud/migrations').glob('*.sql'):
    add(migration)
for op in Path('ops').glob('*.mjs'):
    add(op)
for workflow in Path('.github/workflows').glob('*.yml'):
    add(workflow)
for path in ['.gitattributes','.gitignore','docs/CICD_VI.md']:
    add(path)
for p in Path('src').rglob('*'):
    if p.is_file() and p.name!='gait.test.ts' and (p.suffix in ('.ts','.css') or p.name in ('footwork.json','strokes.json')):
        add(p)
for p in Path('server').glob('*.mjs'):
    add(p)
for name in ('duel','underhand','training','mirror','racket-page','live','coach','coach-video'):
    add('e2e/'+name+'.spec.ts')
add('e2e/onnx-fixture.ts')
for script in ('workflow','vision_data','pilot','evaluate_pilot','five','duel','export_five','source_weights'):
    add('scripts/racket/'+script+'.py')
add('scripts/racket/requirements.txt')
for name in sys.argv[1:]+['models/racket/racket.onnx','models/racket/racket.json','RacketVision-LICENSE.txt']:
    add(site/name,'public/'+name)
for p in site.glob('*-LICENSE.txt'):
    add(p,'public/'+p.name)
add(site/'AGPL-3.0.txt','LICENSE')
add(site/'COPYRIGHT.txt','COPYRIGHT.txt')
add('scripts/OPEN_SOURCE.md','README.md')
for name,digest in [('pose.json','0ba741d96689e0f650cc7003c6015369cfdf9a738955bd5c2591d3669ae322c2'),
                    ('pose.npz','a5926a9d66940954c4a3890de08f6c81a98a2e4419026949c00e6e6031f77866')]:
    if hashlib.sha256((training/name).read_bytes()).hexdigest()!=digest:
        raise ValueError('Review source weights')
    add(training/name,'training/'+name)
with ZipFile(archive,'w',compression=ZIP_DEFLATED,compresslevel=6) as out:
    for name,p in sorted(files.items()):
        out.write(p,name)
with ZipFile(archive) as z:
    if z.testzip() or len(z.namelist())!=len(files) or archive.stat().st_size >= 100*1024**2:
        raise ValueError('Check source archive')
print(len(files),'files in matching source archive',archive.stat().st_size,'bytes')
