import json, glob, os, re, html, shutil
from urllib.parse import quote
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
SRC = str(ROOT / 'Data')
OUT = str(ROOT / 'artifacts' / 'seo')
CAT={'ground':('ground','陆战载具'),'aviation':('air','空战载具'),'helicopter':('helicopter','直升机'),'ship':('ship','海军舰艇'),'boat':('boat','海军舰艇')}
vehicles=[]
for f in sorted(glob.glob(SRC+'/*-*.json')):
    if '-mods' in f: continue
    try: d=json.load(open(f,encoding='utf8'))
    except: continue
    if not isinstance(d,dict) or d.get('vehicle_type') not in CAT or not isinstance(d.get('vehicles'),list): continue
    for v in d['vehicles']:
        if not v.get('vehicle'): continue
        vehicles.append((d,v))
print('vehicles',len(vehicles))
def slug(name):
    s=name.strip().replace(' ','_')
    s=re.sub(r'[\\/:*?"<>|#%]+','',s)
    return s
# dedupe
seen={}
items=[]
for d,v in vehicles:
    cat,catname=CAT[d['vehicle_type']]
    s=slug(v['vehicle'])
    key=(cat,s.lower())
    if key in seen:
        s2=f"{s}_({d['country']})"
        if (cat,s2.lower()) in seen: s2=f"{s}_({v.get('unit_id','x')})"
        s=s2
    seen[(cat,s.lower())]=1
    items.append((cat,catname,s,d,v))
os.makedirs(OUT, exist_ok=True)
CSS="body{font-family:system-ui,-apple-system,'PingFang SC','Microsoft YaHei',sans-serif;background:#f4f6f8;color:#17202a;margin:0}main{max-width:880px;margin:0 auto;padding:32px 20px 64px}a{color:#2563eb;text-decoration:none}a:hover{text-decoration:underline}.card{background:rgba(255,255,255,.82);backdrop-filter:blur(16px);border:1px solid #e3e8ef;border-radius:18px;padding:24px;box-shadow:0 10px 30px rgba(20,40,80,.07)}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:9px 10px;border-bottom:1px solid #e8edf3}th{color:#5b6b7c;width:38%}img{max-width:320px;width:100%}.links a{display:inline-block;margin:4px 10px 4px 0}nav{margin-bottom:18px;color:#5b6b7c}"
def page(title,desc,canonical,body):
    return f"""<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)}</title><meta name="description" content="{html.escape(desc)}">
<link rel="canonical" href="{canonical}"><meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="website"><meta property="og:site_name" content="WTWIKI"><meta property="og:title" content="{html.escape(title)}"><meta property="og:description" content="{html.escape(desc)}"><meta property="og:url" content="{canonical}">
<style>{CSS}</style></head><body><main>{body}</main></body></html>"""
by_cat={}
for it in items: by_cat.setdefault(it[0],[]).append(it)
urls=[]
for cat,catname,s,d,v in items:
    name=v['vehicle']; country=d.get('country',''); cls=(v.get('classification') or {}).get('name_zh') or (v.get('classification') or {}).get('name','')
    br_rb=v.get('battle_rating_rb',''); br_ab=v.get('battle_rating_ab',''); br_sb=v.get('battle_rating_sb','')
    title=f"{name} 战雷数据（{country}{cls}）| WTWIKI"
    desc=f"{name} 是战争雷霆（War Thunder）{country}{catname}，等级 {v.get('rank','')}，历史模式 BR {br_rb}，街机 BR {br_ab}。查看研发、购买价格与载具数据。"
    canonical=f"https://wtwiki.pw/{cat}/{quote(s)}"
    rows=[('载具名称',name),('国家/阵营',country),('类型',cls or catname),('等级',v.get('rank','')),('街机 BR',br_ab),('历史 BR',br_rb),('全真 BR',br_sb),('研发 RP',v.get('research_display','')),('购买银狮',v.get('purchase_display',''))]
    tr=''.join(f"<tr><th>{k}</th><td>{html.escape(str(val))}</td></tr>" for k,val in rows if val not in ('',None))
    img=f'<p><img src="{html.escape(v["image_url"])}" alt="{html.escape(name)}" loading="lazy"></p>' if v.get('image_url') else ''
    related=[x for x in by_cat[cat] if x[3].get('country_code')==d.get('country_code') and x[2]!=s][:12]
    rel=''.join(f'<a href="/{cat}/{quote(x[2])}">{html.escape(x[4]["vehicle"])}</a>' for x in related)
    body=f"""<nav><a href="/">WTWIKI 首页</a> / <a href="/{cat}/">{catname}索引</a> / {html.escape(name)}</nav>
<div class="card"><h1>{html.escape(name)} 战雷数据</h1><p>{html.escape(desc)}</p>{img}<table>{tr}</table>
<p class="links"><a href="/tree/">科技树与研发计算器</a><a href="/winrates/">载具胜率</a><a href="/market/">市场数据</a></p>
<h2>同阵营{catname}</h2><p class="links">{rel}</p></div>"""
    os.makedirs(f"{OUT}/{cat}",exist_ok=True)
    open(f"{OUT}/{cat}/{s}.html",'w',encoding='utf8').write(page(title,desc,canonical,body))
    urls.append(canonical)
for cat,lst in by_cat.items():
    catname=lst[0][1]
    links=''.join(f'<a href="/{cat}/{quote(s)}">{html.escape(v["vehicle"])}</a>' for _,_,s,d,v in lst)
    body=f"""<nav><a href="/">WTWIKI 首页</a> / {catname}索引</nav><div class="card"><h1>战争雷霆{catname}索引</h1>
<p>WTWIKI 收录 {len(lst)} 辆{catname}，点击查看等级、BR、研发与购买数据。</p><p class="links">{links}</p></div>"""
    open(f"{OUT}/{cat}/index.html",'w',encoding='utf8').write(page(f"战争雷霆{catname}索引 | WTWIKI",f"战争雷霆（War Thunder）{catname}完整索引，共 {len(lst)} 辆，含 BR 与研发数据。",f"https://wtwiki.pw/{cat}/",body))
    urls.append(f"https://wtwiki.pw/{cat}/")
# sitemaps
def sm(us):
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join(f"<url><loc>{html.escape(u)}</loc></url>\n" for u in us)+'</urlset>\n'
open(OUT+'/sitemap-vehicles.xml','w',encoding='utf8').write(sm(urls))
shutil.copy(SRC+'/sitemap.xml',OUT+'/sitemap-tools.xml')
open(OUT+'/sitemap.xml','w',encoding='utf8').write('''<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<sitemap><loc>https://wtwiki.pw/sitemap-tools.xml</loc></sitemap>
<sitemap><loc>https://wtwiki.pw/sitemap-vehicles.xml</loc></sitemap>
</sitemapindex>
''')
print('pages',len(items),'urls',len(urls))
# aliases for previously indexed names
ALIASES=[('air','F-16C_Block_50','F-16CM'),('ground','虎王II_(H)','Tiger_II'),('air','A6M5_乙','A6M5_Otsu')]
for cat,alias,target in ALIASES:
    src=f"{OUT}/{cat}/{target}.html"
    if os.path.exists(src): shutil.copy(src,f"{OUT}/{cat}/{alias}.html")
