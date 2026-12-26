"""Publish a WTWIKI release's model overlay before switching the website."""
import ctypes
from contextlib import nullcontext
import gzip
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.error
import urllib.request

releases=Path('/var/www/war-thunder-tech-tree/releases')
refs=Path('/var/lib/wtwiki-model-refs')
marker='.wtwiki-model-set'
ssh=['ssh','-F','/dev/null','-T','-o','BatchMode=yes','-o','IdentitiesOnly=yes','-o','StrictHostKeyChecking=yes',
     '-o','UserKnownHostsFile=/etc/wtwiki-models/known_hosts','-o','ConnectTimeout=15',
     '-o','ServerAliveInterval=20','-o','ServerAliveCountMax=4','-i','/etc/wtwiki-models/publish_ed25519',
     os.environ['WTWIKI_MODELS_SSH_TARGET']]


def reference(folder):
    link=folder/marker
    if not link.is_symlink():
        if link.exists():
            raise ValueError('Invalid model reference')
        return None
    p=link.resolve(strict=True)
    if p.parent!=refs or not re.fullmatch('[0-9a-f]{64}',p.name):
        raise ValueError('Invalid model reference')
    return p.name


def publish(folder):
    base=reference(folder)
    sources={}
    files={}
    for path in sorted(folder.rglob('*')):
        if path==folder/marker:
            continue
        if path.is_symlink() or path.resolve()!=path:
            raise ValueError('Unexpected link in model data')
        if path.is_dir():
            continue
        if not path.is_file():
            raise ValueError('Model file is not regular')
        with path.open('rb') as inp:
            digest=hashlib.file_digest(inp,'sha256').hexdigest()
        files[path.relative_to(folder).as_posix()]=digest
        sources[digest]=path
    if not files and base:
        req=urllib.request.Request(f'http://127.0.0.1:18443/{base}/shot/targets.json',method='HEAD')
        with urllib.request.urlopen(req,timeout=30) as resp:
            if resp.headers.get('X-WTWIKI-Model-Origin')!='34':
                raise RuntimeError('Model origin verification failed')
        return base
    return upload(files,sources,base)


def upload(files,sources,base=None,prefix=''):
    request=json.dumps({'base':base,'files':files}).encode()
    missing=json.loads(subprocess.check_output(ssh+[prefix+'missing'],input=request))
    if missing:
        with subprocess.Popen(ssh+[prefix+'ingest'],stdin=subprocess.PIPE) as worker:
            try:
                compression=gzip.GzipFile(fileobj=worker.stdin,mode='wb',compresslevel=1) if prefix else nullcontext(worker.stdin)
                with compression as stream, tarfile.open(fileobj=stream,mode='w|',bufsize=1024*1024) as tar:
                    for digest in missing:
                        path=sources[digest]
                        info=tarfile.TarInfo(digest)
                        info.size=path.stat().st_size
                        with path.open('rb') as inp:
                            tar.addfile(info,inp)
            finally:
                worker.stdin.close()
            if worker.wait():
                raise RuntimeError('Model upload failed')
    revision=subprocess.check_output(ssh+[prefix+'commit'],input=request,text=False).decode().strip()
    if not re.fullmatch('[0-9a-f]{64}',revision):
        raise ValueError('Invalid published revision')
    return revision


def mark(folder,revision):
    target=refs/revision
    target.mkdir(exist_ok=True,mode=0o755)
    with tempfile.TemporaryDirectory(dir=folder.parent,prefix='.model-ref-') as tmp:
        link=Path(tmp)/'ref'
        link.symlink_to(target)
        os.replace(link,folder/marker)


def retire(folder,revision):
    if not any(p.name!=marker for p in folder.iterdir()):
        return
    # Exchange directories atomically: readers always see a valid snapshot reference.
    stage=Path(tempfile.mkdtemp(dir=folder.parent,prefix='.published-models-'))
    stage.chmod(0o755)
    try:
        (stage/marker).symlink_to(refs/revision)
        swap=ctypes.CDLL(None,use_errno=True).renameat2
        if swap(-100,bytes(stage),-100,bytes(folder),2)!=0:
            raise OSError(ctypes.get_errno(),'Model directory exchange failed')
    finally:
        shutil.rmtree(stage)


def main():
    command=sys.argv[1]
    release=Path(sys.argv[2]).resolve(strict=True)
    if release.parent!=releases:
        raise ValueError('Unexpected release location')
    folder=release/'shot'
    if folder.resolve(strict=True)!=folder:
        raise ValueError('Unexpected model directory')
    if command=='seed':
        revision=reference(folder)
        if not revision:
            raise ValueError('Missing model reference')
        out=Path(sys.argv[3])/'shot'
        out.mkdir(exist_ok=True,parents=True)
        for name in ('targets.json','attackers.json','damage-model.json','geometry/index.json',
                     'rollback-20261111/targets.json','rollback-20261111/attackers.json',
                     'rollback-20261111/damage-model.json','rollback-20261111/geometry/index.json'):
            dest=out/name
            dest.parent.mkdir(exist_ok=True,parents=True)
            try:
                with urllib.request.urlopen(f'http://127.0.0.1:18443/{revision}/shot/{name}',timeout=90) as src:
                    dest.write_bytes(src.read())
            except urllib.error.HTTPError as err:
                if err.code!=404 or name in ('targets.json','attackers.json','damage-model.json'):
                    raise
        return
    if command not in ('mark','publish'):
        raise ValueError('Unknown publish operation')
    revision=publish(folder)
    mark(folder,revision)
    if command=='publish':
        retire(folder,revision)
    print(revision,flush=True)


if __name__=='__main__':
    main()
