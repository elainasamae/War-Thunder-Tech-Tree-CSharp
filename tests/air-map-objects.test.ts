import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AirGroundUnits, replayAirfield } from '../src/replays/air-ground-units';
import { AirMapObjects, missionLayoutBands, bombingBaseSummary, groundRepresentatives, layoutMarkers, limitBombingBases, replayMarkers } from '../src/maps/AirMapObjects';
import { targetSize } from '../src/maps/AirTargetSymbols';
import type { AirBattleMap, MissionLayout } from '../src/maps/airReplayMap';
import { airMapListRating, airMissionLabels, airRatingFor, defaultAirMission, runwayLines } from '../src/maps/airReplayMap';

test('all air mission options have distinct localized labels and preserve their mission order', () => {
  const {maps}: {maps:AirBattleMap[]} = JSON.parse(readFileSync('Data/maps/air-replay.json','utf8'));
  const english = JSON.parse(readFileSync('src/shared/site-messages.en.json', 'utf8'));
  for (const map of maps) {
    const layouts = JSON.parse(readFileSync('Data'+map.objects,'utf8'));
    const labels = airMissionLabels(map,layouts);
    const translated = airMissionLabels(map, layouts, 'en', text => english[text] ?? text);
    assert.equal(new Set(translated).size, map.missions.length, map.level);
    for (const label of translated) assert.doesNotMatch(label, /\p{Script=Han}/u, map.level);
    assert.equal(new Set(labels).size,map.missions.length,map.level);
    for (const [i,id] of map.missions.entries()) {
      assert.match(map.missionNames?.[id] ?? '',/\p{Script=Han}/u,id);
      assert.ok(labels[i].includes(map.missionNames![id]) && !labels[i].includes(id),id);
    }
  }
  const afghan = maps.find(m=>m.level==='air_afghan')!;
  const layouts = JSON.parse(readFileSync('Data'+afghan.objects,'utf8'));
  const labels = airMissionLabels(afghan,layouts);
  assert.equal(labels[afghan.missions.indexOf('air_afghan_alt_bfd_norespawn')],'历史 · 【架空历史】阿富汗');
  assert.deepEqual(labels.filter(s=>s.startsWith('历史 · 【军事行动】阿富汗')),['历史 · 【军事行动】阿富汗 1','历史 · 【军事行动】阿富汗 2']);
  const legacy = {...afghan,missionNames:undefined};
  assert.ok(airMissionLabels(legacy,layouts).includes('历史 · [Alternate History] Afghanistan'));
  assert.ok(airMissionLabels(legacy).every(label=>/^任务 \d+$/.test(label)));
});

test('each side shows its own three or four historical bases and keeps the configured ground units',()=>{
  const maps:AirBattleMap[]=JSON.parse(readFileSync('Data/maps/air-replay.json','utf8')).maps;
  for (const [mission,expected] of [['air_afghan_alt_bfd_norespawn',4],['air_denmark_bfd_norespawn',4],['kursk_prohorovka_bfd_norespawn',3]] as const) {
    const map=maps.find(m=>m.missions.includes(mission))!;
    const layout=JSON.parse(readFileSync('Data'+map.objects,'utf8'))[mission];
    const markers=layoutMarkers(layout,36,map.runwayModels);
    const visible=limitBombingBases(markers);
    const bases=groundRepresentatives(visible,300).map(g=>g.marker).filter(m=>m.kind==='base');
    assert.equal(bases.length,expected*2);
    for(const t of [1,2]) assert.equal(bases.filter(m=>m.team===t).length,expected);
    assert.equal(bombingBaseSummary(visible),`蓝方战区 ${expected} 个，红方战区 ${expected} 个。`);
    assert.deepEqual(visible.filter(m=>m.kind!=='base'),markers.filter(m=>m.kind!=='base'));
  }
});

test('replay bases enter and leave the four displayed slots with their actual lifetime',()=>{
  const units=Array.from({length:5},(_,i)=>({kind:'base',team:2,id:i,vehicle:'base',points:[i===4?200:0,i*100,0],until:i===0?100:undefined}));
  units.push({...units[0],id:5,team:1,until:undefined}, {...units[1],id:6});
  const ids=(time:number)=>limitBombingBases(replayMarkers(units,time)).map(m=>m.id);
  assert.deepEqual(ids(0),[0,1,2,3,5]);
  assert.deepEqual(ids(10000),[1,2,3,5]);
  assert.deepEqual(ids(20000),[1,2,3,4,5]);
  assert.deepEqual(ids(-1),[]);
  assert.equal(bombingBaseSummary(limitBombingBases(replayMarkers(units,10000))),'蓝方战区 1 个，红方战区 3 个。');
});

test('Denmark keeps its central contacts legible at 173% and exposes unit types on close zoom', () => {
  const {maps} = JSON.parse(readFileSync('Data/maps/air-replay.json','utf8'));
  const map = maps.find((m:AirBattleMap)=>m.level==='air_denmark');
  const layout = JSON.parse(readFileSync('Data'+map.objects,'utf8')).air_denmark_bfd_norespawn;
  const markers = limitBombingBases(layoutMarkers(layout,29,map.runwayModels));
  const render = (pixel:number,zoom:number) => renderToStaticMarkup(createElement('svg',null,
    createElement(AirMapObjects,{markers,pixel,zoom,selected:null,onSelect:()=>{}})));
  const overview = render(130,1.728), intermediate = render(52,4.3), detail = render(2,64);
  const groundCount = (s:string) => (s.match(/class="maps-ground-marker" data-kind="(?!base")/g) ?? []).length;
  assert.ok(groundCount(overview)>0 && groundCount(overview)<=16);
  assert.ok(groundCount(intermediate)>=groundCount(overview) && groundCount(intermediate)<=16);
  assert.ok(groundCount(detail)>groundCount(intermediate));
  for (const s of [overview,intermediate,detail]) {
    assert.equal((s.match(/href="#air-symbol-base"/g) ?? []).length,4);
    assert.equal((s.match(/href="#air-symbol-protect"/g) ?? []).length,4);
    for(const team of [1,2]) assert.match(s,new RegExp('队伍 '+team+' · (轻型碉堡|榴弹炮|自行防空炮)'));
  }
  for(const kind of ['lightPillbox','howitzer','spaa']) assert.ok(detail.includes('href="#air-symbol-'+kind+'"'));
});

test('nearby targets across a grid boundary share a symbol until zoom separates them', () => {
  const armor = {kind:'armor',team:1,x:58,z:-7};
  const base = {kind:'base',team:1,x:70,z:2};
  const enemy = {...armor,team:2};
  const isolated = {...armor,x:200};
  const markers = [armor,{...armor,x:70},enemy,isolated,base,{...base,kind:'field'}];
  const overview = groundRepresentatives(markers,1);
  assert.deepEqual(overview.map(g=>g.marker),[armor,enemy,isolated,base]);
  assert.equal(overview[0].count,2);
  assert.equal(groundRepresentatives(markers,0.1).length,5);
});

test('Falklands keeps the southern bases at their mission positions at both overview scales', () => {
  const maps:AirBattleMap[]=JSON.parse(readFileSync('Data/maps/air-replay.json','utf8')).maps;
  const map=maps.find(m=>m.level==='air_falklands')!;
  const layout=JSON.parse(readFileSync('Data'+map.objects,'utf8')).air_falklands_bfd_norespawn;
  const markers=layoutMarkers(layout,undefined,map.runwayModels);
  for (const metresPerPixel of [303,303/1.2]) {
    const visible=groundRepresentatives(markers,metresPerPixel);
    for (const [team,x,z] of [[2,1420,-12869],[1,15937,-8305]]) {
      assert.ok(visible.some(({marker:m})=>m.kind==='base' && m.team===team && m.x===x && m.z===z));
    }
  }
});

test('ground contacts must be close on the map and on screen to share a representative', () => {
  const marker={kind:'armor',team:1,x:0,z:0};
  const markers=[marker,{...marker,x:80},{...marker,x:1800}];
  const overview=groundRepresentatives(markers,300), detail=groundRepresentatives(markers,3);
  assert.deepEqual(overview.map(g=>g.count),[2,1]);
  assert.deepEqual(detail.map(g=>g.count),[1,1,1]);
});

test('in-match ground glyphs keep their HUD dimensions as the map zooms', () => {
  const markers = ['armor','aaa','base','vehicle','lightPillbox','howitzer','spaa','sam','fort'].map((kind,i)=>({kind,team:i%2+1,x:20000*i,z:0}));
  for (const pixel of [300,3]) {
    const markup = renderToStaticMarkup(createElement('svg',null,createElement(AirMapObjects,{markers,pixel,selected:null,onSelect:()=>{}})));
    const icons = [...markup.matchAll(/<use\b[^>]*>/g)].map(([use]) => [
      /href="#air-symbol-([^"]+)"/.exec(use)?.[1],
      /width="(\d+)"/.exec(use)?.[1], /height="(\d+)"/.exec(use)?.[1],
    ]);
    assert.deepEqual(icons,[['armor','9','6'],['aaa','10','9'],['vehicle','8','8'],['lightPillbox','9','9'],
      ['howitzer','10','9'],['spaa','13','11'],['sam','13','11'],['fort','9','9'],['protect','21','27']]);
  }
});

test('every pillbox uses the square structure icon and matching highlight, distinct from nearby guns', () => {
  const square = readFileSync('src/maps/air-symbols/pix_structure_radar.svg','utf8');
  const highlight = readFileSync('src/maps/air-symbols/pix_structure_radar_target.svg','utf8');
  for (const kind of ['lightPillbox','pillbox','heavyPillbox']) {
    assert.deepEqual(targetSize(kind), { image:square, selected:highlight, width:9, height:9 });
  }
  for (const kind of ['howitzer','aaa','spaa']) assert.notEqual(targetSize(kind).image,square);
});

test('Denmark distinguishes targetable units from trench scenery in the mission and cached replays', () => {
  const catalog = JSON.parse(readFileSync('Data/maps/air-replay.json','utf8'));
  const map = catalog.maps.find((m:AirBattleMap)=>m.level==='air_denmark');
  const layout = JSON.parse(readFileSync('Data'+map.objects,'utf8')).air_denmark_bfd_norespawn;
  const marks = layoutMarkers(layout,29,map.runwayModels);
  for (const [kind,count] of Object.entries({lightPillbox:8, howitzer:40, spaa:16, fort:0}))
    assert.equal(marks.filter(m=>m.kind===kind).length,count,kind);
  const original = [
    {kind:'fort',vehicle:'uk_bunker_light_fat'}, {kind:'fort',vehicle:'ussr_quest_large_art_noground'},
    {kind:'aaa',vehicle:'ussr_btr_152a'}, {kind:'armor',vehicle:'germ_flakpz_I_Gepard'}, {kind:'aaa',vehicle:'fr_crotale_ng'},
  ].map((u,id)=>({...u,id,team:2,points:[0,id*10,0]}));
  const replay = replayMarkers(original,1000,catalog.targetKinds);
  assert.deepEqual(replay.map(m=>m.kind),['lightPillbox','howitzer','spaa','spaa','sam']);
  const [site,...others]=groundRepresentatives(replay,50);
  assert.equal(others.length,0);
  assert.equal(site.marker,replay[0]);
  assert.equal(site.count,5);
  assert.deepEqual([...site.kinds!],['lightPillbox','howitzer','spaa','sam']);
  const draw=(pixel:number)=>renderToStaticMarkup(createElement('svg',null,createElement(AirMapObjects,{markers:replay,pixel,selected:null,onSelect:()=>{}})));
  const overview=draw(50),detail=draw(0.4);
  assert.equal((overview.match(/<use\b/g) ?? []).length,1);
  assert.ok(overview.includes('队伍 2 · 轻型碉堡、榴弹炮、自行防空炮、防空导弹车'));
  assert.doesNotMatch(overview, /<line\b|<g transform="translate/);
  assert.equal((detail.match(/<use\b/g) ?? []).length,5);
  for (const k of ['lightPillbox','howitzer','spaa','sam']) assert.ok(detail.includes('href="#air-symbol-'+k+'"'));
});

test('screen overlap hides crowded contacts and reveals their original positions on zoom', () => {
  const armor = {kind:'armor',team:1,x:0,z:0};
  const markers = [armor,{...armor,x:1200},{...armor,x:12000},{...armor,team:2,x:6000},
    {...armor,kind:'base',x:30000},{...armor,kind:'base',x:30100}];
  const draw = (pixel:number) => renderToStaticMarkup(createElement('svg',null,createElement(AirMapObjects,{markers,pixel,selected:null,onSelect:()=>{}})));
  const overview = draw(300), detail = draw(30);
  assert.equal((overview.match(/href="#air-symbol-armor"/g) ?? []).length,3);
  assert.equal((overview.match(/href="#air-symbol-protect"/g) ?? []).length,2);
  assert.equal((detail.match(/href="#air-symbol-armor"/g) ?? []).length,4);
  assert.ok(detail.includes('translate(1200 0)'));
});

test('the perspective changes the base symbol, not the mission position or team', () => {
  const markers = [{kind:'base',team:2,x:40,z:60},{kind:'field',team:1,x:-40,z:0}];
  for (const blueTeam of [1,2]) {
    const svg=renderToStaticMarkup(createElement('svg',null,createElement(AirMapObjects,{
      markers,blueTeam,pixel:1,selected:null,onSelect:()=>{},
    })));
    assert.match(svg,/translate\(40 -60\).*队伍 2 · 基地/);
    assert.match(svg,/class="air-airfield-mark"/);
    assert.ok(svg.includes(blueTeam===2 ? 'href="#air-symbol-protect"' : 'href="#air-symbol-base"'));
    assert.equal(bombingBaseSummary(markers,blueTeam),blueTeam===2?'蓝方战区 1 个，红方战区 0 个。':'蓝方战区 0 个，红方战区 1 个。');
  }
});

test('Vietnam previews only the ground formations for the selected BR including the default layout',()=>{
  const maps:AirBattleMap[]=JSON.parse(readFileSync('Data/maps/air-replay.json','utf8')).maps;
  const map=maps.find(m=>m.level==='air_vietnam')!;
  const layout:MissionLayout=JSON.parse(readFileSync('Data'+map.objects,'utf8')).air_vietnam_generic_bfd_norespawn;
  const bands=missionLayoutBands(layout);
  for(const start of [0,5,9,14,20,25,29]) assert.ok(bands.some(b=>b.min===start));
  const ordinary=(rank?:number)=>layoutMarkers(layout,rank).filter(m=>m.kind!=='field' && m.kind!=='base');
  for(const band of bands) {
    const expected=layout.markers.filter(([kind,,,,min=0,max=100])=>
      kind!=='field' && kind!=='base' && min<=band.min && max>=band.min).map(row=>row.slice(0,4));
    const markers=ordinary(band.min);
    assert.equal(markers.length,64);
    assert.deepEqual(markers.map(m=>[m.kind,m.team,m.x,m.z]),expected);
  }
  assert.deepEqual(ordinary(),ordinary(29));
  assert.notDeepEqual(ordinary(0),ordinary(29));
  const markers=limitBombingBases(layoutMarkers(layout,29));
  for(const pixel of [223,393]) {
    const home=renderToStaticMarkup(createElement('svg',null,
      createElement(AirMapObjects,{markers,pixel,zoom:1,selected:null,onSelect:()=>{}})));
    const ground=[...home.matchAll(/<g class="maps-ground-marker" data-kind="(?!base")[^>]+>/g)].map(m=>m[0]);
    assert.ok(ground.length<16);
    for(const team of [1,2]) assert.ok(ground.some(m=>m.includes('队伍 '+team)));
  }
});

test('both the recorder and map use the lifetime of each spawned entity when a unit ID is reused', () => {
  const history = new AirGroundUnits();
  const s = { uid:2,entity:1,team:1,x:100,z:200,vehicle:'test',kind:'armor' };
  history.spawn(s,1000);
  history.position(2,3000,160,240);
  history.spawn({...s,entity:3,x:620},4000);
  history.remove(1,5000);
  history.killed(2,6500);
  const units=[...history.units.values()];
  assert.deepEqual(replayMarkers(units,900),[]);
  assert.deepEqual(replayMarkers(units,3900).map(p=>p.x),[160]);
  assert.deepEqual(replayMarkers(units,4100).map(p=>p.x),[620]);
  assert.deepEqual(replayMarkers(units,6500),[]);
});
test('the recorded airfield matrix contains the game world position', () => {
  const data = Buffer.from('025839d00001000e6900064000000f74315f6169726669656c645f746f701d64796e61665f70675f316c696e655f333030305f756e6976657273616cde9141bf000000000188273f000000000000803f00000000018827bf00000000de9141bfe66f35c761408144e6301a4780001234587c780088003280','hex');
  const {model,tm,...field}=replayAirfield(data)!;
  assert.deepEqual(field,{name:'t1_airfield_top',team:1,x:-46448,z:39473});
  assert.equal(model,'dynaf_pg_1line_3000_universal');
  const [runway]=runwayLines({model:model!,tm:tm!},{[model!]:[[1700,0,-208.5,-1500,0,-208.5]]});
  assert.ok(Math.abs(Math.hypot(runway[2]-runway[0],runway[3]-runway[1])-3200)<2);
  assert.equal(replayAirfield(new Uint8Array(64)),undefined);
});
test('every catalog mission has its own layout and conditional airfields respect room rank', () => {
  const maps: AirBattleMap[]=JSON.parse(readFileSync('Data/maps/air-replay.json','utf8')).maps;
  for (const m of maps) {
    assert.ok(m.objects);
    const layouts=JSON.parse(readFileSync('Data'+m.objects,'utf8')) as Record<string,MissionLayout>;
    assert.deepEqual(Object.keys(layouts).sort(),[...m.missions].sort());
    for (const layout of Object.values(layouts)) {
      assert.ok(layout.replayTitle);
      for(const mark of layout.markers.filter(p=>p[0]==='field')) assert.ok(runwayLines(mark[6],m.runwayModels).length);
    }
  }
  const sample: MissionLayout = {mode:'historical',markers:[['field',1,100,200,0,28],['field',1,400,500,29,50],['base',2,100,300]]};
  assert.deepEqual(layoutMarkers(sample,39).map(p=>p.x),[400,100]);
});
test('air BR samples respect difficulty and distinguish same-title variants from map-wide observations',()=>{
  const op={mode:'historical',replayTitle:'[Operation] Afghanistan',markers:[]};
  const layouts={a:op,b:op,c:{...op,replayTitle:'[Alternate History] Afghanistan'},d:{...op,mode:'arcade'}};
  const ratings={windowDays:60,missions:[{title:' [Operation] Afghanistan',mode:'realistic',n:40,min:11.3,max:15}]};
  assert.equal(airRatingFor(ratings,layouts,'a')?.scope,'同名任务');
  assert.deepEqual(airRatingFor(ratings,layouts,'c'),{scope:'同图同模式',n:40,min:11.3,max:15});
  assert.equal(airRatingFor(ratings,layouts,'d'),undefined);
});

test('sidebar ratings use each map’s own sampled mode even before its mission layout loads',()=>{
  const maps:AirBattleMap[]=JSON.parse(readFileSync('Data/maps/air-replay.json','utf8')).maps;
  const sinai=maps.find(m=>m.level==='avg_egypt_sinai')!;
  const volok=maps.find(m=>m.level==='avg_volokolamsk')!;
  const archive={windowDays:60,missions:[
    {mode:'arcade',title:sinai.ratingTitles!.arcade[0],min:2.7,max:14,n:15},
    {mode:'realistic',title:sinai.ratingTitles!.historical[0],min:3.3,max:15,n:790},
    {mode:'realistic',title:volok.ratingTitles!.arcade[0],min:1,max:5,n:3},
  ]};
  assert.equal(airMapListRating(sinai,archive).label,'3.3–15.0');
  assert.match(airMapListRating(sinai,archive).title,/历史.*790 场/);
  const arcadeOnly={...archive,missions:archive.missions.slice(0,1)};
  assert.match(airMapListRating(sinai,arcadeOnly).title,/街机.*15 场/);
  assert.equal(airMapListRating(sinai,arcadeOnly).label,'2.7–14.0');
  assert.equal(airMapListRating(volok,archive).label,'暂无样本');
  assert.equal(airMapListRating(volok).label,'加载中');
  assert.equal(airMapListRating(volok,null).label,'暂不可用');
});

test('Falklands previews one pair of airports per side from the same BR layout as the recorded matches',()=>{
  const maps:AirBattleMap[]=JSON.parse(readFileSync('Data/maps/air-replay.json','utf8')).maps;
  const map=maps.find(m=>m.level==='air_falklands')!;
  const layout=JSON.parse(readFileSync('Data'+map.objects,'utf8')).air_falklands_bfd_norespawn as MissionLayout;
  assert.deepEqual(missionLayoutBands(layout),[{min:0,max:28},{min:29,max:50}]);
  const sites=(rank?:number)=>layoutMarkers(layout,rank).filter(m=>m.kind==='field').map(m=>[m.team,m.x,m.z]).sort();
  assert.deepEqual(sites(28),[[1,33301,8690],[1,23894,-8181],[2,-20070,-6893],[2,-9332,6131]].sort());
  assert.deepEqual(sites(29),[[1,51424,15662],[1,32740,8651],[2,-35866,-22408],[2,-20174,-6689]].sort());
  assert.deepEqual(sites(),sites(29));
});

test('neutral airports are independent of both quotas and named player fields precede AI strips',()=>{
  const layout:MissionLayout={mode:'historical',markers:[]};
  for(const team of [1,0,2]) for(const [x,name] of ['ai_airfield','airfield','airfield_reload'].entries()){
    layout.markers.push(['field',team,x,100,0,100,{line:[x,0,x,10],name}]);
  }
  const markers=layoutMarkers(layout);
  for(const team of [1,2]) assert.deepEqual(markers.filter(p=>p.team===team).map(p=>p.x),[1,2]);
  assert.equal(markers.filter(p=>p.team===0).length,3);
});

test('a map opens with a realistic operation, the battles its battle ratings in the list come from', () => {
  const layout = (mode: string, replayTitle: string, kind = 'field') => ({ mode, replayTitle, markers: [[kind, 1, 0, 0]] }) as unknown as MissionLayout;
  const layouts = {
    ad: layout('arcade', '[Air Domination] Afghanistan', 'zone'), i2m: layout('enduring_confrontation', '[Enduring Confrontation] Afghanistan'),
    alt: layout('historical', '[Alternate History] Afghanistan'), op: layout('historical', '[Operation] Afghanistan'),
  };
  assert.equal(defaultAirMission(['ad', 'i2m', 'alt', 'op'], layouts), 'op');
  assert.equal(defaultAirMission(['ad', 'i2m', 'alt'], layouts), 'alt');
  assert.equal(defaultAirMission(['ad', 'i2m'], layouts), 'i2m');
  assert.equal(defaultAirMission(['ad'], layouts), 'ad');
  assert.equal(defaultAirMission(['first', 'second'], null), 'first');
});
