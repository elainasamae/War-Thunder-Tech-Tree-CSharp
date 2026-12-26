import { uiText } from '../shared/site-language';
import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { conditionalPropulsions, guidance, lockAt, type Flight, type Sample } from './physics';
import { hitWithin } from './telemetry';
import { useMissileNames } from './useMissileNames';
import './telemetry.css';

export const TELEMETRY_ID = 'missile-telemetry-tooltip';
const format = (value: number, digits = 0) =>
  (Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value).toLocaleString('zh-CN', {
    maximumFractionDigits: digits,
  });

export function MissileTelemetryCard({
  flight,
  sample,
  time,
  color,
  anchor,
}: {
  flight: Flight;
  sample: Sample;
  time: number;
  color: string;
  anchor: Element;
}) {
  const { missileName } = useMissileNames();
  const card = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    let frame = 0;
    const place = () => {
      const element = card.current;
      if (!element || !anchor.isConnected) return;
      const point = anchor.getBoundingClientRect(),
        rect = element.getBoundingClientRect();
      if (
        !point.width ||
        !point.height ||
        point.bottom < 0 ||
        point.top > window.innerHeight ||
        point.right < 0 ||
        point.left > window.innerWidth
      ) {
        element.style.visibility = 'hidden';
        frame = requestAnimationFrame(place);
        return;
      }
      const gap = 14,
        margin = 8;
      let left = point.right + gap;
      if (left + rect.width > window.innerWidth - margin) left = point.left - gap - rect.width;
      left = Math.max(margin, Math.min(left, window.innerWidth - rect.width - margin));
      const top = Math.max(
        margin,
        Math.min(
          point.top + point.height / 2 - rect.height / 2,
          window.innerHeight - rect.height - margin,
        ),
      );
      element.style.left = `${left}px`;
      element.style.top = `${top}px`;
      element.style.visibility = 'visible';
      // Follow the animated marker, camera, scrolling and responsive layout without rerendering.
      frame = requestAnimationFrame(place);
    };
    place();
    return () => cancelAnimationFrame(frame);
  }, [anchor]);

  const ended = time >= flight.samples[flight.samples.length - 1].t;
  const within = ended ? hitWithin(flight) : undefined;
  const metrics = [
    ['速度', `${format(sample.speed)} km/h`],
    ['马赫数', `Mach ${format(sample.mach, 2)}`],
    ['高度', `${format(sample.y)} m`],
    ['距目标', within === undefined ? `${format(sample.distance)} m` : `≤ ${format(within, 3)} m`],
    ['弹道倾角', `${format(sample.flightPathAngle, 1)}°`],
    ['攻角', `${format(sample.angleOfAttack, 1)}°`],
    ['弹体俯仰', `${format(sample.bodyPitch, 1)}°`],
    ['侧滑角', `${format(sample.sideslipAngle, 1)}°`],
    ['转向过载', `${format(sample.g, 1)} G`],
    ['推力', `${format(sample.thrust)} N`],
    ['质量', `${format(sample.mass, 1)} kg`],
    // Dual-pulse motors: when the later pulse lit (its ignition conditions are in the datamine).
    ...[...conditionalPropulsions(flight.missile.rocket).keys()].map((n, i) => {
      const lit = flight.ignitions[n];
      const label = i === 0 ? '二次点火' : `第 ${i + 2} 次点火`;
      return [label, lit === undefined ? '未点火' : lit <= time ? `${format(lit, 1)} s` : `${format(lit, 1)} s（未到）`];
    }),
    ['锁定状态', lockAt(flight, time)],
    ['导引方式', guidance(flight.missile)],
  ];
  return createPortal(
    <div ref={card} id={TELEMETRY_ID} role="tooltip" className="missile-telemetry-card">
      <div className="missile-telemetry-heading">
        <span style={{ background: color }} />
        <strong>{uiText(missileName(flight.missile))}</strong>
        <time>{uiText(format(sample.t, 1))} s</time>
      </div>
      <div className="missile-telemetry-phase">
        {uiText(ended
          ? `末帧 · ${flight.reason}`
          : sample.thrust > 0
            ? '动力飞行'
            : sample.speed === 0 && flight.missile.category === 'surface-to-air'
              ? '等待点火'
              : '无动力飞行')}
      </div>
      <dl>
        {metrics.map(([label, value]) => (
          <div key={label}>
            <dt>{uiText(label)}</dt>
            <dd>{uiText(value)}</dd>
          </div>
        ))}
      </dl>
      {flight.lockPhases.length > 1 && (
        <ol className="missile-telemetry-locks" aria-label={uiText("锁定过程")}>
          {flight.lockPhases.map((phase) => (
            <li key={phase.t} className={phase.t <= time ? 'passed' : undefined}>
              <time>{uiText(format(phase.t, 1))} s</time>
              {uiText(phase.label)}
            </li>
          ))}
        </ol>
      )}
      <p>
        {flight.missile.propulsionApproximation && <>{uiText("发动机采用额定流量近似；")}</>}
        {conditionalPropulsions(flight.missile.rocket).size > 0 && <>{uiText("二次点火时机按拆包中的点火条件（时间、速度、接近速度、剩余命中时间）推算；")}</>}{uiText("攻角由弹体姿态与气流方向计算，为近似模拟值；锁定状态按导引头视场与接收距离判断，不含干扰与杂波。")}</p>
    </div>,
    document.body,
  );
}
