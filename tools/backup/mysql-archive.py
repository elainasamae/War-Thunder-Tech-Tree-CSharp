"""Standalone SQL dumps retained alongside the seven-day WTWIKI backups."""
from datetime import datetime
import fcntl
import gzip
import os
from pathlib import Path
import re
import subprocess
import tempfile
from zoneinfo import ZoneInfo


def export_sql():
    query = ("SELECT schema_name FROM information_schema.schemata WHERE schema_name "
             "NOT IN ('mysql','sys','information_schema','performance_schema') ORDER BY schema_name")
    names = subprocess.check_output(['mysql','--no-defaults','-uroot','-NB','-e',query],text=True).splitlines()
    if 'wt_accounts' not in names or any(name.startswith('-') for name in names):
        raise ValueError('Unexpected database inventory')
    command = ['mysqldump','--no-defaults','-uroot','--single-transaction','--quick','--routines',
               '--events','--triggers','--hex-blob','--set-gtid-purged=OFF','--no-tablespaces','--databases',*names]
    with subprocess.Popen(command,stdout=subprocess.PIPE) as dump:
        try:
            subprocess.run(['gzip','-6','-c'],stdin=dump.stdout,check=True)
        finally:
            dump.stdout.close()
        if dump.wait():
            raise RuntimeError('mysqldump failed')


def verify(path):
    # Reading to EOF also verifies the gzip checksum and trailer.
    last = b''
    saw_database = False
    with gzip.open(path,'rb') as data:
        for line in data:
            if line.startswith(b'USE `wt_accounts`'):
                saw_database = True
            if line.strip():
                last = line
    if not saw_database or not last.startswith(b'-- Dump completed'):
        raise ValueError('Incomplete MySQL dump')


def capture():
    from backup_access import source_command
    os.umask(0o077)
    mount = Path('/srv/model-data')
    if not mount.is_mount() or mount.stat().st_dev != Path('/dev/disk/by-id/google-model-data-disk').stat().st_rdev:
        raise RuntimeError('Backup data disk unavailable')
    root = mount/'wtwiki-backups'/'mysql'
    root.mkdir(mode=0o700,exist_ok=True)
    if root.resolve(strict=True) != root:
        raise ValueError('Unexpected MySQL backup path')
    with (root/'backup.lock').open('a+b') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX)
        stamp = datetime.now(ZoneInfo('Europe/Paris'))
        today = sorted(root.glob(stamp.strftime('wt-mysql-%Y%m%d-??????.sql.gz')))
        if today:
            verify(today[-1])
        else:
            final = root/stamp.strftime('wt-mysql-%Y%m%d-%H%M%S.sql.gz')
            with tempfile.NamedTemporaryFile(dir=root,delete=False,suffix='.partial') as stream:
                partial = Path(stream.name)
            try:
                with partial.open('wb') as stream:
                    subprocess.run(source_command('wtwiki-mysql-dump'),stdin=subprocess.DEVNULL,
                                   stdout=stream,check=True,timeout=2700)
                    stream.flush()
                    os.fsync(stream.fileno())
                verify(partial)
                os.replace(partial,final)
            finally:
                partial.unlink(missing_ok=True)
        dumps = sorted(p for p in root.iterdir() if re.fullmatch(r'wt-mysql-\d{8}-\d{6}\.sql\.gz',p.name))
        for path in dumps[:-14]:
            if path.resolve(strict=True) != path or not path.is_file():
                raise ValueError('Unexpected dump path')
            path.unlink()
        print('Verified',dumps[-1].name,dumps[-1].stat().st_size,'bytes')


if __name__ == '__main__':
    capture()
