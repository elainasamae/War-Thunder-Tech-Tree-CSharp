"""Prune WTWIKI backups by Paris calendar date, preserving shared package references."""
from datetime import date, datetime, timedelta, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError


SERVER_ROOT = Path('/srv/model-data/wtwiki-backups')
FUNCTION_ROLES = ('main', 'worker')
FUNCTION_SCOPE = 'WTWIKI website and replay-worker programs and service configurations'


def paris_time(instant=None):
    instant = instant or datetime.now(timezone.utc)
    try:
        return instant.astimezone(ZoneInfo('Europe/Paris'))
    except ZoneInfoNotFoundError:
        # Standard Windows Python may have no IANA tzdata installed.
        epoch = int(instant.timestamp())
        command = ("[TimeZoneInfo]::ConvertTimeBySystemTimeZoneId("
                   f"[DateTimeOffset]::FromUnixTimeSeconds({epoch}),'Romance Standard Time').ToString('o')")
        return datetime.fromisoformat(subprocess.check_output(
            ['powershell.exe','-NoProfile','-NonInteractive','-Command',command],text=True).strip())


def checked(path, parent):
    if path.resolve(strict=True) != path or path.parent != parent:
        raise ValueError('Unexpected backup location: '+str(path))
    if getattr(path.lstat(),'st_file_attributes',0) & getattr(stat,'FILE_ATTRIBUTE_REPARSE_POINT',0):
        raise ValueError('Refusing redirected backup path: '+str(path))
    return path


def legacy_day(name):
    match = re.fullmatch(r'WTWIKI-v\d+-(?:[a-z]+-)*(\d{8})(?:T(\d{6})Z)?',name)
    if not match:
        return None
    day, clock = match.groups()
    if clock:
        stamp = datetime.strptime(day+clock,'%Y%m%d%H%M%S').replace(tzinfo=timezone.utc)
        return paris_time(stamp).date()
    return datetime.strptime(day,'%Y%m%d').date()


def prune(root,today,*,verify_newest=False):
    legacy_root = Path(r'E:\bak\WTWIKI-daily')
    if root not in (legacy_root, SERVER_ROOT) or root.resolve(strict=True)!=root:
        raise ValueError('Unexpected backup root')
    daily=checked(root/'daily',root)
    packages=checked(root/'packages',root)
    cutoff = today - timedelta(days=6)
    expires, keep, legacy = [], set(), []
    current = False
    functions = set(FUNCTION_ROLES)
    roles = functions | {'game-data','database','site-data','worker-data'}
    receipts = [*daily.glob('????-??-??.json'), *daily.glob('????-??-??.legacy.json')]
    for path in sorted(receipts):
        checked(path,daily)
        day=date.fromisoformat(path.name.split('.', 1)[0])
        if day < cutoff:
            expires.append(path)
            continue
        report=json.loads(path.read_bytes())
        entries={**report['servers'],**report.get('data',{})}
        if not functions.issubset(entries) or not entries.keys()<=roles:
            raise ValueError('Unrecognized daily receipt: '+path.name)
        today_functions = (day == today and path.suffixes == ['.json'] and
                           report.get('scope') == FUNCTION_SCOPE and set(entries) == functions and
                           bool(report.get('verifiedAt')))
        for role, record in entries.items():
            sha=record['sha256']
            if not re.fullmatch('[a-f0-9]{64}',sha):
                raise ValueError('Invalid package hash')
            filename=f'{role}-{sha}.tar.gz'
            if record['file']!='packages/'+filename:
                raise ValueError('Invalid package reference')
            package=checked(packages/filename,packages)
            if package.stat().st_size!=record['bytes']:
                raise ValueError('Referenced package size differs')
            if verify_newest and today_functions:
                with package.open('rb') as stream:
                    if hashlib.file_digest(stream,'sha256').hexdigest()!=sha:
                        raise ValueError('Newest package checksum differs')
            keep.add(filename)
        if today_functions:
            current=True
    if not current:
        raise ValueError('A complete verified backup for today is required before pruning')

    for path in (root.parent.iterdir() if root == legacy_root else ()):
        day=legacy_day(path.name)
        if day is not None and day < cutoff:
            checked(path,root.parent)
            if not path.is_dir():
                raise ValueError('Expected a dated WTWIKI backup directory')
            size=0
            for directory, folders, files in os.walk(path,followlinks=False):
                parent=Path(directory)
                for name in folders+files:
                    item=checked(parent/name,parent)
                    if item.is_file():
                        size+=item.stat().st_size
            legacy.append((path,size))
    package_name=r'(?:main|worker|game-data|database|site-data|worker-data)-[0-9a-f]{64}\.tar\.gz'
    orphans=[checked(p,packages) for p in packages.iterdir()
             if p.name not in keep and re.fullmatch(package_name,p.name)]
    expired_dumps = []
    if root == SERVER_ROOT and (root/'mysql').exists():
        dumps = checked(root/'mysql', root)
        for path in dumps.iterdir():
            match = re.fullmatch(r'wt-mysql-(\d{8})-\d{6}\.sql\.gz', path.name)
            if match and datetime.strptime(match[1], '%Y%m%d').date() < cutoff:
                expired_dumps.append(checked(path, dumps))
    expired_files = [*expires, *orphans, *expired_dumps]
    total=sum(p.stat().st_size for p in expired_files)+sum(size for _,size in legacy)
    for path in expired_files:
        path.unlink()
    for path,_ in legacy:
        shutil.rmtree(path)
    return {'keepFrom':cutoff.isoformat(),'expiredReceipts':len(expires),'unreferencedPackages':len(orphans),
            'expiredMysqlDumps':len(expired_dumps),
            'expiredLegacyFolders':[p.name for p,_ in legacy], 'removedBytes':total}
