import os
"""Pinned SSH connections used by the WTWIKI backups."""
from pathlib import Path


def source_command(request):
    return ['ssh', '-T', '-F', '/dev/null', '-o', 'BatchMode=yes', '-o', 'IdentitiesOnly=yes',
            '-o', 'StrictHostKeyChecking=yes', '-o', 'UserKnownHostsFile=/etc/wtwiki-backup/known_hosts',
            '-o', 'ConnectTimeout=15', '-o', 'ServerAliveInterval=30', '-o', 'ServerAliveCountMax=4',
            '-i', '/etc/wtwiki-backup/source_ed25519', 'root@wtwiki.pw', request]


def control(request):
    return ['ssh', '-T', '-o', 'BatchMode=yes', '-o', 'IdentitiesOnly=yes',
            '-o', 'StrictHostKeyChecking=yes', '-o', 'ConnectTimeout=15',
            '-o', 'ServerAliveInterval=30', '-o', 'ServerAliveCountMax=4',
            '-i', str(Path.home()/'.ssh/wtwiki_daily_34_ed25519'),
            os.environ['WTWIKI_BACKUP_SSH_TARGET'], 'wtwiki-daily ' + request]
