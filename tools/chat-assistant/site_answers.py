"""Answers backed by the same release and read-only feeds as the site."""
import datetime
import secrets
import urllib.request
from collections import defaultdict

_NATIONS = dict(usa='美国', germany='德国', ussr='苏联', britain='英国', japan='日本',
                china='中国', italy='意大利', france='法国', sweden='瑞典', israel='以色列')
_PAGES = {'tree':('科技树','Tech tree'), 'gamedata':('拆包数据','Game data'),
          'market':('市场行情','Market'), 'winrates':('胜率统计','Win rates'),
          'map':('战场地图','Battle maps'), 'missiles':('导弹弹道','Missiles'),
          'player':('玩家数据','Player records'), 'replays':('战斗回放','Replays')}
_SITE_DATA = {}
_DIALOGS = OrderedDict()
_TOPIC = OrderedDict()
_DATA_LOCK = threading.Lock()


def _page(page, zh):
    return '[%s](https://wtwiki.pw/%s%s/)' % (_PAGES[page][0 if zh else 1], '' if zh else 'en/', page)


def _local(name, build):
    site = _SITE.resolve(strict=True)
    with _DATA_LOCK:
        if _SITE_DATA.get('site') != site:
            _SITE_DATA.clear()
            _SITE_DATA['site'] = site
        if name not in _SITE_DATA:
            _SITE_DATA[name] = build(site)
        return _SITE_DATA[name]


def _json_file(path):
    return json.loads(path.read_bytes())


def _trees(site):
    names = _json_file(site/'vehicle-names-zh.json')['vehicles']
    units, groups, aliases = {}, {}, defaultdict(list)
    for country in _NATIONS:
        for kind in ('ground','aviation','helicopter','ship','boat'):
            file = site / (country + '-' + kind + '.json')
            if not file.exists():
                continue
            for v in _json_file(file)['vehicles']:
                uid = v['unit_id']
                if v.get('group_id') and v.get('group_position') == 1:
                    groups[v['group_id']] = uid
                units[uid] = {k: v.get(k) for k in ('vehicle','requirement_id','battle_rating_ab',
                                                   'battle_rating_rb','battle_rating_sb','rank','research_rp','purchase_sl')}
                units[uid].update(zh=names.get(uid) or v['vehicle'], country=country,kind=kind,uid=uid,group_id=v.get('group_id'),group_position=v.get('group_position'))
                for text in {uid, v['vehicle'], names.get(uid), re.sub(r' Abrams$', '', v['vehicle'])}:
                    if text:
                        alias = _compact(text)
                        if len(alias) >= 2 and not alias.isdigit() and uid not in aliases[alias]:
                            aliases[alias].append(uid)
    for unit in units.values():
        req = unit['requirement_id']
        unit['prior'] = groups.get(req, req)
    return units, sorted(aliases.items(), key=lambda row:-len(row[0]))


def _find_units(q):
    units, aliases = _local('trees', _trees)
    key = _compact(q)
    country = next((c for c, n in _NATIONS.items() if n in q), None)
    # Prefer full designations. Do not answer for a shorter base model on an unknown suffix.
    hits = []
    for alias, uids in aliases:
        if alias not in key:
            continue
        if not any(c.isdigit() for c in alias) and len(alias) < 3:
            continue
        pos = key.index(alias)
        end = key[pos+len(alias):]
        if end and end[0].isascii() and end[0].isalnum() and not end.startswith(
                ('and','also','plus','what','which','can','list','is','max','top','br','rb','ab','sb','battlerating','rank','winrate','penetration','stats','prerequisite','research','rp','sl','silverlions')):
            continue
        if pos and key[pos-1].isascii() and key[pos-1].isalnum() and not key[:pos].endswith(
                ('the','leopard','for','tellme','does','and','is','of','for','on','br','rb','ab','sb','rate','before','unlock','does','with')):
            continue
        matches = [x for x in uids if not country or units[x]['country']==country]
        if matches:
            native = [x for x in matches if units[x]['zh'] and units[x]['zh'][0].isalnum()]
            if not country and len(native)==1:
                matches=native
            hits = matches
            break
    return units,hits


def _display_name(name):
    # Keep the game's insignia, including private-use glyphs rendered by wt_symbol.
    return ''.join(ch for ch in name if unicodedata.category(ch) not in ('Cc','Cf')).strip()


def _unit_name(u,zh):
    return _display_name(u['zh'] if zh else u['vehicle'])


_COST_QUERY = r'研发点|银狮|研發點|銀獅|多少研发(?:值|经验)?|研发费用|research (?:cost|points?)|silver lions?|(?<![a-z0-9_-])(?:rp|sl)(?![a-z0-9_-])'


def _vehicle_cost(unit):
    def amount(key):
        return format(unit[key], ',') if unit[key] is not None else '—'
    return '%s RP · %s SL'%(amount('research_rp'),amount('purchase_sl'))


def _tree_single(q,zh,previous):
    units, ids = _find_units(q)
    if not ids and previous:
        ids = [previous] if previous in units else []
    if len(ids) != 1:
        if ids:
            return ('请选择具体型号或国家。' if zh else 'Specify a nation or variant. ') + ' / '.join(
                (_NATIONS[units[i]['country']] if zh else units[i]['country'])+' '+_unit_name(units[i],zh) for i in ids[:8]), None
        if re.search(r'怎么|如何|how|在哪',q) and re.search(r'研发|前置|research|unlock',q):
            return ('在科技树选国家和军种，搜索目标载具。向上沿连线查看前置载具，点开载具资料，选择“选择最快研发路径”可查看研发计划。'
                    if zh else 'Select a nation and branch in the tech tree. Follow the arrows up from the vehicle, or open its details and select the fastest research path.'), None
        return '',None
    uid = ids[0]
    u = units[uid]
    name = (_NATIONS[u['country']] if zh else u['country'].upper())+' '+_unit_name(u,zh)
    if re.search(r'前置|前面|前一|之前|先研发|前置車|前置车|prerequisite|before|先研|解锁路线|研发路线|研发链',q):
        chain, cur, seen = [],u,{uid}
        while cur.get('prior') and cur['prior'] in units and cur['prior'] not in seen:
            seen.add(cur['prior'])
            cur=units[cur['prior']]
            chain.append(_unit_name(cur,zh))
        if not chain:
            return name + (' 没有列出直接前置载具。' if zh else ' has no listed prerequisite.'),uid
        answer = ('%s 的直接前置是 **%s**。' if zh else '%s requires **%s**.') % (name,chain[0])
        if re.search(r'路线|研发链|路径|全部|full path',q):
            answer += '\n'+' → '.join(chain[::-1]+[name])
        return answer,uid
    if re.search(r'后续|后继|下一辆|unlocks|successor',q):
        return name+'\n'+_following(uid,units,zh),uid
    if re.search(_COST_QUERY,q):
        return '**%s** · %s' % (name,_vehicle_cost(u)),uid
    mode = 'ab' if re.search(r'街机|\bab\b',q) else 'sb' if re.search(r'全真|\bsb\b',q) else 'rb'
    label = {'ab':'街机','rb':'历史','sb':'全真'}[mode] if zh else mode.upper()
    return '**%s** · %s BR **%s**\n%s' % (name,label,u.get('battle_rating_'+mode) or '—',' · '.join(
        x.upper()+' '+str(u.get('battle_rating_'+x) or '—') for x in ('ab','rb','sb') if x != mode)),uid


def _ammo(site):
    root=site/'vehicle-details'
    directory=root/('ammunition-'+_json_file(root/'index.json')['tabs']['ammunition'])
    index=defaultdict(list)
    for file in sorted(directory.glob('*.json')):
        data=_json_file(file)
        if not isinstance(data,dict):
            continue
        for rd in data.get('ammunition') or []:
            for profile in rd.get('penetration_profiles') or []:
                rows=profile.get('penetration_mm') or []
                if not rows:
                    continue
                for key in {_compact(s) for s in (rd.get('name'),rd.get('name_zh')) if s}:
                    if len(key)>=3:
                        index[key].append((file.stem,rd['name'],rows))
    return index


def _penetration(q,zh):
    _,uids=_find_units(q)
    key=_compact(q)
    index=_local('ammo',_ammo)
    names=sorted((n for n in index if n in key and any(ch.isdigit() for ch in n)),key=len,reverse=True)
    grouped={}
    for n in names[:1] if names else index:
        if not names and len(uids)!=1:
            return ''
        for uid,name,rows in index[n]:
            if name.lower() == 'default':
                continue
            if uids and uid not in uids:
                continue
            sig=(name,json.dumps(rows,sort_keys=True))
            grouped.setdefault(sig,(uid,name,rows))
    if not grouped:
        return ''
    parts=[]
    for uid,name,rows in list(grouped.values())[:10]:
        if not names:
            vals=rows[0]
            parts.append('%s · %s m / 0° · %s mm'%(name,vals['distance_m'],vals['by_angle'].get('0','—')))
            continue
        angles=list(rows[0]['by_angle'])
        title=('**%s 穿深（mm）**' if zh else '**%s penetration (mm)**')%name
        distance='距离（m）' if zh else 'Distance (m)'
        if len(grouped)>1:
            title+=' · '+_unit_name(_local('trees',_trees)[0][uid],zh)
        parts.append(title+'\n| '+distance+' | '+' | '.join(a+'°' for a in angles)+' |\n|'+'---|'*(1+len(angles))+'\n'+
                     '\n'.join('| %s | %s |'%(r['distance_m'],' | '.join(str(r['by_angle'].get(a,'—')) for a in angles)) for r in rows))
    if parts and not names:
        parts.insert(0,'各弹种穿深（游戏数据）' if zh else 'Penetration by round (game data)')
    return '\n\n'.join(parts)


def _ranges(site):
    result=[]
    for f in ('air-to-air','air-to-ground','surface-to-air'):
        for m in _json_file(site/(f+'-ballistics.json'))['missiles']:
            rocket=m.get('rocket') or {}
            for name in (m.get('name'),m.get('nameZh'),m.get('nameEn'),m['id']):
                if name:
                    result.append((_compact(name),m['name'],rocket.get('rangeMax'),rocket.get('maxDistance')))
    return sorted(result,key=lambda r:-len(r[0]))


def _range_answer(q,zh):
    key=_compact(q)
    for alias,name,maximum,distance in _local('ranges',_ranges):
        if len(alias)<3 or alias not in key or re.search(re.escape(alias)+r'[0-9]',key):
            continue
        vals=[]
        for k,v in ((('射程参数' if zh else 'Range'),maximum),
                    (('最大距离' if zh else 'Maximum distance'),distance if distance!=maximum else None)):
            if isinstance(v,(int,float)) and v>0:
                vals.append('%s **%g km**'%(k,v/1000))
        if vals:
            return '**%s** · '%name+' · '.join(vals)+('\n这是游戏配置值，实际射程受发射条件影响。' if zh else '\nGame configuration values. Effective range varies with launch conditions.')
    return ''


def _feed(path):
    req=urllib.request.Request('http://127.0.0.1:3108/api/'+path,headers={'Accept':'application/json'})
    with urllib.request.urlopen(req,timeout=7) as response:
        return json.load(response)


def _rates(q,zh):
    air=bool(re.search(r'空战|空軍|空军|\bair\b',q))
    _,ids=_find_units(q)
    tank=bool(re.search(r'主战|主戰|坦克|单车|单辆|mbt|tank',q))
    if re.search(r'各国|各系|顶级房|各阵营|by nation|top[ -]tier',q) and not tank:
        ids=[]
    view='air' if air else 'tanks' if tank or ids else 'nations'
    query={'view':view} if view!='nations' else {}
    url='stats/nation-winrates?interval=1'+('&mode=air' if air else '')
    month=re.search(r'(?<![a-z0-9.])((?:20\d\d)[-/年])?(1[0-2]|0?[1-9])(?:月|$)',q)
    if month:
        year=month[1][:4] if month[1] else str(datetime.date.today().year)
        query['month']='%s-%02d'%(year,int(month[2]))
        url+='&month='+query['month']
    label={'tanks':('主战坦克 12.0+','MBTs 12.0+'),'air':('空战系别','Air win rates'),
           'nations':_PAGES['winrates']}[view][0 if zh else 1]
    link='[%s](https://wtwiki.pw/%swinrates/%s)'%(label,'' if zh else 'en/','?'+urllib.parse.urlencode(query) if query else '')
    d=_feed(url)
    if month and d['month']!=query['month']:
        return '',link
    return _rate_table(q,zh,d,view,ids),link


def _rate_table(q,zh,d,view,ids):
    date=d['from']+' – '+d['to']
    air=view=='air'
    rows=[]
    if view=='tanks':
        tanks=d.get('tanks') or {}
        vehicles=(tanks.get('vehicles') or [])+(tanks.get('pending') or [])
        for t in vehicles:
            if t['games'] and (t['id'] in ids if ids else t['games']>=30):
                rows.append((_display_name(t['name']),t['wins'],t['games']))
        title='主战坦克 12.0+' if zh else 'MBT 12.0+'
        if not ids:
            title+=(' · 至少 30 次出击' if zh else ' · 30+ spawns')
            rows=rows[:10]
    else:
        span=re.search(r'(?<![\d.])(\d{1,2})(?:\.0)?\s*(?:[-–~至]\s*(\d{1,2})(?:\.0)?|[+＋]|以上)',q)
        top=re.search(r'顶级|高权重|高分房|top[ -]?tier',q)
        low=int(span[1]) if span else 10 if top else None
        high=int(span[2]) if span and span[2] else None
        if low is not None:
            buckets=[b for b in d['brackets'] if b['id'].isdigit() and int(b['id'])>=low and
                     (high is None or int(b['id'])<high)]
        else:
            buckets=[b for b in d['brackets'] if b['id']=='all']
        if not buckets:
            return ''
        totals=defaultdict(lambda:[0,0])
        for b in buckets:
            for n in b['nations']:
                pair=totals[n['nation']]
                pair[0]+=n['wins']
                pair[1]+=n['games']
        rows=[(_NATIONS.get(k,k) if zh else k.upper(),w,g) for k,(w,g) in totals.items() if g]
        rows.sort(key=lambda r: -r[1]/r[2])
        title=(('空战' if air else '陆战') if zh else ('Air' if air else 'Ground'))
        title+=' · BR '+(('%d.0–%d.0'%(low,int(buckets[-1]['id'])+1)) if low is not None else ('全部' if zh else 'All'))
    if not rows:
        return ''
    head=('载具' if view=='tanks' else '系别') if zh else ('Vehicle' if view=='tanks' else 'Nation')
    lines=[title+' · '+date,'','| '+head+(' | 胜率 | 胜场 / 样本 |' if zh else ' | Win rate | Wins / Sample |'),'|---|---|---|']
    lines+=['| %s | %.1f%% | %s/%s |'%(name,w*100/g,w,g) for name,w,g in rows]
    return '\n'.join(lines)


def _market(q,zh):
    runs=_feed('market/overview')['index']
    if not runs:
        return ''
    last=runs[-1]
    stamp=datetime.datetime.fromtimestamp(last['ts'],datetime.timezone.utc).strftime('%m-%d %H:%M UTC')
    out=[('市场指数' if zh else 'Market index')+' **%.2f** · '%last['idx']+stamp]
    if re.search(r'涨|跌|排行|最大|top|gainer|loser',q):
        down=bool(re.search('跌|loser',q))
        week=bool(re.search(r'7\s*天|一周|7d|week',q))
        field='change7d' if week else 'change24'
        items=_feed('market/items')['items']
        values=[it for it in items if it.get(field) is not None and (it[field]<0 if down else it[field]>0)]
        values.sort(key=lambda r:r[field],reverse=not down)
        out.append(('7 d ' if week else '24 h ')+ (('跌幅榜' if down else '涨幅榜') if zh else ('Losers' if down else 'Gainers')))
        out.extend('- %s **%+.2f%%**'%(it['name'] if zh else it['hash'],it[field]) for it in values[:5])
        if not values:
            out.append('暂无符合条件的商品。' if zh else 'No matching items.')
    return '\n'.join(out)


def _maps(q,zh):
    air=bool(re.search(r'空战|air\b',q))
    src='air-replay' if air else 'ground'
    maps=_json_file(_SITE/'maps'/(src+'.json'))['maps']
    names=[m['name'].get('zh' if zh else 'en') or m['name'].get('en') or m['id'] for m in maps]
    return (('空战地图' if air else '陆战地图') if zh else ('Air maps' if air else 'Ground maps'))+' (%d)\n'%len(names)+'\n'.join('- '+n for n in names[:8])+('\n其余地图可在下方地图页查看。' if zh else '\nOpen the maps page for the full list.')


def _language(text,language):
    if re.search(r'[\u3400-\u9fff]',text):
        return 'zh-cn'
    if re.search(r'\b(which|where|how|what|is|are|does|show|please|tell|can|list|maps?|battle rating|win rates?|penetration|range|market|research|stats|english|give|explain|compare|why|when|hello)\b',text,re.I):
        return 'en'
    return language


def _estimate(tree, goal):
    """Same greedy cost, folder and rank rules as src/tree/planner.ts for a fresh account."""
    ordered = sorted(tree['vehicles'], key=lambda v:(v['rank_number'],v['tree_order']))
    by_id={v['unit_id']:v for v in ordered}
    groups=defaultdict(list)
    tiers=defaultdict(list)
    for uid,v in by_id.items():
        if v.get('group_id'):
            groups[v['group_id']].append(uid)
        if v['tree_section']=='researchable':
            tiers[v['rank_number']].append(uid)
    chosen, extras = set(), {}
    def cost(uid):
        return by_id[uid].get('research_rp') or 0
    def chain(uid, seen=()):
        if uid in seen:
            return []
        req=by_id[uid].get('requirement_id')
        candidates=[req] if req in by_id else groups.get(req, [])
        lines=[chain(c,seen+(uid,)) for c in candidates]
        return min(lines,default=[],key=lambda a:(sum(cost(i) for i in a if i not in chosen),len(a)))+[uid]
    chosen.update(chain(goal))
    quotas={}
    for tier, available in tiers.items():
        if tier>=by_id[goal]['rank_number']:
            continue
        default=1 if tree['vehicle_type']=='helicopter' else 3 if tree['vehicle_type']=='aviation' and tier==8 else 5 if tier>=5 else 6
        quotas[tier]=min(len(available),(tree.get('unlock_requirements') or {}).get(str(tier),default))
        while len(chosen.intersection(available))<quotas[tier]:
            options=[[x for x in chain(uid) if x not in chosen] for uid in available if uid not in chosen]
            fresh=min(options,key=lambda a:(sum(map(cost,a)),len(a),by_id[a[-1]]['tree_order']))
            chosen.update(fresh)
            extras.update(dict.fromkeys(fresh))
    for uid in sorted(extras,key=cost,reverse=True):
        rank=by_id[uid]['rank_number']
        if rank in quotas and uid in tiers[rank] and len(chosen.intersection(tiers[rank]))<=quotas[rank]:
            continue
        if not any(uid in chain(other) for other in chosen if other!=uid):
            chosen.remove(uid)
    return [v for uid,v in by_id.items() if uid in chosen]


def _plan(q,zh):
    units,ids=_find_units(q)
    country=next((c for c,n in _NATIONS.items() if n in q or c in q or (c=='germany' and 'german' in q)),None)
    if not country and len(ids)==1:
        country=units[ids[0]]['country']
    kind=units[ids[0]]['kind'] if len(ids)==1 else 'aviation' if re.search('空军|空战|航空|aviation|aircraft',q) else 'ground'
    if not country:
        return ('请先指定国家和目标载具。也可以打开“快速研发”，勾选已有载具后再计算。' if zh else
                'Specify a nation and target. Select owned vehicles in Quick Research to adjust the plan.'),None
    tree=_json_file(_SITE/(country+'-'+kind+'.json'))
    choices=[v for v in tree['vehicles'] if v['tree_section']=='researchable']
    selected=[v for v in choices if v['unit_id'] in ids]
    if ids and not selected:
        return ('该目标不在所选科技树的常规研发路线中。' if zh else 'That target is outside the researchable branch.'),None
    auto_target=not selected
    if auto_target:
        if kind=='ground':
            choices=[v for v in choices if (v.get('classification') or {}).get('code')=='type_medium_tank']
        if not choices:
            return '',None
        br=max(float(v.get('battle_rating_rb') or 0) for v in choices)
        selected=[v for v in choices if float(v.get('battle_rating_rb') or 0)==br]
    plans=[(_estimate(tree,v['unit_id']),v) for v in selected]
    def rp(rows):
        return sum(v.get('research_rp') or 0 for v in rows)
    route,goal=min(plans,key=lambda pair:rp(pair[0]))
    uid=goal['unit_id']
    def name(i):
        return _unit_name(units[i],zh)
    intro=('按零进度、历史模式估算，到 **%s**（BR %s）约需 **%s RP**，共 %d 辆。' if zh else
           'Starting from zero, **%s** (RB %s) takes about **%s RP** across %d vehicles.')
    lines=[intro%(name(uid),goal['battle_rating_rb'],format(rp(route),','),len(route))]
    if auto_target:
        lines.append(('“顶级”指该系可研发%s在历史模式下的最高 BR，这里是 %s。'%
                      ('主战坦克' if kind=='ground' else '载具',goal['battle_rating_rb'])) if zh else
                     'Top tier means the highest RB battle rating (%s) among researchable %s in this tree.'%
                     (goal['battle_rating_rb'],'MBTs' if kind=='ground' else 'vehicles'))
    if len(plans)>1:
        lines.append(('对比这些目标的“快速研发”路线后，推荐 **%s**，因为它预计需要的总研发点最少。\n\n**其他目标从零开始的总消耗**' if zh else
                      'Quick Research estimates the lowest total cost for **%s**. Other targets from zero')%name(uid))
        for rows,v in sorted(plans,key=lambda pair:rp(pair[0])):
            if v['unit_id']!=uid:
                lines.append('- %s · %s RP'%(name(v['unit_id']),format(rp(rows),',')))
    lines.append('\n**分级研发路线**' if zh else '\n**Research route by rank**')
    for tier,entries in itertools.groupby(route,lambda v:v['rank']):
        rows=list(entries)
        lines.append('- %s · %s RP · %s'%(tier,format(rp(rows),','),('、' if zh else ', ').join(name(v['unit_id']) for v in rows)))
    path,cur=[],uid
    route_ids={v['unit_id'] for v in route}
    while cur in route_ids and cur not in path:
        path.append(cur)
        req=units[cur].get('requirement_id')
        cur=req if req in route_ids else next((v['unit_id'] for v in route if req and v.get('group_id')==req),None)
    lines.append(('目标主线' if zh else 'Target line')+' · '+' → '.join(name(i) for i in reversed(path)))
    lines.append(('前期优先研究主线，按等级用低消耗载具补足解锁数量。中期先检查载具组，组内未列出的型号可以跳过。后期先满足目标等级的解锁条件，再集中研发目标车。已有进度时，勾选已有载具后点“快速研发”重算。' if zh else
                  'Start on the target line and fill rank quotas with low-cost vehicles. Skip unlisted folder variants. Once the last rank opens, focus on the target. Select owned vehicles and use Quick Research to recalculate.'))
    return '\n'.join(lines),uid


def _tree_link(uid,zh):
    u=_local('trees',_trees)[0][uid]
    params=urllib.parse.urlencode(dict(vehicle=uid,country=u['country'],type=u['kind']))
    return '[%s%s](https://wtwiki.pw/%stree/?%s)'%(_unit_name(u,zh),' 详情' if zh else ' details','' if zh else 'en/',params)


def _speed(uid,zh,mode):
    root=_SITE/'vehicle-details'
    key=_json_file(root/'index.json')['tabs']['specifications']
    path=root/('specifications-'+key)/(uid+'.json')
    if not path.is_file():
        return ''
    record=_json_file(path)
    parts=[]
    for field,label in [('forward_speed','前进极速' if zh else 'Top speed'),('reverse_speed','倒车极速' if zh else 'Reverse speed'),('max_speed','最大速度' if zh else 'Maximum speed')]:
        data=record.get(field)
        if not isinstance(data,dict):
            continue
        value=data.get(mode)
        if isinstance(value,dict):
            value=value.get('maximum')
        if isinstance(value,(float,int)):
            parts.append('%s **%s %s**'%(label,value,data.get('unit','')))
    return mode.upper()+' · '+'，'.join(parts) if parts else ''


def _following(uid,units,zh):
    u=units[uid]
    folder=u.get('group_id')
    peers=[v for v in units.values() if folder and v.get('group_id')==folder and v['country']==u['country'] and v['kind']==u['kind']]
    first=min(peers,key=lambda v:v.get('group_position') or 999) if peers else None
    def display(v):
        return '%s (BR %s)'%(_unit_name(v,zh),v['battle_rating_rb'])
    def after(req):
        return [v for v in units.values() if v.get('requirement_id')==req and v['country']==u['country'] and v['kind']==u['kind']]
    direct=after(uid)
    outside=after(folder) if folder else []
    lines=[]
    if len(peers)>1:
        lines.append(('%s 在 %s 载具组内。' if zh else '%s is in the %s folder.')%(_unit_name(u,zh),_unit_name(first,zh)))
    if direct:
        lines.append(('直接后续为 ' if zh else 'Direct successor: ')+' / '.join(map(display,direct)))
    if outside:
        following=' / '.join(map(display,outside))
        if len(outside)==1:
            next_rows=after(outside[0]['uid'])
            if next_rows:
                following+=' → '+' / '.join(map(display,next_rows))
        lines.append(('组后研发顺序为 ' if zh else 'After the folder: ')+following)
    if not direct and not outside:
        lines.append('当前版本未列出后续研发载具。' if zh else 'No subsequent research vehicle is listed in this release.')
    return '\n'.join(lines)


def _ammo_link(q,zh):
    key=_compact(q)
    with _LOCK:
        cat=_catalogue()
        candidates=[(len(_compact(e['name'])),rid,e) for rid,e in cat.rows.items() if rid[0]=='ammunition'
                    and len(_compact(e['name']))>=3 and _compact(e['name']) in key and any(c.isdigit() for c in e['name'])]
        if not candidates:
            return _page('gamedata',zh)
        size=max(s for s,_,_ in candidates)
        return ' · '.join(_link(rid,e['name']+(' 拆包' if zh else ' data')) for s,rid,e in candidates if s==size)


def _intents(q):
    tests = [
        ('winrates',r'胜率|勝率|win[ -]?rates?|主战坦克排行'),
        ('market',r'市场指数|涨幅|跌幅|涨得最多|涨最多|market index|top (gainer|loser)'),
        ('penetration',r'穿深|穿甲能力|penetration'),
        ('range',r'射程|missile range|\brange\b'),
        ('map',r'(?:陆战|空战|地面|所有|哪些|列表|有什么).*地图|地图.*(列表|哪些|多少|有哪)|\b(?:ground|air) maps\b|\b(?:what|which|list)\b.*\bmaps\b'),
        ('tree',r'(?<![a-z])br(?![a-z])|战斗权重|分房|权重|前置|先研发|研发链|研发路线|后续载具|后继|下一辆|battle rating|prerequisite|before.*research|最大速度|极速|最高速度|top speed|max(?:imum)? speed|successor|下一个载具|'+_COST_QUERY),
    ]
    # Broad prompts such as "What is ... and which maps ..." start before
    # the actual map question. Use the topic word to order answers and links.
    intents={name:match.start() for name,pattern in tests if (match:=re.search(pattern,q))}
    if 'map' in intents:
        intents['map']=re.search(r'地图|\bmaps\b',q).start()
    if 'range' in intents and re.search('拆包|字段|射程参数',q):
        del intents['range']
    plan=re.search(r'规划|省研发点|节省研发|最少研发|快速研发|research plan|cheapest route',q)
    if plan and re.search(r'研发|科技树|陆战|research|route',q):
        intents['plan']=min(plan.start(),intents.pop('tree',plan.start()))
    beginner=re.search('新手|刚入坑|beginner',q)
    if beginner and re.search('轻坦|轻型坦克|light tank',q) and re.search('主战|mbt|main battle',q):
        intents['beginner']=beginner.start()
    return sorted(intents,key=intents.get)


def _grounded(session,message,language):
    q=unicodedata.normalize('NFKC',message).casefold()
    zh=language.startswith('zh')
    intents=_intents(q)
    if not intents:
        return None
    with _DATA_LOCK:
        previous=_TOPIC.get(session)
        prior=previous[1] if previous and time.monotonic()-previous[0]<600 else None
    answers,links=[],[]
    uid=None
    for intent in intents:
        link=_page({'penetration':'gamedata','range':'missiles','beginner':'tree','plan':'tree'}.get(intent,intent),zh)
        try:
            if intent=='tree':
                text,uid=_tree_answer(q,zh,prior)
                if uid:
                    link=_tree_link(uid,zh)
            elif intent=='plan':
                text,uid=_plan(q,zh)
                if uid:
                    link=_tree_link(uid,zh)
            elif intent=='winrates':
                text,link=_rates(q,zh)
            elif intent=='beginner':
                text=('刚入门更建议先玩中型坦克，进入高等级后再试主战坦克。\n\n'
                      '- **中型和主战坦克**更适合练瞄准、利用掩体和选路线，失误时通常有更多调整机会。\n'
                      '- **轻坦**适合侦察和侧翼支援，装甲薄，更依赖地图经验。熟悉常见交战位置后再练会更容易。'
                      if zh else 'Start with medium tanks and move on to MBTs. They are more forgiving while you practise aiming and using cover. Try light tanks for scouting and flanking once you know the maps.')
            else:
                text={'market':_market,'penetration':_penetration,'range':_range_answer,'map':_maps}[intent](q,zh)
                if intent=='penetration':
                    link=_ammo_link(q,zh)
            if not text:
                text=('该项未查到对应记录，请核对型号或筛选范围。' if zh else 'No matching record for this part. Check the model or filter.')
        except (ValueError,TypeError,KeyError,OSError,IndexError,AttributeError) as e:
            _log('site lookup failed '+intent+' '+type(e).__name__)
            text='站内数据暂时无法读取，请稍后重试。' if zh else 'Site data is temporarily unavailable. Please retry.'
        answers.append(text)
        if link not in links:
            links.append(link)
    with _DATA_LOCK:
        if uid:
            _TOPIC[session]=(time.monotonic(),uid)
            if len(_TOPIC)>512:
                _TOPIC.popitem(last=False)
        else:
            _TOPIC.pop(session,None)
    with _LOCK:
        _SESSIONS.pop(session,None)
    return ['\n\n'.join(answers+[' · '.join(links)])],language


def _tree_answer(q,zh,previous):
    units,ids=_find_units(q)
    if not ids and previous and re.search(r'它的|该车|这辆|\bits (?:br|prerequisite)|^(那|它|前置|后续|历史|街机|全真|what about|and |rb|ab|sb)',q) and not re.search(r'[a-z][\w-]*\d',q):
        ids=[previous] if previous in units else []
    if len(ids)!=1:
        return _tree_single(q,zh,None)
    uid=ids[0]
    mode='ab' if re.search(r'街机|\bab\b',q) else 'sb' if re.search(r'全真|\bsb\b',q) else 'rb'
    unit=units[uid]
    label=(_NATIONS[unit['country']] if zh else unit['country'].upper())+' '+_unit_name(unit,zh)
    parts=[]
    if match:=re.search(r'(?<![a-z])br(?![a-z])|分房|权重|battle rating',q):
        parts.append((match.start(),' · '.join(m.upper()+' BR **'+str(unit.get('battle_rating_'+m) or '—')+'**' for m in [mode]+[x for x in ('ab','rb','sb') if x!=mode])))
    if match:=re.search(r'最高速度|最大速度|极速|top speed|max(?:imum)? speed',q):
        parts.append((match.start(),_speed(uid,zh,mode) or ('暂无该模式的速度记录。' if zh else 'No speed data for this mode.')))
    if match:=re.search(r'前置|前面|前一|之前|先研发|prerequisite|before|先研|解锁路线|研发路线|研发链',q):
        text,_=_tree_single(q,zh,uid)
        parts.append((match.start(),text.removeprefix(label).strip().removeprefix('的').replace('requires **','Requires **',1)))
    if match:=re.search(r'后续|后继|下一辆|下一个载具|unlocks|successor',q):
        parts.append((match.start(),_following(uid,units,zh)))
    if match:=re.search(_COST_QUERY,q):
        parts.append((match.start(),_vehicle_cost(unit)))
    if not parts:
        return _tree_single(q,zh,uid)
    return '**'+label+'**\n'+'\n'.join(text for _,text in sorted(parts)),uid



def _clean(text,zh):
    text=re.sub(r'^(?:(?:您好|你好|嗨)[！!，,。.\s]*)?(?:我是\s*(?:wtwiki\s*的?\s*)?(?:AI\s*)?助手[！!，,。.\s]*(?:很高兴为您服务[！!。\s]*)?)?(?:请问有什么(?:可以|能)帮(?:助)?[您你](?:的)?吗[？?。\s]*)?', '', text.strip(), flags=re.I)
    text=re.sub(r'^(?:请问)?(?:今天)?(?:有)?什么(?:是)?我?(?:可以|能)(?:为您做|帮助?|帮到)[您你]?(?:的)?吗[？?！!。\s]*','',text)
    text=re.sub(r'^(?:请问)?今天有什么我可以帮[您你]的吗[？?！!。\s]*','',text)
    text=re.sub(r'(?m)^\s*\d+[.、]\s*(\*\*[^*]+\*\*)[：:]?\s*$',r'\n\1',text)
    text=re.sub(r'(?m)^\s*\d+[.、]\s*(?=(?:\*\*)?(?:特点|适合新手|优点|缺点|建议)[：:])','- ',text)
    for token,cn,en in [('research_chain_before','前置研发链','prerequisites'),('unlocks_next','后续载具','successors')]:
        text=text.replace(token,cn if zh else en)
    text=re.sub(r'^(?:请问有什么可以帮您(?:的)?(?:吗)?|有什么可以帮您(?:的)?吗)[？?！!\s]*','',text)
    text=re.sub(r'^(?:hello|hi)[!, .]+(?:i(?: am|.m) (?:the |your )?wtwiki (?:ai )?assistant[!. ]*)?', '', text, flags=re.I)
    if 'wtwiki.pw/' not in text:
        sources=[(k,labels) for k,labels in _PAGES.items() if labels[0] in text or labels[1].lower() in text.lower()]
        if sources:
            text+='\n\n'+' · '.join(_page(k,zh) for k,_ in sources[:3])
    return text.strip()


def _ask(agent,session,message,language):
    with _DATA_LOCK:
        token,turns=_DIALOGS.get(session,(session,0))
    try:
        answers,lang=agent.ask(token,message,language)
    except UpstreamError as error:
        if error.status!=400 or 'token limit exceeded' not in error.detail.lower():
            raise
        token,turns=secrets.token_hex(16),0
        with _DATA_LOCK:
            _DIALOGS[session]=(token,0)
        answers,lang=agent.ask(token,message,language)
    with _DATA_LOCK:
        _DIALOGS[session]=(token,turns+1)
        _DIALOGS.move_to_end(session)
        if len(_DIALOGS)>512:
            _DIALOGS.popitem(last=False)
    clean=[_clean(t,lang.startswith('zh')) for t in answers]
    return [t for t in clean if t] or ['请告诉我想查询的内容。' if lang.startswith('zh') else 'What would you like to look up?'],lang

