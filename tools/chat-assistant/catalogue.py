"""Read-only game data queries for the WTWIKI chat relay."""
import itertools
import json
import re
import threading
import time
import unicodedata
import urllib.parse
from collections import OrderedDict
from pathlib import Path

_SITE = Path('/var/www/war-thunder-tech-tree/current')
_DATASETS = ('ammunition', 'vehicles', 'era')
_LABELS = {}  # site field labels
_ERA = {}  # site material names
_LABELS.update({
    'emptyMass': '空载质量（千克）', 'enginePower': '发动机马力',
    'kineticProtection': '动能防护等效参数（毫米）', 'cumulativeProtection': '聚能防护等效参数（毫米）',
    'genericQuality': '动能装甲品质系数', 'cumulativeQuality': '聚能装甲品质系数',
    'tandemQuality': '串联前级装药品质系数', 'cumulativeDamage': '聚能伤害倍率',
    'lockDistance': '锁定距离（米）', 'guidance': '制导', 'radarSeeker': '雷达导引头',
    'irSeeker': '红外导引头', 'proximityFuse': '近炸引信', 'inertialNavigation': '惯性导航',
    'lockAfterLaunch': '发射后锁定', 'machMax': '最大马赫数',
})
_COMMON = ('caliber length mass massEnd speed startSpeed timeFire force machMax loadFactorMax '
           'timeLife maxDistance rangeMax explosiveType explosiveMass warheadMass guidanceType '
           'hasProximityFuse fuseDelayDist guidance.lockDistance guidance.warmUpTime '
           'guidance.workTime guidance.inertialNavigation guidance.lockAfterLaunch '
           'emptyMass enginePower type model armorClass kineticProtection cumulativeProtection '
           'armorThickness hp genericQuality cumulativeQuality tandemQuality cumulativeDamage').split()
_UNITS = {'caliber':'mm','length':'m','mass':'kg','massEnd':'kg','emptyMass':'kg',
          'explosiveMass':'kg','warheadMass':'kg','speed':'m/s','startSpeed':'m/s',
          'force':'N','timeFire':'s','timeLife':'s','loadFactorMax':'G','maxDistance':'m',
          'rangeMax':'m','fuseDelayDist':'m','guidance.lockDistance':'m','guidance.warmUpTime':'s',
          'guidance.workTime':'s','enginePower':'hp','kineticProtection':'mm','cumulativeProtection':'mm'}
_METRICS = 'emptyMass enginePower kineticProtection cumulativeProtection genericQuality cumulativeQuality tandemQuality cumulativeDamage'.split()
_LOCK = threading.RLock()
_CACHE = None
_SESSIONS = OrderedDict()
_PAGE = 14


def _compact(text):
    return ''.join(c for c in unicodedata.normalize('NFKC', text).casefold() if c.isalnum())


def _title(e, zh):
    if e['group'] == 'material':
        return _ERA.get(e['type'], {}).get('zh' if zh else 'en', e['type'])
    if e['group'] == 'rocket' and zh and e.get('bulletName'):
        return re.sub(r'^[\d,.]+\s*毫米\s*', '', e['name'])
    return e['name'] if zh else e.get('nameEn') or e['name']


def _aliases(ds, e):
    yield e['id']
    yield e['name']
    yield e['nameEn']
    if ds == 'era':
        if e['group'] == 'material':
            yield e['type']
            yield e['type'].removeprefix('ERA_')
            for name in _ERA.get(e['type'], {}).values():
                yield name
                yield re.split(r'爆反|嵌入式|爆炸反应装甲|[（(]', name)[0]
        else:
            yield e['weapon'] + '爆反'
            yield e['vehicleId'] + '爆反'
            yield e['nameEn'].split(' DamageParts')[0] + 'ERA'
        return
    yield Path(e['file']).name
    if ds == 'vehicles':
        return
    if e.get('bulletName'):
        yield e['bulletName']
        yield re.sub(r'^[a-z]{2,3}_', '', e['bulletName'])
    if e['group'] == 'rocket':
        yield e['weapon']
        for name in (_title(e, True), e['nameEn']):
            if name:
                token = name.split()[0]
                if len(_compact(token)) >= 3 and not token.isdigit():
                    yield token


class Catalogue:
    def __init__(self, site, signature):
        self.site, self.signature = site, signature
        self.rows, self.keys, self.versions = {}, {}, {}
        for ds in _DATASETS:
            data = json.loads((site / 'datamine' / ds / 'index.json').read_bytes())
            self.versions[ds] = data['version']
            for e in data['entries']:
                rid = (ds, e['id'])
                e.pop('usedBy', None)
                self.rows[rid] = e
                for alias in {_compact(x) for x in _aliases(ds, e) if x}:
                    if alias:
                        self.keys.setdefault(alias, []).append(rid)

    def match(self, key):
        ids = self.keys.get(key, [])
        if not ids and re.fullmatch(r'\d{2,}[a-z]\w*', key):
            ids = list(dict.fromkeys(i for a, rows in self.keys.items()
                                     if a.endswith(key) for i in rows if i[0] == 'ammunition'))
        if not ids and len(key) >= 3 and (any(c.isdigit() for c in key) or key.isascii()):
            ids = list(dict.fromkeys(i for a, rows in self.keys.items() if key in a
                                     for i in rows if i[0] != 'era'))
        return ids

    def read(self, item):
        path = (self.site / item['detailUrl'].lstrip('/')).resolve(strict=True)
        if self.site / 'datamine' not in path.parents or path.suffix != '.json':
            raise ValueError('invalid catalogue path')
        obj = json.loads(path.read_bytes())
        for part in item['path']:
            obj = obj[part]
        return obj

    def fields(self, rid):
        ds, eid = rid
        e = self.rows[rid]
        main = self.read(e)
        for k in _METRICS:
            if k in e and k not in main:
                yield k, e[k]
        yield from _walk(main)
        for other in e.get('related', []):
            yield from _walk(self.read(other), 'FM')


def _catalogue():
    global _CACHE
    site = _SITE.resolve(strict=True)
    sig = (site,) + tuple((site / 'datamine' / ds / 'index.json').stat().st_mtime_ns for ds in _DATASETS)
    if not _CACHE or _CACHE.signature != sig:
        _CACHE = Catalogue(site, sig)
    return _CACHE


def _walk(obj, prefix=''):
    if isinstance(obj, dict) and obj:
        for key, value in obj.items():
            yield from _walk(value, prefix + '.' + key if prefix else key)
    elif isinstance(obj, list) and (len(obj) > 8 or any(isinstance(x, (dict, list)) for x in obj)):
        for i, value in enumerate(obj):
            yield from _walk(value, '%s[%d]' % (prefix, i))
    else:
        yield prefix, obj


def _label(path):
    key = path.rsplit('.', 1)[-1]
    match = re.fullmatch(r'(ArmorPower|HitPower)(\d+)m', key, re.I)
    if match:
        return match[2] + ('米处穿甲参数' if match[1].lower() == 'armorpower' else '米处伤害参数')
    return _LABELS.get(key, '')


def _format(path, value, zh, brief=False):
    label = _label(path) if zh else ''
    if brief and path in _UNITS and type(value) in (int, float):
        label = label.split('（')[0]
        number = round(value * 1000, 9) if path == 'caliber' else value
        rendered = ('%s %s' % (number, _UNITS[path])).replace('.0 ', ' ')
    else:
        rendered = json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    if brief and isinstance(value, bool) and zh:
        rendered = '是' if value else '否'
    if brief and isinstance(value, str):
        rendered = value
    if brief and label:
        return '- %s  **%s**' % (label, rendered)
    return '- %s`%s`  `%s`' % (label + ' ' if label else '', path.replace('`', 'ˋ'), rendered.replace('`', 'ˋ'))


def _link(rid, text):
    ds, eid = rid
    params = {} if ds == 'ammunition' else {'dataset': ds}
    params['id'] = eid
    return '[%s](https://wtwiki.pw/gamedata/?%s)' % (text.replace(']', '］'), urllib.parse.urlencode(params))


def _field_match(path, query):
    if not query:
        return True
    if query == '飞行模型':
        return path.startswith('FM.')
    return (query in _compact(path) or query in _compact(_label(path))
            or any(query in _compact(_LABELS.get(part, '')) for part in path.split('.')[:-1]))


def _lines(cat, ids, query, zh, brief):
    if brief:
        per_record = []
        for rid in ids:
            e = cat.rows[rid]
            raw = cat.read(e)
            pairs = {k: e[k] for k in _METRICS if k in e}
            for key in _COMMON:
                if rid[0] == 'vehicles' and key not in ('emptyMass','enginePower','type','model'):
                    continue
                val = raw
                for step in key.split('.'):
                    if not isinstance(val, dict) or step not in val:
                        break
                    val = val[step]
                else:
                    if not isinstance(val, (list, dict)):
                        pairs[key] = val
            per_record.append(pairs)
        for key in _COMMON:
            if all(key in row and row[key] == per_record[0][key] for row in per_record):
                yield _format(key, per_record[0][key], zh, True)
            else:
                for i, row in enumerate(per_record, 1):
                    if key in row:
                        yield _format(key, row[key], zh, True) + '  (#%d)' % i
        return
    # Preserve divergent or missing values. Same values across variants share one line.
    groups = {}
    for n, rid in enumerate(ids, 1):
        for path, value in cat.fields(rid):
            if not _field_match(path, query):
                continue
            line = _format(path, value, zh)
            if len(ids) == 1:
                yield line
            else:
                groups.setdefault(line, []).append(n)
    for line, indexes in groups.items():
        yield line if len(indexes) == len(ids) else line + '  (#%s)' % ','.join(map(str, indexes))



_INTENT = re.compile(r'(?:拆包|遊戲數據|游戏数据|数据|數據|参数|參數|字段|datamine|stats|data$|爆反|飞行模型)')
_FULL = re.compile(r'全部|完整|所有|全量|详细|詳細|allfields|allparameters|fulldata')
_SPECIAL = {'空重':'emptyMass', '空载质量':'emptyMass', '发动机功率':'enginePower',
            '制导方式':'guidanceType', '最大速度马赫数':'machMax', '最大马赫数':'machMax',
            '推力':'force', '弹径':'caliber', '近炸':'proximityFuse', '引信':'fuse',
            '射程':'range', '动能防护':'kineticProtection','聚能防护':'cumulativeProtection',
            '装药量':'explosiveMass', '导引头':'seeker',
            '锁定距离':'lockDistance', '制导':'guidance', '飞行模型':'飞行模型'}
_TERMS = {_compact(label.split('（')[0]) for label in _LABELS.values()} | {_compact(k) for k in _LABELS}
_TERMS.update(_SPECIAL)


def _parse(cat, text, previous):
    key = _compact(text)
    if not key:
        return None
    if previous:
        ids, query, page, brief = previous
        if key in ('下一页','下一頁','继续','继续查看','next','nextpage','上一页','上一頁','prev','previouspage'):
            delta = -1 if key.startswith(('上','prev')) else 1
            return ids, query, max(0, page + delta) if not brief else 0, False
        page_no = re.fullmatch(r'(?:第|page)([1-9]\d{0,4})页?', key)
        if page_no:
            return ids, query, int(page_no[1]) - 1, False
        record = re.fullmatch(r'(?:第|选择|记录|record)(\d{1,4})(?:条|个|项|份)?', key)
        if record and 1 <= int(record[1]) <= len(ids):
            return (ids[int(record[1])-1],), query, 0, not query

    key = re.sub(r'^(?:请问|請問|请|請|麻烦)?(?:帮我|幫我|给我|給我)?(?:查一下|查下|查询|查詢|看看|查|提供|列出|显示|顯示|查看)?', '', key)
    key = re.sub(r'(?:是多少|多少|是什么|是什麼|有哪些|呢)$', '', key)
    explicit = bool(_INTENT.search(key))
    full = bool(_FULL.search(key))
    key = _FULL.sub('', key)
    key = re.sub(r'(?:游戏|遊戲)?(?:拆包|datamine)(?:数据|數據|参数|參數|资料|資料|data|for)?|参数|參數|数据|數據|stats$|data$', '', key)
    key = key.strip('的').replace('的爆反', '爆反').replace('反应装甲','爆反')
    if '对比' in key or '比较' in key or '区别' in key or re.search(r'[a-z0-9](和|与|vs)[a-z0-9]', key):
        return None
    if previous and not key and (explicit or full):
        return previous[0], '', 0, False
    key = key.removeprefix('它的').removeprefix('它')
    ids, query = [], ''
    if key in cat.keys and (explicit or full or re.fullmatch(r'[a-z0-9]*\d[a-z0-9]*', key)):
        ids = cat.keys[key]
    elif key:
        for split in range(len(key)-1, 1, -1):
            head, tail = key[:split].rstrip('的'), key[split:].lstrip('的')
            if not tail or head not in cat.keys:
                continue
            if tail in _TERMS or text.find('.') >= 0 or tail.startswith('字段'):
                ids, query = cat.keys[head], tail
                break
            if explicit and (key in cat.keys or cat.match(key)):
                ids = cat.match(key)
                break
            # An untranslated leaf or path is still searchable. Do not redirect unrelated questions.
            if re.fullmatch(r'[a-z][a-z0-9]{2,}', tail) and len(cat.keys[head]) <= 6:
                if any(_field_match(p, tail) for p, _ in cat.fields(cat.keys[head][0])):
                    ids, query = cat.keys[head], tail
                    break
    if not ids and previous and key and (key in _TERMS or key.startswith('字段') or
                                        re.fullmatch(r'[\w]+(?:\.[\w]+)+', text.strip())):
        ids, query = previous[0], key
    if not ids and previous and key and re.fullmatch(r'[a-z][a-z0-9]{2,}', key):
        if any(_field_match(p, key) for p, _ in cat.fields(previous[0][0])):
            ids, query = previous[0], key
    if not ids and explicit and key:
        ids = cat.match(key)
    if not ids:
        return None
    query = query.removeprefix('字段')
    query = _compact(_SPECIAL.get(query, query))
    return tuple(ids), query, 0, not (full or query)


def _render(cat, state, zh):
    ids, query, page, brief = state
    first = cat.rows[ids[0]]
    version = cat.versions[ids[0][0]]
    name = _title(first, zh)
    together = len(ids) <= 6 and first.get('bulletName') and all(
        i[0] == 'ammunition' and cat.rows[i].get('bulletName') == first['bulletName'] for i in ids)
    if len(ids) > 1 and not together:
        start = page * _PAGE
        selected = ids[start:start+_PAGE]
        title = ('匹配到 %d 条记录，请回复“第 %d 条”等编号查看。' if zh else
                 '%d matches. Reply “record %d” with the desired number.') % (len(ids),start+1)
        rows = []
        for pos, rid in enumerate(selected, start+1):
            e = cat.rows[rid]
            suffix = e['id'] if rid[0] == 'vehicles' else Path(e['file']).stem
            if rid[0] == 'era':
                suffix = e['type']
            rows.append('- %d. %s  `%s`' % (pos, _link(rid, _title(e, zh)), suffix))
        if start + len(selected) < len(ids):
            rows.append('回复“下一页”查看更多。' if zh else 'Reply “next” for more.')
        return '\n'.join([title] + rows), name
    head = '**%s** · %s %s' % (name, '游戏版本' if zh else 'Version', version)
    if len(ids) > 1:
        head += ('\n共 %d 份配置。带编号的值只适用于对应文件。' if zh else
                 '\n%d files. Numbered values apply only to the indicated files.') % len(ids)
    if first.get('missingRelated'):
        head += '\n' + ('该版本未提供关联飞行模型。' if zh else 'Related flight model unavailable in this release.')
    if first.get('related'):
        head += '\n' + ('含飞行模型（FM）。' if zh else 'Includes flight model (FM).')
    if brief:
        fields = list(_lines(cat, ids, '', zh, True))
        more = '回复“全部参数”逐页查看，或直接输入字段名。' if zh else 'Reply “all fields” or enter a field name.'
    else:
        start = page * _PAGE
        fields = list(itertools.islice(_lines(cat, ids, query, zh, False), start, start+_PAGE+1))
        more = ('第 %d 页' if zh else 'Page %d') % (page+1)
        if len(fields) > _PAGE:
            fields.pop()
            more += ' · 回复“下一页”继续' if zh else ' · Reply “next” for more'
        if not fields:
            more = ('没有更多匹配字段。' if zh else 'No more matching fields.') if page else (
                '该记录中没有匹配的字段，回复“全部参数”可查看原始字段。' if zh else
                'No matching fields. Reply “all fields” to browse the record.')
    links = ['- #%d %s' % (n, _link(i, Path(cat.rows[i]['file']).name)) for n, i in enumerate(ids,1)]
    return '\n\n'.join([head, '\n'.join(fields), more, '\n'.join(links)]), name


def _chat_text(agent, session, message, language):
    language = _language(message, language)
    lang = agent.map_language(language)
    grounded = _grounded(session, message, language)
    if grounded:
        return grounded
    prior = None
    with _LOCK:
        old = _SESSIONS.pop(session, None)
        try:
            cat = _catalogue()
            if old and time.monotonic() - old[0] < 600 and old[1] == cat.signature:
                prior = old
            state = _parse(cat, message, prior[2] if prior else None)
            if state:
                reply, name = _render(cat, state, lang.startswith('zh'))
                _SESSIONS[session] = (time.monotonic(), cat.signature, state, name)
                if len(_SESSIONS) > 512:
                    _SESSIONS.popitem(last=False)
                return [reply], lang
        except (OSError, ValueError, LookupError, TypeError, AttributeError) as exc:
            _log('catalogue lookup failed: ' + type(exc).__name__)
            if _INTENT.search(_compact(message)):
                return ['本次读取拆包文件失败，请稍后重试。' if lang.startswith('zh') else 'Game data could not be loaded. Please retry.'], lang
    if prior:
        message = ('[上一条拆包查询的型号：%s]\n' if lang.startswith('zh') else
                   '[Previous game data query: %s]\n') % prior[3] + message
    return _ask(agent, session, message, language)


