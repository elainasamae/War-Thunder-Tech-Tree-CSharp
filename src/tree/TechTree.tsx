import { uiText } from '../shared/site-language';
import { PremiumCost, Was } from './storePrices';
import { saleNote, shortNumber, tooWide, vehicleSale, type Sale } from './sales';
import { Check, ChevronDown, ChevronRight, Folder, Info } from 'lucide-react';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { buildLayout, pageCards, type CardLayout } from './layout';
import GroupPopover from './GroupPopover';
import { countText } from './count-text';
import { formatNumber, vehicleName } from './data';
import { battleRatingLabel } from './battleRatings';
import { unlockRequirement } from './planner';
import { vehicleClassIcon, vehicleClassName } from './vehicleClass';
import VehicleClassIcon from './VehicleClassIcon';
import { withoutMark } from '../shared/vehicle-display-names';
import SquadronProgress from './SquadronProgress';
import type { Mode, NameIndex, TreeData, Vehicle } from './types';

function CardCosts({ vehicle }: { vehicle: Vehicle }) {
  if (vehicle.tree_section === 'premium' && vehicle.premium_kind !== 'squadron') {
    return <PremiumCost vehicle={vehicle} />;
  }
  const rp = vehicle.premium_kind === 'squadron' ? null : vehicle.research_rp;
  const sl = vehicle.purchase_sl;
  if (sl == null && !rp) return null;
  const silver = vehicleSale(vehicle, 'sl');
  const lang = document.documentElement.lang || 'zh-CN';
  const short = silver && tooWide(rp, silver.full, silver.now);
  const amount = (kind: 'rp' | 'sl', value: number, text: string, sale?: Sale | null) => {
    const unit = kind.toUpperCase();
    const was = sale && formatNumber(sale.full);
    const title = uiText(`${text} ${unit}`);
    return (
      <span className={`wt-card-${kind}${sale ? ' wt-sale' : ''}`}
        title={sale ? `${was} → ${title} · ${saleNote(sale, lang)}` : title}>
        {sale && <Was>{short ? shortNumber(sale.full, lang) : formatNumber(sale.full)}</Was>}{short && value ? shortNumber(value, lang) : text}<i role="img" aria-label={uiText(`1 ${unit}`).replace(/^1\s/, '')} />
      </span>
    );
  };
  return (
    <div className={'card-cost' + (silver ? ' wt-cost-sale' : '') + (rp != null && (silver ? silver.now : sl ?? 0) >= 1e6 ? ' wt-cost-wide' : '')}>
      {rp != null && amount('rp', rp, rp === 0 ? uiText('免费') : formatNumber(rp))}
      {sl != null && amount('sl', silver ? silver.now : sl, formatNumber(silver ? silver.now : sl), silver)}
    </div>
  );
}

interface Props {
  tree: TreeData;
  names: NameIndex | null;
  chinese: boolean;
  mode: Mode;
  selected: ReadonlySet<string>;
  expanded: Set<string>;
  zoom: number;
  maxRank: number;
  onSelect: (vehicle: Vehicle) => void;
  onDetails: (vehicle: Vehicle) => void;
  onGroup: (id: string) => void;
}
export default function TechTree({
  tree,
  names,
  chinese,
  mode,
  selected,
  expanded,
  zoom,
  maxRank,
  onSelect,
  onDetails,
  onGroup,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const anchors = useRef(new Map<string, HTMLButtonElement>());
  const [viewportWidth, setViewportWidth] = useState(0);
  useLayoutEffect(() => {
    const viewport = container.current?.parentElement;
    if (!viewport) return;
    const measure = () => setViewportWidth(viewport.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);
  const layout = useMemo(
    () => buildLayout(tree, viewportWidth / zoom, pageCards()),
    [tree, viewportWidth, zoom],
  );
  const openGroup = layout.cards.find((card) => card.groupId && expanded.has(card.groupId));
  const renderCard = (card: CardLayout, floating = false) => {
    const vehicle = card.vehicle;
    const name = vehicleName(vehicle, names, chinese);
    const kind = vehicle.premium_kind || 'researchable';
    const classification = vehicleClassName(vehicle, chinese);
    const classIcon = classification ? vehicleClassIcon(vehicle) : null;
    const status =
      kind === 'premium' ? '★ 金币' : kind === 'squadron' ? '联队' : kind === 'special' ? '活动' : null;
    const cardLabel = classification
      ? status ? `${uiText(status)} · ${uiText(classification)}` : classification
      : status ?? (vehicle.research_rp === 0 ? '预备载具' : '研发载具');
    const groupedSelected = card.groupId
      ? tree.vehicles.filter((v) => v.group_id === card.groupId && selected.has(v.unit_id)).length
      : 0;
    return (
      <article
        key={vehicle.unit_id}
        data-vehicle-id={vehicle.unit_id}
        className={`vehicle-card ${kind} ${selected.has(vehicle.unit_id) ? 'selected' : ''}`}
        style={
          floating
            ? {
                width: layout.metrics.width,
                height: layout.metrics.height,
                position: 'relative',
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
              }
            : { left: card.x, top: card.y, width: layout.metrics.width, height: layout.metrics.height }
        }
      >
        <button
          className="vehicle-select"
          aria-label={uiText(`选择 ${name}`)}
          aria-pressed={selected.has(vehicle.unit_id)}
          onClick={() => onSelect(vehicle)}
          onContextMenu={(event) => {
            event.preventDefault();
            onDetails(vehicle);
          }}
        >
          <div className="card-top">
            <span
              className="card-classification"
              title={uiText(cardLabel)}
              aria-label={uiText(classification ? `载具类型：${classification}` : undefined)}
            >
              {uiText(classIcon ? <VehicleClassIcon icon={classIcon} color={vehicle.classification?.color} /> : classification || (status ? null : cardLabel))}
            </span>
            <b title={uiText(vehicle.dynamic_battle_rating ? '动态权重：最低–最高，取决于装用的改装件' : undefined)}>{uiText(battleRatingLabel(vehicle, mode))}</b>
          </div>
          <div className="vehicle-art">
            {uiText(vehicle.image_url && (
              <img
                src={vehicle.image_url}
                loading="lazy"
                decoding="async"
                alt=""
                onError={(event) => {
                  event.currentTarget.style.display = 'none';
                }}
              />
            ))}
          </div>
          <strong className="vehicle-name" title={withoutMark(uiText(name))}>
            {uiText(name)}
          </strong>
          <CardCosts vehicle={vehicle} />
        </button>
        {kind === 'squadron' && (vehicle.squadron_research_rp ?? 0) > 0 && (
          <SquadronProgress unitId={vehicle.unit_id} name={name} total={vehicle.squadron_research_rp!} />
        )}
        <button
          className="card-info"
          aria-label={uiText(`查看 ${name} 详情`)}
          title={uiText("查看详情（也可右键载具）")}
          onClick={() => onDetails(vehicle)}
        >
          <Info size={13} />
        </button>
        {!floating && card.groupCount > 1 && card.groupLead && (
          <button
            className="group-toggle"
            data-right={card.tagRight || undefined}
            ref={(element) => {
              if (element) anchors.current.set(card.groupId!, element);
              else anchors.current.delete(card.groupId!);
            }}
            aria-expanded={expanded.has(card.groupId!)}
            aria-label={uiText(`${expanded.has(card.groupId!) ? '折叠' : '展开'} ${name} 载具组`)}
            title={groupedSelected > 0 ? `${uiText('已选择')} ${groupedSelected}/${card.groupCount}` : undefined}
            onClick={() => onGroup(card.groupId!)}
          >
            {/* Two figures say how many of the group are chosen: no word for that fits below the narrowest card. */}
            {groupedSelected > 0 ? <Check size={12} className="group-chosen" /> : <Folder size={12} />}
            <span>
              {groupedSelected > 0
                ? `${groupedSelected}/${card.groupCount}`
                : `${card.groupCount}${countText(tree.vehicle_type, uiText(" 辆"))}`}
            </span>
            {expanded.has(card.groupId!) ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </button>
        )}
      </article>
    );
  };
  return (
    <div
      ref={container}
      className="tree-size"
      style={{ width: layout.width * zoom, height: layout.height * zoom }}
    >
      <div
        className="tree-canvas"
        style={{ width: layout.width, height: layout.height, transform: `scale(${zoom})` }}
      >
        {layout.dividerX != null && (
          <div
            className="tree-divider"
            style={{ left: layout.dividerX, height: layout.height - 32 }}
          />
        )}
        {layout.ranks.map((rank, index) => (
          <div
            className="rank-band"
            key={rank.number}
            style={{ top: rank.y, height: rank.height, width: layout.width }}
          >
            <div className="rank-label">
              <span>{uiText("等级")}</span>
              <strong>{uiText(rank.rank)}</strong>
            </div>
            <div className="rank-rule">
              {rank.number === maxRank
                ? uiText('当前最高等级')
                : countText(tree.vehicle_type, uiText(`解锁下一级需 ${unlockRequirement(tree.vehicle_type, rank.number, tree.unlock_requirements)} 辆`))}
            </div>
            {index === 0 && (
              <div className="legend">
                <span><i />{uiText("常规")}</span>
                <span><i className="gold" />{uiText("金币")}</span>
                <span><i className="green" />{uiText("联队")}</span>
                <span><i className="purple" />{uiText("活动")}</span>
                <em>{uiText("点击选择 · 右键 / ⓘ 查看详情")}</em>
              </div>
            )}
          </div>
        ))}
        <svg className="tree-lines" width={layout.width} height={layout.height} aria-hidden="true">
          <defs>
            <marker
              id="arrow"
              viewBox="0 0 6 6"
              refX="3"
              refY="3"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 6 3 L 0 6 z" fill="currentColor" />
            </marker>
          </defs>
          {layout.edges.map((edge) => (
            <path
              key={edge.id}
              d={edge.path}
              className={selected.has(edge.id) ? 'chosen-line' : ''}
              markerEnd="url(#arrow)"
            />
          ))}
        </svg>
        {layout.cards.map((card) => renderCard(card))}
      </div>
      {openGroup && (
        <GroupPopover
          anchor={anchors.current.get(openGroup.groupId!) ?? null}
          label={uiText(`${vehicleName(openGroup.vehicle, names, chinese)} 载具组`)}
          zoom={zoom}
          cardWidth={layout.metrics.width}
          onClose={() => onGroup(openGroup.groupId!)}
        >
          {/* The first one too, though its card is in view: the tag counts it. */}
          {openGroup.members.map((vehicle) => (
            <div
              key={vehicle.unit_id}
              className="floating-card-slot"
              style={{ width: layout.metrics.width * zoom, height: layout.metrics.height * zoom }}
            >
              {renderCard({ ...openGroup, vehicle }, true)}
            </div>
          ))}
        </GroupPopover>
      )}
    </div>
  );
}
