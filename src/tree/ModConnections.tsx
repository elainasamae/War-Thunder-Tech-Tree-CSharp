import { uiText } from '../shared/site-language';
import { useEffect, useId, useState, type RefObject } from 'react';

interface Connection {
  from: string;
  to: string;
  label: string;
}
interface Props {
  grid: RefObject<HTMLDivElement | null>;
  connections: Connection[];
}
export default function ModConnections({ grid, connections }: Props) {
  const marker = useId();
  const [drawing, setDrawing] = useState({
    width: 0,
    height: 0,
    paths: [] as (Connection & { d: string })[],
  });
  useEffect(() => {
    const element = grid.current;
    if (!element) return;
    const update = () => {
      const buttons = new Map(
        [...element.querySelectorAll<HTMLButtonElement>('button[data-mod-id]')].map((button) => [
          button.dataset.modId!,
          button,
        ]),
      );
      const paths = connections.flatMap((connection) => {
        const from = buttons.get(connection.from);
        const to = buttons.get(connection.to);
        if (!from || !to) return [];
        const x1 = from.offsetLeft + from.offsetWidth / 2;
        const y1 = from.offsetTop + from.offsetHeight / 2;
        const x2 = to.offsetLeft + to.offsetWidth / 2;
        const y2 = to.offsetTop + to.offsetHeight / 2;
        const dx = x2 - x1;
        const dy = y2 - y1;
        if (dx === 0 && dy === 0) return [];
        // Clip a direct line between card centers to each card's boundary.
        const fromEdge = Math.min(
          dx === 0 ? Infinity : from.offsetWidth / 2 / Math.abs(dx),
          dy === 0 ? Infinity : from.offsetHeight / 2 / Math.abs(dy),
        );
        const toEdge = Math.min(
          dx === 0 ? Infinity : to.offsetWidth / 2 / Math.abs(dx),
          dy === 0 ? Infinity : to.offsetHeight / 2 / Math.abs(dy),
        );
        const d = `M ${x1 + dx * fromEdge} ${y1 + dy * fromEdge} L ${x2 - dx * toEdge} ${y2 - dy * toEdge}`;
        return [{ ...connection, d }];
      });
      setDrawing({ width: element.clientWidth, height: element.clientHeight, paths });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [grid, connections]);
  return (
    <svg
      className="mod-connections"
      width={drawing.width}
      height={drawing.height}
      aria-hidden="true"
    >
      <defs>
        <marker
          id={marker}
          markerWidth="8"
          markerHeight="8"
          refX="7"
          refY="4"
          orient="auto"
          markerUnits="userSpaceOnUse"
        >
          <path d="M 0 0 L 8 4 L 0 8 Z" fill="currentColor" />
        </marker>
      </defs>
      {drawing.paths.map((path) => (
        <path
          key={`${path.from}-${path.to}`}
          className="mod-connection"
          data-from={path.from}
          data-to={path.to}
          d={path.d}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          markerEnd={`url(#${marker})`}
        >
          <title>{uiText(path.label)}</title>
        </path>
      ))}
    </svg>
  );
}
