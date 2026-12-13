import { chineseSite, uiText } from '../shared/site-language';
import { createElement, StrictMode, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { renderSite } from '../shared/render-site';
import { Eye, EyeOff, Play, RotateCcw, Repeat, ShieldCheck } from 'lucide-react';
import { SiteHeader } from '../shared/SiteHeader';
import { useVehicleNames } from '../shared/vehicle-display-names';
import { buildModel, defaultSlopes, ROLE_LABELS, ZONE_LABELS, type DamageMesh, type Geometry, type Target, type Vec3, type Zone } from './model';
import { FAMILY_LABELS, simulate, simulateMany, type Shell, type ShotResult, type Statistics } from './sim';
import { prepareTarget, simulateGame, simulateGameMany, type TankDoc } from './engine';
import { armorPower, DEFAULT_XRAY_COLORS, type DamageModel, type GameBullet, type Points } from './game';
import { ShotScene, type CameraView, type ShotSceneHandle } from './ShotScene';
import { exteriorAssets, type ExteriorView } from './exteriorView';
import type { ExteriorDamageHistory } from './exteriorDamage';
import { replayPartGroups } from './hitInspectionStyle';
import { ReplayCrewStatus } from './ReplayCrewStatus';
import { GroundVehiclePicker } from './VehiclePicker';
import { GaragePage } from './GaragePage';
import './styles.css';

interface Attacker { id: string; name: string; type?: string; rank?: number; weapon: string; shells: Shell[] }
// For now only modern vehicles (tech-tree rank VII and above) are offered; the data keeps all ranks.
const MIN_RANK = 7;
const modern = (vehicle: { rank?: number }) => (vehicle.rank ?? 0) >= MIN_RANK;
const VIEWS: [CameraView, string][] = [['oblique', '斜侧'], ['front', '正面'], ['side', '侧面'], ['rear', '后方'], ['top', '俯视']];
const STATE_LABELS = { ok: '完好', damaged: '受损', destroyed: '摧毁' } as const;
const OUTCOME_LABELS = { miss: '未命中', ricochet: '跳弹', noPen: '未击穿', pen: '击穿' } as const;
function ShotPage({ switcher }: { switcher: ReactNode }) {
  const vehicleNames = useVehicleNames();
  const params = new URLSearchParams(location.search);
  const [targets, setTargets] = useState<(Target & { dm?: string })[]>([]);
  const [attackers, setAttackers] = useState<Attacker[]>([]);
  // The game's damage-model tables and every round's own parameters.
  const [damageModel, setDamageModel] = useState<DamageModel | null>(null);
  const colors = damageModel?.xrayColors ?? DEFAULT_XRAY_COLORS;
  const swatch = (color: number) => ({ backgroundColor: '#' + color.toString(16).padStart(6, '0') });
  const [bullets, setBullets] = useState<Record<string, GameBullet>>({});
  const [error, setError] = useState('');
  const [attackerId, setAttackerId] = useState(params.get('a') ?? '');
  const [shellName, setShellName] = useState(params.get('s') ?? '');
  const [targetId, setTargetId] = useState(params.get('t') ?? '');
  const [range, setRange] = useState(Number(params.get('r')) || 1000);
  const [viewMode, setViewMode] = useState<'exterior' | 'protection' | 'xray'>('exterior');
  const [exteriorShot, setExteriorShot] = useState<{ count: number; hit: boolean; history: ExteriorDamageHistory } | null>(null);
  const [visibleCrewGroups, setVisibleCrewGroups] = useState(0);
  const [rawResult, setResult] = useState<ShotResult | null>(null);
  const [stats, setStats] = useState<Statistics | null>(null);
  const [hover, setHover] = useState<Zone | null>(null);
  const lastShot = useRef<{ origin: Vec3; direction: Vec3 } | null>(null);
  const seed = useRef(1);
  const scene = useRef<ShotSceneHandle>(null);
  const exterior = useRef<ExteriorView>(null);

  useEffect(() => {
    Promise.all(['/shot/targets.json', '/shot/attackers.json'].map((url) => fetch(url).then((r) => { if (!r.ok) throw Error('模拟数据加载失败'); return r.json(); })))
      .then(([t, a]) => {
        const targetList: Target[] = t.targets.filter(modern), attackerList: Attacker[] = a.attackers.filter(modern);
        setTargets(targetList); setAttackers(attackerList); setBullets(a.bullets ?? {});
        setTargetId((id) => id && targetList.some((x) => x.id === id) ? id : (targetList.find((x) => x.name === '豹 2A6') ?? targetList[0]).id);
        setAttackerId((id) => id && attackerList.some((x) => x.id === id) ? id : (attackerList.find((x) => x.name === 'T-90M') ?? attackerList[0]).id);
      })
      .catch((e) => setError(e.message));
    fetch('/shot/damage-model.json').then((r) => (r.ok ? r.json() : null)).then(setDamageModel).catch(() => undefined);
  }, []);
  const attacker = attackers.find((a) => a.id === attackerId);
  // Default to the most armour-piercing kinetic round, as players usually would.
  const preferred = ['apfsds', 'apds', 'apcr', 'ap', 'aphe', 'heat', 'hesh', 'he'];
  const shell = attacker?.shells.find((s) => s.name === shellName) ?? [...(attacker?.shells ?? [])].sort((a, b) => preferred.indexOf(a.family) - preferred.indexOf(b.family))[0];
  const damageHistory = useMemo<ExteriorDamageHistory>(() => ({}), [targetId, attackerId, shell, range]);
  const target = targets.find((t) => t.id === targetId);
  const exteriorUrl = exteriorAssets[targetId];
  // Plate angles are not in the game files: start from the estimate, let the user correct it.
  const [slopes, setSlopes] = useState<{ upper: number; lower: number } | null>(null);
  useEffect(() => { setSlopes(null); }, [targetId]);
  // Geometry measured from the game's damage model, and the model's mesh, loaded per target.
  const [measuredIds, setMeasuredIds] = useState<Set<string> | null>(null);
  const [indexFailed, setIndexFailed] = useState(false);
  const [geometry, setGeometry] = useState<{ id: string; data?: Geometry; mesh?: DamageMesh; doc?: TankDoc } | null>(null);
  useEffect(() => {
    fetch('/shot/geometry/index.json').then((r) => {
      if (!r.ok) throw Error('车辆内构目录未能加载');
      return r.json();
    }).then((d) => setMeasuredIds(new Set(d.vehicles))).catch(() => { setIndexFailed(true); setMeasuredIds(new Set()); });
  }, []);
  useEffect(() => {
    // The vehicle's own file (part strengths, what each part does when hit) is named in the target list.
    if (!targetId || !targets.length || !measuredIds?.has(targetId) || geometry?.id === targetId) return;
    const controller = new AbortController();
    // The damage model mesh is optional: without it the page falls back to the schematic shape.
    const load = (url: string) => fetch(url, { signal: controller.signal }).then((r) => (r.ok ? r.json() : null));
    const dm = targets.find((t) => t.id === targetId)?.dm;
    Promise.all([load(`/shot/geometry/${targetId}.json`), load(`/shot/mesh/${targetId}.json`).catch(() => null), dm ? load(dm).catch(() => null) : null])
      // A load cut short (the target changed) must not leave a model without its mesh.
      .then(([data, mesh, doc]) => { if (!controller.signal.aborted) setGeometry({ id: targetId, data: data ?? undefined, mesh: mesh ?? undefined, doc: doc ?? undefined }); })
      .catch(() => { if (!controller.signal.aborted) setGeometry({ id: targetId }); });
    return () => controller.abort();
  }, [targetId, measuredIds, geometry?.id, targets]);
  const measured = geometry?.id === targetId ? geometry.data : undefined;
  const damageMesh = geometry?.id === targetId ? geometry.mesh : undefined;
  const vehicleDoc = geometry?.id === targetId ? geometry.doc : undefined;
  const slope = slopes ?? (target ? defaultSlopes(target, measured) : { upper: 0, lower: 0 });
  const model = useMemo(() => (target ? buildModel(target, slope, measured, damageMesh) : null), [target, slope.upper, slope.lower, measured, damageMesh]);
  // The game's damage model of the target, ready for ray tracing (needs its mesh and its file).
  const gameTarget = useMemo(() => (model?.mesh && vehicleDoc && damageModel ? prepareTarget(model, vehicleDoc, damageModel) : null), [model, vehicleDoc, damageModel]);
  const bullet = shell?.bullet ? bullets[shell.bullet] : undefined;
  const gameShot = useMemo(() => (gameTarget && model && damageModel && shell && bullet ? { target: gameTarget, model, damage: damageModel, shell, bullet } : null),
    [gameTarget, model, damageModel, shell, bullet]);
  const powerAtRange = shell && bullet && damageModel ? armorPower(bullet, range, damageModel, shell.distances.map((d, i) => [d, shell.table[i]?.[0] ?? 0]) as Points) : undefined;
  // A result belongs to the model it was fired at; drop it for the render after the model changes.
  const result = rawResult && model && model.modules.every((m) => rawResult.modules[m.id]) ? rawResult : null;
  const inspectHit = exteriorShot?.hit && exteriorShot.history === damageHistory && viewMode !== 'xray';
  const hasInterior = useMemo(() => model?.mesh?.some(({ part }) => part.g === 'int' && part.i.length >= 3) ?? false, [model]);
  const hasCrewReplay = !!inspectHit && hasInterior;
  const replayGroups = useMemo(() => hasCrewReplay && model ? replayPartGroups(model) : undefined, [hasCrewReplay, model]);
  const xray = viewMode === 'xray';
  const showExterior = !!exteriorUrl && !xray;
  const showProtection = showExterior && viewMode === 'protection';
  const panelTitle = xray ? '车辆内构' : showProtection ? '防护概览' : '模拟结果';
  useEffect(() => { setExteriorShot(null); }, [attackerId, shell?.name, targetId, range]);

  useEffect(() => {
    const url = new URL(location.href);
    const set = (key: string, value?: string) => { if (value) url.searchParams.set(key, value); else url.searchParams.delete(key); };
    set('a', attackerId); set('s', shell?.name); set('t', targetId); set('r', String(range));
    history.replaceState(null, '', url);
  }, [attackerId, shell, targetId, range]);
  // A new matchup invalidates the previous result.
  useEffect(() => { setResult(null); setStats(null); lastShot.current = null; }, [attackerId, shell, targetId, range, model]);

  // A measured target fires on its damage model only once that has loaded (a shot before would be dropped
  // when the model switches).
  const loadingModel = !!target && !!measuredIds?.has(target.id) && geometry?.id !== target.id;
  const interiorMessage = !measuredIds || loadingModel ? '正在加载本车游戏内构…'
    : indexFailed || measuredIds.has(targetId) ? '本车游戏内构未能加载，可刷新重试。' : '本车暂无游戏内构，可继续在外观上开火。';
  function exteriorFired(hit: boolean) {
    setVisibleCrewGroups(0);
    setExteriorShot(previous => ({ count: (previous?.history === damageHistory ? previous.count : 0) + 1, hit, history: damageHistory }));
    setResult(null);
    setStats(null);
  }
  function fire(origin: Vec3, direction: Vec3) {
    if (!model || !target || !shell || loadingModel) return;
    lastShot.current = { origin, direction };
    seed.current += 1;
    setResult(gameShot ? simulateGame(gameShot, range, origin, direction, seed.current) : simulate(model, target, shell, range, origin, direction, seed.current));
    setStats(null);
  }
  function repeat() {
    if (!model || !target || !shell || !lastShot.current) return;
    setStats(gameShot ? simulateGameMany(gameShot, range, lastShot.current.origin, lastShot.current.direction, 100, seed.current * 101)
      : simulateMany(model, target, shell, range, lastShot.current.origin, lastShot.current.direction, 100, seed.current * 101));
  }

  const crew = model?.modules.filter((m) => m.kind === 'crew') ?? [];
  const damaged = model?.modules.filter((m) => m.kind !== 'crew' && result && result.modules[m.id].state !== 'ok') ?? [];
  const hoverArmor = hover && target?.armor[hover];
  return (
    <div className="shot-page">
      <SiteHeader current="/models/" />
      <main className="shot-main">
        <div className="shot-heading">
          <span className="shot-eyebrow">VEHICLE MODELS</span>
          <h1>{uiText("载具模型")}</h1>
          {uiText(switcher)}
          <p>{uiText("点击车体在当前视角观看命中轨迹。拖动可旋转查看，点击「重播」可再次播放。当前开放 Ⅶ 级及以上车辆。")}</p>
        </div>
        {error ? <div role="alert" className="shot-empty">{uiText(error)}</div> : !model || !target || !attacker ? <div role="status" className="shot-empty">{uiText("正在加载模拟数据…")}</div> : (
          <div className="shot-layout">
            <section className="shot-panel shot-controls" aria-label={uiText("射击设置")}>
              <h2>{uiText("攻击方")}</h2>
              <GroundVehiclePicker side="attacker" items={attackers} value={attackerId} onChange={(id) => {
                if (id !== attackerId) setResult(null);
                setAttackerId(id);
                setShellName('');
              }} />
              <label className="shot-field"><span>{uiText("弹药")}</span>
                <select value={shell?.name} onChange={(event) => setShellName(event.target.value)}>
                  {attacker.shells.map((s) => <option key={s.name} value={s.name}>{uiText(s.belt ? (s.name === 'Default' ? '默认弹链' : `${s.name}（弹链）`) : s.name)} · {uiText(FAMILY_LABELS[s.family])}</option>)}
                </select>
              </label>
              {shell && <dl className="shot-facts">
                <div><dt>{uiText("弹种")}</dt><dd>{uiText(FAMILY_LABELS[shell.family])}（{uiText(shell.type)}）</dd></div>
                {shell.belt && <p className="shot-muted">{uiText("弹链按其中穿深最高的弹种，模拟单发命中。")}</p>}
                {shell.caliber && <div><dt>{uiText("口径")}</dt><dd>{shell.caliber}{uiText(" 毫米")}</dd></div>}
                {shell.velocity && <div><dt>{uiText("初速")}</dt><dd>{shell.velocity}{uiText(" 米/秒")}</dd></div>}
                {shell.tnt ? <div><dt>{uiText("TNT 当量")}</dt><dd>{shell.tnt}{uiText(" 千克")}</dd></div> : null}
                <div><dt>{uiText("垂直穿深")}</dt><dd>{uiText(powerAtRange !== undefined ? `${Math.round(powerAtRange)} 毫米（${range} 米）` : `${shell.table[0][0]} 毫米（${shell.distances[0]} 米）`)}</dd></div>
              </dl>}
              <label className="shot-field"><span>{uiText("射击距离 ")}<b>{range}{uiText(" 米")}</b></span>
                <input type="range" min={10} max={2500} step={10} value={range} onChange={(event) => setRange(Number(event.target.value))} />
              </label>
              <h2>{uiText("目标")}</h2>
              <GroundVehiclePicker side="target" items={targets} value={targetId} onChange={(id) => {
                if (id !== targetId) {
                  setResult(null);
                  setViewMode(showProtection && exteriorAssets[id] ? 'protection' : 'exterior');
                }
                setTargetId(id);
              }} />
              <p className="shot-crew-line">{chineseSite ? `${uiText('乘员')} ${target.crew.length} 人：` : `${uiText('乘员')} (${target.crew.length}): `}{target.crew.map((r) => uiText(ROLE_LABELS[r] ?? r)).join(chineseSite ? '、' : ', ')}
                {uiText(measured ? ' · 装甲与内部布局：游戏损伤模型实测' : target.armor.turretFront?.volumetric ? ' · 炮塔正面数值可能偏低' : '')}{uiText(target.autoloader ? ' · 自动装弹机' : '')}{uiText(target.bustle ? (target.blowout ? ' · 尾舱弹药带泄压板' : ' · 尾舱弹药') : '')}</p>
              {measured?.hullProfile ? <div className="shot-slopes">
                <p className="shot-muted">{uiText("车体外形为游戏损伤模型实测：首上倾角 ")}<b>{slope.upper}°</b>{uiText("、首下倾角 ")}<b>{slope.lower}°</b>{uiText("（与竖直方向夹角）。")}</p>
              </div> : <div className="shot-slopes">
                <label className="shot-field"><span>{uiText("车体上首倾角 ")}<b>{slope.upper}°</b></span>
                  <input type="range" min={0} max={85} step={1} value={slope.upper} onChange={(event) => setSlopes({ ...slope, upper: Number(event.target.value) })} />
                </label>
                <label className="shot-field"><span>{uiText("车体下首倾角 ")}<b>{slope.lower}°</b></span>
                  <input type="range" min={0} max={70} step={1} value={slope.lower} onChange={(event) => setSlopes({ ...slope, lower: Number(event.target.value) })} />
                </label>
                <p className="shot-muted">{uiText(slopes ? '已手动调整倾角。' : defaultSlopes(target, measured).source === 'measured' ? '倾角为游戏损伤模型实测值。' : defaultSlopes(target).source === 'reference'
                  ? '游戏文件不含装甲倾角，当前为该车系的参考实车倾角。'
                  : `游戏文件不含装甲倾角，当前按车辆级别估算（${target.rank ? `${'Ⅰ Ⅱ Ⅲ Ⅳ Ⅴ Ⅵ Ⅶ Ⅷ'.split(' ')[target.rank - 1] ?? target.rank} 级` : '级别未知'}），可按实车调整。`)}
                  {slopes && <button type="button" className="shot-link" onClick={() => setSlopes(null)}>{uiText("恢复默认值")}</button>}</p>
              </div>}
              {loadingModel && <p className="shot-muted" role="status">{uiText("正在加载游戏损伤模型…")}</p>}
            </section>

            <section className="shot-stage" aria-label={uiText("车辆模型")}>
              <div className="shot-toolbar">
                <div className="shot-views">{VIEWS.map(([v, label]) => <button key={v} onClick={() => (showExterior ? exterior.current : scene.current)?.view(v)}>{uiText(label)}</button>)}</div>
                {uiText(exteriorUrl && <button aria-pressed={showProtection} onClick={() => {
                  setViewMode(showProtection ? 'exterior' : 'protection');
                  setResult(null); setStats(null);
                }}><ShieldCheck size={15} />{uiText("保护分析")}</button>)}
                <button aria-pressed={xray} onClick={() => {
                  setViewMode(xray ? 'exterior' : 'xray');
                  setResult(null); setStats(null);
                }}>{xray ? <EyeOff size={15} /> : <Eye size={15} />}{uiText(xray ? '外观' : '透视')}</button>
                {showExterior && exteriorShot?.hit && <button onClick={() => exterior.current?.replay()}><Play size={15} />{uiText("重播")}</button>}
                {showExterior && exteriorShot && <button onClick={() => { exterior.current?.clear(); setExteriorShot(null); }}><RotateCcw size={15} />{uiText("清除")}</button>}
                {!showExterior && result && result.outcome !== 'miss' && <button onClick={() => scene.current?.replay()}><Play size={15} />{uiText("重播")}</button>}
                {!showExterior && result && <button onClick={() => { setResult(null); setStats(null); }}><RotateCcw size={15} />{uiText("清除")}</button>}
              </div>
              {showExterior && createElement('wt-vehicle-exterior', {
                key: target.id, className: 'shot-scene', ref: exterior, src: exteriorUrl, damageHistory, 'aria-label': vehicleNames.label(target.id, target.name) + ' · ' + uiText('游戏外观'),
                onreplaytier: (event: CustomEvent<number>) => setVisibleCrewGroups(event.detail), onexteriorshot: (event: CustomEvent<boolean>) => exteriorFired(event.detail),
              })}
              {!showExterior && <ShotScene ref={scene} vehicleId={target.id} skin={target.paint} colors={colors} model={model} result={result} xray={xray} onShoot={xray ? undefined : fire} onHover={setHover} />}
              <div className="shot-hint" role="status">{uiText(inspectHit ? (hasInterior ? '轨迹示意 · 拖动可旋转查看，点击车体可再次开火。' : interiorMessage) : showExterior ? (exteriorShot ? `第 ${exteriorShot.count} 发 · ${exteriorShot.hit ? '命中车体' : '未命中'}` : '左键拖动旋转，按住右键拖动平移，滚轮缩放。点击车体开火。')
                : xray ? '左键拖动旋转，按住右键拖动平移，滚轮或双指缩放。'
                : hoverArmor ? `${ZONE_LABELS[hover!]}：动能等效 ${hoverArmor.k} 毫米 · 化学能等效 ${hoverArmor.c} 毫米${target.era[hover!] ? ' · 有爆炸反应装甲' : ''}`
                : '左键拖动旋转，按住右键拖动平移，滚轮缩放。点击车体开火。')}</div>
              {inspectHit && <ul className="shot-legend" aria-label={uiText("命中轨迹")}><li><i className="lg-shell" />{uiText("弹道")}</li><li><i className="lg-pen" />{uiText("弹芯")}</li><li><i className="lg-spall" />{uiText("破片")}</li></ul>}
              {!showExterior && <ul className="shot-legend">
                {!xray && <><li><i className="lg-shell" />{uiText("弹道")}</li><li><i className="lg-aim" />{uiText("原弹道（被爆反偏转）")}</li><li><i className="lg-pen" />{uiText("弹芯")}</li><li><i className="lg-spall" />{uiText("装甲破片")}</li><li><i className="lg-jet" />{uiText("金属射流")}</li><li><i className="lg-frag" />{uiText("弹体破片")}</li><li><i className="lg-pressure" />{uiText("超压")}</li></>}
                <li><i className="lg-crew" style={swatch(colors.crew)} />{uiText("乘员")}</li><li><i className="lg-ammo" style={swatch(colors.ammo)} />{uiText("弹药")}</li><li><i className="lg-fuel" style={swatch(colors.fuel)} />{uiText("燃油")}</li>{model.mesh?.some(({ part }) => part.l) && <li><i className="lg-liner" style={swatch(colors.liner)} />{uiText("防崩落内衬")}</li>}{!xray && <><li><i className="lg-dmg" />{uiText("受损")}</li><li><i className="lg-dead" />{uiText("摧毁 / 阵亡")}</li></>}
              </ul>}
            </section>

            <section className="shot-panel shot-result" aria-label={uiText(panelTitle)} aria-live="polite">
              <h2>{uiText(panelTitle)}</h2>
              {showExterior && exteriorShot && <p className="exterior-shot-result"><b>{uiText(exteriorShot.hit ? '命中车体' : '未命中')}</b>{uiText(" · 第 ")}{exteriorShot.count}{uiText(" 发")}</p>}
              {inspectHit && <ReplayCrewStatus members={hasCrewReplay ? crew : target.crew.map((role, i) => ({ id: String(i), label: ROLE_LABELS[role] ?? role }))}
                groups={replayGroups} visible={visibleCrewGroups} />}
              {showProtection ? <dl className="shot-facts">
                <div><dt>{uiText("车辆")}</dt><dd>{uiText(vehicleNames.label(target.id, target.name))}</dd></div>
                <div><dt>{uiText("乘员")}</dt><dd>{target.crew.length}{uiText(" 人")}</dd></div>
                {Object.keys(target.era).length > 0 && <div><dt>{uiText("反应装甲")}</dt><dd>{uiText("已配备")}</dd></div>}
                {target.blowout && <div><dt>{uiText("泄压板")}</dt><dd>{uiText("已配备")}</dd></div>}
                {damageMesh?.parts.some((part) => part.l) && <div><dt>{uiText("防崩落内衬")}</dt><dd>{uiText("已配备")}</dd></div>}
              </dl> : xray ? null : showExterior ? !exteriorShot && <p className="shot-muted">{uiText("点击模型即可开火。")}</p> : !result ? <p className="shot-muted">{uiText("点击模型即可开火。")}</p> : <>
                <div className={`shot-verdict v-${result.outcome === 'pen' ? result.verdict : result.outcome}`}>
                  <b>{uiText(OUTCOME_LABELS[result.outcome])}</b><span>{uiText(result.summary)}</span>
                </div>
                {result.hit && <dl className="shot-facts">
                  <div><dt>{uiText("命中部位")}</dt><dd>{uiText(ZONE_LABELS[result.hit.zone])}</dd></div>
                  <div><dt>{uiText("入射角")}</dt><dd>{uiText(result.hit.angle.toFixed(1))}°</dd></div>
                  <div><dt>{uiText(result.game ? '外层等效装甲' : result.hit.measured ? '实测视线装甲' : '等效装甲')}</dt><dd>{Math.round(result.hit.armor)}{uiText(" 毫米")}{uiText(result.hit.era ? `（含爆反 ${Math.round(result.hit.era.value)}${result.hit.era.deflection ? `，弹芯偏转 ${result.hit.era.deflection.toFixed(0)}°` : ''}）` : '')}{uiText(!result.hit.measured && target.armor[result.hit.zone]?.volumetric ? '（可能偏低）' : '')}</dd></div>
                  <div><dt>{uiText(result.game ? '穿深' : result.hit.measured ? '该方向视线穿深' : '该角度穿深')}</dt><dd>{Math.round(result.hit.pen)}{uiText(" 毫米")}</dd></div>
                  <div><dt>{uiText("余量")}</dt><dd className={result.hit.margin >= 0 ? 'pos' : 'neg'}>{uiText(result.hit.margin >= 0 ? '+' : '')}{Math.round(result.hit.margin)}{uiText(" 毫米")}</dd></div>
                </dl>}
                <h3>{uiText("乘员")}</h3>
                <ul className="shot-states">{crew.map((m) => { const s = result.modules[m.id].state; return <li key={m.id} className={`s-${s}`}><span>{uiText(m.label)}</span><b>{uiText(s === 'destroyed' ? '阵亡' : s === 'damaged' ? '负伤' : '完好')}</b></li>; })}</ul>
                {damaged.length > 0 && <><h3>{uiText("受损模块")}</h3><ul className="shot-states">{damaged.map((m) => { const r = result.modules[m.id]; return <li key={m.id} className={`s-${r.state}`}><span>{uiText(m.label)}</span><b>{uiText(r.detonated ? '殉爆' : r.fire ? '起火' : STATE_LABELS[r.state])}</b></li>; })}</ul></>}
                <h3>{uiText("过程")}</h3>
                <ol className="shot-log">{result.log.map((line, i) => <li key={i}>{uiText(line)}</li>)}</ol>
                <button className="shot-repeat" onClick={repeat}><Repeat size={15} />{uiText("同一射击重复模拟 100 次")}</button>
                {stats && <dl className="shot-facts shot-stats">
                  <div><dt>{uiText("击穿")}</dt><dd>{stats.pen}%</dd></div><div><dt>{uiText("跳弹")}</dt><dd>{stats.ricochet}%</dd></div>
                  <div><dt>{uiText("弹药殉爆摧毁")}</dt><dd>{stats.destroyed}%</dd></div><div><dt>{uiText("失去战斗力")}</dt><dd>{stats.knockedOut}%</dd></div>
                  <div><dt>{uiText("起火")}</dt><dd>{stats.fire}%</dd></div><div><dt>{uiText("平均阵亡")}</dt><dd>{uiText((stats.crewKilled / stats.runs).toFixed(2))}{uiText(" 人")}</dd></div>
                  {crew.map((m) => <div key={m.id}><dt>{uiText(`${m.label}阵亡`)}</dt><dd>{stats.crew[m.id] ?? 0}%</dd></div>)}
                </dl>}
              </>}
              {!showProtection && <details className="shot-armor">
                <summary>{uiText(vehicleNames.label(target.id, target.name))}{uiText(" 装甲数据")}</summary>
                {measured && <>
                  <p className="shot-muted">{uiText("游戏损伤模型实测（视线厚度，毫米）。典型为该部位中位数，弱点 / 强区为 20% / 80% 分位。")}</p>
                  <table><thead><tr><th>{uiText("部位")}</th><th>{uiText("典型")}</th><th>{uiText("弱点")}</th><th>{uiText("强区")}</th><th>{uiText("化学能")}</th></tr></thead>
                    <tbody>{(Object.keys(ZONE_LABELS) as Zone[]).filter((z) => measured.zones[z]).map((z) => { const a = measured.zones[z]!; return <tr key={z}><td>{uiText(ZONE_LABELS[z])}{uiText(target.era[z] ? ' *' : '')}</td><td>{a.k}</td><td>{a.kWeak}</td><td>{a.kStrong}</td><td>{a.c}</td></tr>; })}</tbody>
                  </table>
                  <p className="shot-muted">{uiText("以下为游戏文件中各部位的标称数据：")}</p>
                </>}
                <table><thead><tr><th>{uiText("部位")}</th><th>{uiText("动能")}</th><th>{uiText("化学能")}</th><th>{uiText("来源部件")}</th></tr></thead>
                  <tbody>{(Object.keys(ZONE_LABELS) as Zone[]).filter((z) => target.armor[z]).map((z) => { const a = target.armor[z]!; return <tr key={z}><td>{uiText(ZONE_LABELS[z])}{uiText(target.era[z] ? ' *' : '')}{uiText(a.est ? '（估）' : '')}{uiText(a.volumetric ? '（偏低）' : '')}</td><td>{a.k}</td><td>{a.c}</td><td><code>{uiText(a.layers.map((l) => `${l.part} ${l.t}×${l.kq}`).join(' + '))}</code></td></tr>; })}</tbody>
                </table>
                {Object.keys(target.era).length > 0 && <p className="shot-muted">{uiText(model.era ? '* 带爆炸反应装甲：弹道穿过哪块爆反，就按该块在游戏文件中的等效值增加防护；重型爆反会使尾翼稳定脱壳穿甲弹的弹芯偏转。' : '* 带爆炸反应装甲，命中时有 80% 概率触发额外防护。')}</p>}
                {target.estimated && <p className="shot-muted">{uiText("（估）：游戏文件未给出该部位厚度，按相邻部位推算。")}</p>}
                {!measured && Object.values(target.armor).some((a) => a?.volumetric) && <p className="shot-muted">{uiText("（偏低）：该部位在游戏中是体积装甲，厚度按实车三维外形计算，游戏文件中的数值只是默认值，此处结果可能偏低。")}</p>}
              </details>}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
renderSite(<StrictMode><GaragePage Ground={ShotPage} header={<SiteHeader current="/models/" />} /></StrictMode>);
