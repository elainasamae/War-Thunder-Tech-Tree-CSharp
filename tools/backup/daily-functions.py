"""Back up the deployed WTWIKI programs and service configurations."""
import concurrent.futures
import gzip
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import subprocess
import sys
import tarfile
import tempfile
import time
from backup_retention import FUNCTION_ROLES, FUNCTION_SCOPE, SERVER_ROOT, paris_time, prune

from backup_access import control, source_command
ROOT = SERVER_ROOT
SOURCE = Path(__file__).with_name('snapshot-dispatch.py')


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()


def verify(path, role):
    entries = {}
    manifest = None
    details = {}
    with gzip.open(path,'rb') as raw:
        with tarfile.open(fileobj=raw,mode='r|') as tar:
            for member in tar:
                name = PurePosixPath(member.name)
                if (not member.isfile() or name.is_absolute() or '..' in name.parts or
                    member.name in entries or
                    name.suffix.lower() in {'.pem','.key','.env','.wrpl'} or
                    (name.suffix.lower() == '.sql' and not member.name.endswith('schema.sql')) or
                    any(member.name.startswith(prefix) for prefix in (
                        'database/','host/var/lib/','site/datamine/','site/shot/','site/vehicle-details/',
                        'site/custom-loadouts/','site/maps/'))):
                    raise ValueError('Unexpected archive entry')
                source = tar.extractfile(member)
                if member.name=='manifest.json':
                    if manifest is not None:
                        raise ValueError('Duplicate manifest')
                    manifest=json.load(source)
                else:
                    entries[member.name]=hashlib.file_digest(source,'sha256').hexdigest()
        # Consume the gzip trailer even if tar stopped at its own end marker.
        while raw.read(1024*1024):
            pass
    if not manifest or manifest['role']!=role or manifest['files']!=entries:
        raise ValueError('Backup does not match source manifest')
    required = {'main':{'site/index.html','site/downloads/replay-sync.zip','host/opt/wt-accounts/app/site-server.mjs',
                        'host/opt/wt-accounts/app/server.mjs','host/opt/wt-datamine-update/tools/datamine-auto-update.mjs'},
                'worker':{'host/opt/wt-replay-worker/replay-worker.mjs','host/opt/wt-download-proxy/connect-proxy.mjs'}}
    if not required[role].issubset(entries):
        raise ValueError('Required program missing')
    if 'release' in manifest:
        details['release']=manifest['release']
    return {'files':len(entries), **details}


def backup(role):
    request = 'wtwiki-snapshot ' + role
    if role == 'worker':
        command = [sys.executable, '-I', str(SOURCE), '--local-worker', request]
    else:
        command = source_command(request)
    for attempt in range(3):
        with tempfile.NamedTemporaryFile(dir=ROOT/'packages',suffix='.partial',delete=False) as output:
            path=Path(output.name)
        try:
            with path.open('wb') as output:
                outcome=subprocess.run(command,stdin=subprocess.DEVNULL,stdout=output,stderr=subprocess.PIPE,timeout=2700)
                if outcome.returncode:
                    raise subprocess.CalledProcessError(outcome.returncode,command,stderr=outcome.stderr)
            value=digest(path)
            checked=verify(path,role)
            name=f'{role}-{value}.tar.gz'
            final=ROOT/'packages'/name
            if not final.exists() or digest(final)!=value:
                os.replace(path,final)
            return {'file':'packages/'+name,'sha256':value,'bytes':final.stat().st_size,**checked}
        except (subprocess.CalledProcessError,subprocess.TimeoutExpired) as error:
            if attempt==2:
                if getattr(error,'stderr',None):
                    print(error.stderr.decode('utf8','replace')[-1500:],file=sys.stderr)
                raise
            time.sleep(10*(attempt+1))
        finally:
            path.unlink(missing_ok=True)


def main():
    if os.name == 'nt':
        requests = {(): 'run', ('--prune-verified',): 'verify'}
        args = tuple(sys.argv[1:])
        if args not in requests:
            raise ValueError('Unexpected backup argument')
        subprocess.run(control(requests[args]), check=True)
        return
    import fcntl
    os.umask(0o077)
    if ROOT.resolve(strict=True) != ROOT or not ROOT.is_dir():
        raise RuntimeError('Backup destination unavailable')
    if not ROOT.parent.is_mount() or ROOT.stat().st_dev != Path('/dev/disk/by-id/google-model-data-disk').stat().st_rdev:
        raise RuntimeError('Backup data disk is not mounted')
    (ROOT/'packages').mkdir(exist_ok=True)
    (ROOT/'daily').mkdir(exist_ok=True)
    with (ROOT/'backup.lock').open('a+b') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        stamp = paris_time()
        if sys.argv[1:] == ['--prune-verified']:
            print(json.dumps(prune(ROOT, stamp.date(), verify_newest=True)))
            return
        if sys.argv[1:]:
            raise ValueError('Unexpected backup argument')
        receipt = ROOT/'daily'/(stamp.date().isoformat()+'.json')
        previous = None
        if receipt.exists():
            previous = json.loads(receipt.read_bytes())
        if previous and previous.get('scope') == FUNCTION_SCOPE:
            try:
                result = prune(ROOT, stamp.date(), verify_newest=True)
            except (ValueError, KeyError, FileNotFoundError) as error:
                print('Rechecking backup sources after verification failed:', error, file=sys.stderr)
            else:
                print(json.dumps(result))
                print(receipt.read_text())
                return
        with concurrent.futures.ThreadPoolExecutor(max_workers=len(FUNCTION_ROLES)) as pool:
            jobs={role:pool.submit(backup,role) for role in FUNCTION_ROLES}
            results={role:job.result() for role,job in jobs.items()}
        report={'started':stamp.isoformat(),'verifiedAt':paris_time().isoformat(),
                'scope':FUNCTION_SCOPE,'servers':results}
        if previous and previous.get('data'):
            legacy = receipt.with_suffix('.legacy.json')
            if not legacy.exists():
                os.link(receipt, legacy)
        tmp=receipt.with_suffix('.partial')
        tmp.write_text(json.dumps(report,indent=2),encoding='utf8')
        os.replace(tmp,receipt)
        print(json.dumps(prune(ROOT,stamp.date())))
        print(json.dumps(report))


if __name__=='__main__':
    main()
