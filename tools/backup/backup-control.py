"""Entry point for the operator's restricted SSH key on the backup server."""
from datetime import date, datetime
import fcntl
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
from zoneinfo import ZoneInfo

root = Path('/srv/model-data/wtwiki-backups')
if not root.parent.is_mount() or root.resolve(strict=True) != root:
    sys.exit('Backup disk unavailable')
request = os.environ.get('SSH_ORIGINAL_COMMAND', '')
if request == 'wtwiki-daily verify':
    runner = Path(__file__).with_name('daily-functions.py')
    sys.exit(subprocess.run([sys.executable, '-Es', str(runner), '--prune-verified']).returncode)
if request == 'wtwiki-daily run':
    day = datetime.now(ZoneInfo('Europe/Paris')).date().isoformat()
    subprocess.run(['systemctl', 'start', 'wtwiki-daily-backup.service'], check=True)
    request = 'wtwiki-daily receipt ' + day
match = re.fullmatch(r'wtwiki-daily (receipt|database-receipt|database) (\d{4}-\d{2}-\d{2})', request)
if not match:
    sys.exit(2)
action, day = match.groups()
with (root/'backup.lock').open('rb') as lock:
    fcntl.flock(lock, fcntl.LOCK_SH)
    day = date.fromisoformat(day).isoformat()
    receipt = root/'daily'/(day+'.json')
    if receipt.resolve(strict=True) != receipt:
        sys.exit('Unexpected receipt path')
    body = receipt.read_bytes()
    if action == 'receipt':
        sys.stdout.buffer.write(body)
    else:
        if 'database' not in json.loads(body).get('data', {}):
            legacy = receipt.with_suffix('.legacy.json')
            if not legacy.is_file() or legacy.resolve(strict=True) != legacy:
                sys.exit('No database backup was captured for '+day)
            body = legacy.read_bytes()
        record = json.loads(body).get('data', {}).get('database')
        if not record:
            sys.exit('No database backup was captured for '+day)
        if action == 'database-receipt':
            sys.stdout.buffer.write(body)
            sys.exit(0)
        sha = record['sha256']
        if not re.fullmatch('[a-f0-9]{64}',sha) or record['file'] != f'packages/database-{sha}.tar.gz':
            sys.exit('Invalid database reference')
        archive = root/record['file']
        if archive.resolve(strict=True) != archive or archive.stat().st_size != record['bytes']:
            sys.exit('Invalid database archive')
        with archive.open('rb') as source:
            shutil.copyfileobj(source, sys.stdout.buffer, length=1024*1024)
