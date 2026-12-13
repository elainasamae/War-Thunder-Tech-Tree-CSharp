"""Collect deployed WTWIKI programs. Runs via SSH. Only named code inputs are read."""
import fcntl
import gzip
import hashlib
import io
import json
from pathlib import Path
import re
import shlex
import sys
import tarfile


def frontend():
    current = Path('/var/www/war-thunder-tech-tree/current').resolve(strict=True)
    if current.parent != Path('/var/www/war-thunder-tech-tree/releases'):
        raise ValueError('Unexpected current release')
    assets = current / 'assets'
    # Start at the live page entries, following Vite static and dynamic chunk names.
    # Older releases' hashed bundles can also exist in assets/.
    entries = [current / 'index.html', *current.glob('*/index.html'), *current.glob('*/*/index.html')]
    for required in ('tree','map','market','replays','winrates','account','player','missiles','missiles/3d','gamedata','models','penetration','blacklist'):
        if current / required / 'index.html' not in entries:
            raise ValueError('Missing page entry: '+required)
    extensions = {'.js','.css','.mjs','.woff','.woff2','.svg','.wasm','.png','.webp','.ttf','.ico'}
    available = {p.name:p for p in assets.iterdir() if p.is_file() and p.suffix in extensions}
    visited = set()
    pending = entries[:]
    while pending:
        path = pending.pop()
        if path in visited:
            continue
        visited.add(path)
        if path.suffix in {'.html','.js','.css','.mjs'}:
            content = path.read_text(encoding='utf-8')
            for name in re.findall(r'[\w.-]+\.(?:m?js|css|woff2?|svg|wasm|png|webp|ttf|ico)\b',content):
                if name in available and available[name] not in visited:
                    pending.append(available[name])
    visited.update(current.glob('licenses/*.txt'))
    for name in ['legacy-redirect.js','favicon.svg','robots.txt','sitemap.xml','THIRD_PARTY_NOTICES.md','LICENSE','downloads/replay-sync.zip']:
        visited.add(current / name)
    return {('site/'+p.relative_to(current).as_posix()):p for p in visited}


def unit_template(path):
    lines = []
    for line in path.read_text().splitlines():
        if line.lstrip().startswith('Environment='):
            for assignment in shlex.split(line.split('=',1)[1]):
                name = assignment.partition('=')[0]
                if not re.fullmatch(r'[A-Za-z_][A-Za-z_0-9]*',name):
                    raise ValueError('Unexpected service environment format')
                lines.append(f'# Set {name} from the target host environment.')
        else:
            lines.append(line)
    return ('\n'.join(lines)+'\n').encode()


def collect(role):
    files = {}
    def add(p):
        files['host/'+str(p).lstrip('/')] = p
    if role == 'main':
        files.update(frontend())
        for folder in ('wt-accounts','wt-accounts/app','wt-accounts/schema','wt-api-keys','wt-changelog',
                       'wt-squadrons','wt-datamine-update/tools','wt-download-routing'):
            base = Path('/opt') / folder
            if not base.is_dir():
                raise FileNotFoundError(base)
            for p in base.iterdir():
                if p.is_file() and (p.suffix in {'.mjs','.js','.ts','.py','.sh'} or p.name in {'package.json','package-lock.json'} or p.name.endswith('schema.sql')):
                    add(p)
        for p in Path('/opt/wt-accounts/fonts').iterdir():
            if p.suffix in {'.otf','.woff2','.ttf'}:
                add(p)
        add(Path('/opt/wt-datamine-update/node_modules/.package-lock.json'))
        for name in ('wt-mysql-backup','wt-prune-releases'):
            add(Path('/usr/local/sbin')/name)
        nginx = Path('/etc/nginx/sites-available/wtwiki')
        # Credentials supplied directly in any auth header must be reconfigured.
        text = re.sub(r'(?im)^(\s*proxy_set_header\s+(?:authorization|x-api-key|cookie)\s+)(?!\$)[^;]+;',r'\1"<set-on-target>";',nginx.read_text())
        files['templates/nginx/wtwiki.conf']=text.encode()
        for name in ('/etc/haproxy/wtwiki-http3.cfg', '/etc/systemd/system/haproxy.service.d/wtwiki.conf',
                     '/etc/letsencrypt/renewal-hooks/deploy/50-wtwiki-http3',
                     '/etc/apt/keyrings/wtwiki-haproxy.gpg', '/etc/apt/sources.list.d/wtwiki-haproxy.sources',
                     '/etc/apt/preferences.d/wtwiki-haproxy'):
            if Path(name).is_file():
                add(Path(name))
    elif role == 'worker':
        for name in ('wt-replay-worker/replay-worker.mjs','wt-download-proxy/connect-proxy.mjs','wt-download-proxy/policy.mjs'):
            add(Path('/opt')/name)
    else:
        raise ValueError('Unknown host role')
    model_programs = {
        'main': ('/usr/local/libexec/wtwiki-models/publish-models.py','/usr/local/libexec/wtwiki-models/publish-vehicle-data.py',
                 '/etc/nginx/conf.d/wtwiki-vehicle-map.conf','/etc/nginx/wtwiki-model-routes/vehicle-location.conf',
                 '/etc/nginx/conf.d/wtwiki-model-map.conf','/etc/nginx/wtwiki-model-routes/model-location.conf'),
        'worker': ('/usr/local/libexec/wtwiki-models/model-store.py','/etc/nginx/wtwiki-model-origin.conf'),
    }
    for name in model_programs[role]:
        if Path(name).is_file():
            add(Path(name))
    systemd = Path('/etc/systemd/system')
    for pattern in ('wt-*.service','wt-*.timer','wt-*.service.d/*.conf','wt-*.timer.d/*.conf','wtwiki-model-*.service'):
        for path in systemd.glob(pattern):
            files['templates/systemd/'+path.relative_to(systemd).as_posix()] = unit_template(path)
    return files


def write(role):
    items = collect(role)
    manifest = {}
    with gzip.GzipFile(filename='',fileobj=sys.stdout.buffer,mode='wb',mtime=0,compresslevel=4) as packed:
        with tarfile.open(fileobj=packed,mode='w|') as tar:
            def include(name, body, mode=0o644):
                entry = tarfile.TarInfo(name)
                entry.mode, entry.size = mode,len(body)
                tar.addfile(entry,io.BytesIO(body))
            for name, source in sorted(items.items()):
                if isinstance(source,Path):
                    if source.is_symlink() or not source.is_file():
                        raise ValueError('Unexpected backup entry: '+name)
                    body,mode = source.read_bytes(), source.stat().st_mode & 0o777
                else:
                    body,mode = source,0o644
                manifest[name]=hashlib.sha256(body).hexdigest()
                include(name,body,mode)
            report = {'role':role,'files':manifest}
            if role=='main':
                report['release'] = Path('/var/www/war-thunder-tech-tree/current').resolve(strict=True).name
            include('manifest.json',json.dumps(report,sort_keys=True).encode())


def run(role):
    if role=='main':
        with open('/run/wt-release.lock','r') as lock:
            fcntl.flock(lock,fcntl.LOCK_SH)
            write(role)
    else:
        write(role)
