"""Allow only named WTWIKI exports. SSH passes the request in SSH_ORIGINAL_COMMAND."""
import os
from pathlib import Path
import re
import runpy
import sys

here = Path(__file__).resolve().parent
if len(sys.argv) == 3 and sys.argv[1] == '--local-worker':
    roles = {'worker', 'worker-data'}
    request = sys.argv[2]
elif len(sys.argv) == 1:
    roles = {'main', 'game-data', 'site-data', 'database'}
    request = os.environ.get('SSH_ORIGINAL_COMMAND', '')
    if request == 'wtwiki-mysql-dump':
        runpy.run_path(str(here/'mysql-archive.py'))['export_sql']()
        sys.exit(0)
else:
    sys.exit(2)
match = re.fullmatch(r'wtwiki-snapshot ([a-z-]+)(?: ([0-9a-f]{64}))?', request)
if not match or match[1] not in roles:
    sys.exit(2)
role, known = match.groups()
if role in ('main', 'worker'):
    if known:
        sys.exit(2)
    runpy.run_path(str(here/'site-snapshot.py'))['run'](role)
else:
    runpy.run_path(str(here/'data-snapshot.py'))['run'](role, known or '')
