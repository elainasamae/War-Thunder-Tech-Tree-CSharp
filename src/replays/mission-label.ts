import translations from './mission-translations.json';

const labels: Record<string, string> = translations.labels;
const modes: Record<string, string> = translations.modes;
const key = (text: string) => text.normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * The mission's map and mission type apart, in Chinese where known: "[Domination] Poland" →
 * { map: "波兰", type: "战区控制" }. Unknown parts keep their original text; type is null when the
 * mission has no "[type]" prefix.
 */
export function missionParts(mission: string, vehicleType?: string): { map: string; type: string | null } {
  const parts = /^\s*(\[[^\]]+\])\s*(.*?)\s*$/.exec(mission);
  const full = labels[key(mission)];
  if (full) {
    // A whole-mission translation such as "【军事行动】法国（1944 年）".
    const split = /^【([^】]*)】\s*(.*)$/.exec(full);
    if (split) return { map: split[2] || full, type: split[1] };
    return { map: full, type: null };
  }
  if (!parts) return { map: labels[key(mission)] ?? mission.trim(), type: null };
  const mode = key(parts[1]);
  const modeLabel = mode === '[domination]' && vehicleType === 'aircraft' ? modes.airDomination : modes[mode];
  return {
    map: labels[key(parts[2])] ?? parts[2],
    type: modeLabel ? modeLabel.replace(/^【|】/g, '').trim() : parts[1].slice(1, -1),
  };
}

export function missionLabel(mission: string, vehicleType?: string): string {
  const exact = labels[key(mission)];
  if (exact) return exact;
  const parts = /^\s*(\[[^\]]+\])\s*(.*?)\s*$/.exec(mission);
  if (!parts) return mission;
  const mode = key(parts[1]);
  const modeLabel =
    mode === '[domination]' && vehicleType === 'aircraft' ? modes.airDomination : modes[mode];
  const mapLabel = labels[key(parts[2])] ?? parts[2];
  // New or custom missions keep their original name rather than a guessed translation.
  if (!modeLabel && mapLabel === parts[2]) return mission;
  return `${modeLabel ?? parts[1]}${mapLabel}`;
}
