"""Build the relay and its standalone widget together, using the site's assets."""
import base64
import json
import re
import sys
from pathlib import Path

here = Path(__file__).resolve().parent
source = here.parents[1]/'src/datamine'
def parse(filename, const):
    src = (source/filename).read_text('utf8').split('const ' + const + ':')[1].split('};')[0]
    return dict(re.findall(r"""['"]?([\w-]+)['"]?\s*:\s*'([^']+)'""", src))
labels = {**parse('translations.ts', 'extraFieldNames'), **parse('core.ts', 'fieldNames')}
assert len(labels) > 250
materials = json.loads((source/'era-game-names.json').read_text('utf8'))
for k, name in parse('translations.ts','eraNames').items():
    materials.setdefault(k, {})['alias'] = name
code = (here/'catalogue.py').read_text('utf8')
code = code.replace('_LABELS = {}', '_LABELS = ' + repr(labels)).replace('_ERA = {}', '_ERA = ' + repr(materials))
if __name__ == '__main__':
    baseline = Path(sys.argv[1]).read_text('utf8')
    start = baseline.find('# Resolve direct game-data requests')
    if start == -1:
        start = baseline.index('"""Read-only game data queries')
    end = baseline.index('class Handler(BaseHTTPRequestHandler):',start)
    backend = (here/'site_answers.py').read_text('utf-8-sig')
    out = baseline[:start] + code + '\n\n' + backend + '\n\n' + baseline[end:]
    out = out.replace('self.agent.ask(session, composed, language)', '_ask(self.agent, session, composed, language)')
    compile(out, 'chat_server.py', 'exec')
    target = Path(sys.argv[2])
    widget = (here/'widget.js').read_text('utf8')
    # Pages outside the tech tree do not load researchCosts.css.
    for unit in ('rp', 'sl'):
        icon = (source.parent/'tree'/f'cost-{unit}.svg').read_bytes()
        token = f'__COST_{unit.upper()}__'
        assert widget.count(token) == 1
        widget = widget.replace(token, base64.b64encode(icon).decode('ascii'))
    target.write_bytes(out.encode())
    target.with_name('wtwiki-chat.js').write_bytes(widget.encode())
    print(len(labels), 'labels', len(materials), 'materials')
