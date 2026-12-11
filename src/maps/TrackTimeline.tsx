import { uiText } from '../shared/site-language';
import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { formatClock } from './tracks';

export interface TimelineMark { timeMs: number; kind: 'spawn' | 'death' | 'kill'; color: string; label: string }
const SPEEDS = [1, 4, 16, 60];

/** Battle clock for replay tracks: drag to a moment, or play it back at a chosen speed. */
export function TrackTimeline({ durationMs, timeMs, onTime, marks }: {
  durationMs: number;
  timeMs: number;
  onTime: (timeMs: number) => void;
  marks: TimelineMark[];
}) {
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(16);
  const time = useRef(timeMs);
  time.current = timeMs;
  useEffect(() => {
    if (!playing) return;
    let frame = 0,
      last = performance.now();
    const tick = (now: number) => {
      const next = Math.min(durationMs, time.current + (now - last) * speed);
      last = now;
      onTime(next);
      if (next >= durationMs) setPlaying(false);
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, durationMs, onTime]);

  function toggle() {
    // Playing from the end starts over from the first spawn.
    if (!playing && timeMs >= durationMs) onTime(Math.max(0, Math.min(...marks.map((m) => m.timeMs), durationMs) - 2000));
    setPlaying((value) => !value);
  }
  const at = (ms: number) => `${(ms / Math.max(1, durationMs)) * 100}%`;
  return (
    <div className="maps-timeline" role="group" aria-label={uiText("时间轴")}>
      <button type="button" className="maps-timeline-play" aria-label={uiText(playing ? '暂停' : '播放')} onClick={toggle}>
        {playing ? <Pause size={15} /> : <Play size={15} />}
      </button>
      <div className="maps-timeline-track">
        <input
          type="range"
          min={0}
          max={durationMs}
          step={100}
          value={Math.round(timeMs)}
          aria-label={uiText("回放时间")}
          aria-valuetext={uiText(formatClock(timeMs))}
          onChange={(e) => onTime(Number(e.target.value))}
        />
        <div className="maps-timeline-marks">
          {marks.map((m, i) => (
            <button
              key={i}
              type="button"
              className={`maps-timeline-mark is-${m.kind}`}
              style={{ left: at(m.timeMs), background: m.kind === 'spawn' ? m.color : undefined }}
              data-replay-tip
              aria-label={uiText(`${m.label} ${formatClock(m.timeMs)}`)}
              onClick={() => onTime(m.timeMs)}
            />
          ))}
        </div>
      </div>
      <span className="maps-timeline-clock">{uiText(formatClock(timeMs))} / {uiText(formatClock(durationMs))}</span>
      <select aria-label={uiText("播放速度")} value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
        {SPEEDS.map((s) => (
          <option key={s} value={s}>{s}×</option>
        ))}
      </select>
    </div>
  );
}
