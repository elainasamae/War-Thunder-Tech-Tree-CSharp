"""Restore a daily database archive into a disposable, local-only Windows MySQL instance."""
from datetime import date
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
import uuid
from backup_access import control

history = Path(r'E:\bak\WTWIKI-daily')
day = date.fromisoformat(sys.argv[1]).isoformat()
report_path = history/'daily'/(day+'.json')
ROOT = (history if history.is_dir() else Path(tempfile.gettempdir())).resolve(strict=True)

mysqld = Path(shutil.which('mysqld.exe')).resolve(strict=True)
mysql = mysqld.with_name('mysql.exe')
flags = {'creationflags':subprocess.CREATE_NO_WINDOW}
with tempfile.TemporaryDirectory(prefix='.restore-',dir=ROOT) as tmp:
    work = Path(tmp).resolve(strict=True)
    if work.parent != ROOT or not work.name.startswith('.restore-'):
        raise ValueError('Unsafe restore directory')
    if report_path.is_file():
        record = json.loads(report_path.read_bytes())['data']['database']
        archive = (history/record['file']).resolve(strict=True)
        if archive.parent != history/'packages':
            raise ValueError('Archive must be in the verified backup folder')
    else:
        record = json.loads(subprocess.check_output(control('database-receipt '+day)))['data']['database']
        archive = work/'database.tar.gz'
        with archive.open('xb') as output:
            subprocess.run(control('database '+day),stdout=output,check=True)
    with archive.open('rb') as stream:
        if archive.stat().st_size!=record['bytes'] or hashlib.file_digest(stream,'sha256').hexdigest()!=record['sha256']:
            raise ValueError('Database archive checksum mismatch')
    data = work/'mysql'
    pipe = 'WTWIKI_RESTORE_'+uuid.uuid4().hex
    server_args=[str(mysqld),'--no-defaults','--basedir='+str(mysqld.parent.parent),'--datadir='+str(data)]
    subprocess.run([*server_args,'--initialize-insecure'],cwd=work,stdout=subprocess.DEVNULL,
                   stderr=subprocess.PIPE,check=True,timeout=150,**flags)
    server=subprocess.Popen([*server_args,'--skip-networking','--enable-named-pipe','--socket='+pipe,
                            '--mysqlx=OFF','--skip-log-bin','--event-scheduler=OFF','--innodb-flush-log-at-trx-commit=2'],cwd=work,
                            stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,**flags)
    client=[str(mysql),'--no-defaults','--protocol=PIPE','--socket='+pipe,'-uroot','--batch','--skip-column-names',
            '--binary-mode','--default-character-set=utf8mb4','--max-allowed-packet=256M']
    try:
        for _ in range(100):
            target=subprocess.run([*client,'-e','SELECT @@datadir'],capture_output=True,**flags)
            if target.returncode==0:
                break
            if server.poll() is not None:
                raise RuntimeError('Isolated database failed to start')
            time.sleep(.3)
        else:
            raise TimeoutError('Isolated database did not become ready')
        if Path(target.stdout.decode().strip()).resolve()!=data:
            raise RuntimeError('Refusing to restore outside the disposable instance')
        with tarfile.open(archive,'r:gz') as tar, (work/'import-errors.log').open('wb') as errors:
            with subprocess.Popen(client,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=errors,**flags) as loader:
                try:
                    loader.stdin.write(b'SET autocommit=0;\n')
                    shutil.copyfileobj(tar.extractfile('database/wt_accounts.sql'),loader.stdin,1024*1024)
                    loader.stdin.write(b'\nCOMMIT;\n')
                except BrokenPipeError:
                    pass
                finally:
                    try:
                        loader.stdin.close()
                    except BrokenPipeError:
                        pass
                if loader.wait(timeout=600):
                    errors.flush()
                    import re
                    error=(work/'import-errors.log').read_text(errors='replace')
                    brief=re.search(r'ERROR[^:\n]+(?:: [^\'"`\n]{0,110})?',error)
                    raise RuntimeError('Database import failed: '+(brief[0] if brief else 'client exited'))
        verified={}
        for name,expected in record['tableRows'].items():
            if not all(c.isalnum() or c=='_' for c in name):
                raise ValueError('Unexpected table name')
            actual=int(subprocess.check_output([*client,'-e','SELECT COUNT(*) FROM wt_accounts.`'+name+'`'],**flags))
            if actual!=expected:
                raise RuntimeError('Restored row count differs for '+name)
            verified[name]=actual
        print(json.dumps({'restoredTables':len(verified),'replayBattles':verified['replay_battles'],
                          'monthlyWinrateRows':verified['winrate_monthly'],'archiveSha256':record['sha256']}))
    finally:
        if server.poll() is None:
            subprocess.run([*client,'-e','SHUTDOWN'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=20,**flags)
            try:
                server.wait(timeout=30)
            except subprocess.TimeoutExpired:
                server.kill()
                server.wait()
