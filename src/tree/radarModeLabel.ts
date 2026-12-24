import { chineseSite } from '../shared/site-language';
/** Display-only cleanup: game mode capabilities remain untouched in the source data. */
export function radarModeLabel(name: string): string {
  const label = name.replace(/\s+search\s*$/i, '').trim();
  return /^search$/i.test(label) ? '搜索' : label;
}

/** Hide acquisition/lock and helmet-mounted modes without changing game data. */
export function isVisibleRadarMode(mode: { id: string; name: string; kind: string; scanPatterns?: { id: string }[] }): boolean {
  return mode.kind !== 'track' && mode.kind !== 'acquisition'
    && !/lock|hmd|helmet/i.test(`${mode.name} ${mode.id}`)
    && !mode.scanPatterns?.some((pattern) => /hmd|helmet/i.test(pattern.id));
}
/** Width and height are full angular extents, never inferred from scan width parameters. */
export function angularExtent(width: number | null | undefined, height: number | null | undefined): string {
  if (width == null || height == null || !Number.isFinite(width) || !Number.isFinite(height) || width < 0 || height < 0) return '未提供';
  const n = (v: number) => v.toLocaleString('zh-CN', { maximumFractionDigits: 3 });
  return `${n(width)}° × ${n(height)}°`;
}

interface RadarScanDimensions {
  type: string; rowMajor?: boolean | null; configuredWidthDeg?: number | null;
  barHeightDeg?: number | null; bars: number | null;
  azimuthWidthDeg: number | null; elevationHeightDeg: number | null;
}
/** Horizontal raster semantics verified against the Wiki Team mechanics guide and
 * AN/APS-21's 85/30 degree half-width, 15 x 2 degree bars in the game sensor file.
 * Do not infer sectors from movement limits, offsets, or unverified pattern types.
 */
export function radarScanExtent(pattern: RadarScanDimensions): string {
  if (pattern.azimuthWidthDeg != null && pattern.elevationHeightDeg != null)
    return angularExtent(pattern.azimuthWidthDeg, pattern.elevationHeightDeg);
  if (pattern.type !== 'pyramide' || pattern.rowMajor !== true) return '未提供';
  const { configuredWidthDeg: width, barHeightDeg: bar, bars } = pattern;
  if (width == null || bar == null || bars == null || width <= 0 || bar <= 0 || bars <= 0
    || !Number.isInteger(bars) || !Number.isFinite(width) || !Number.isFinite(bar)
    || width > 180 || bars * bar > 180) return '未提供';
  return angularExtent(2 * width, bars * bar);
}

/** Prefer verified game Chinese localization; preserve game-authored identifiers. */
export function radarModelLabel(radar: { model: string; modelZh?: string | null; modelSourceKey?: string | null }): string {
  const zh = chineseSite ? radar.modelZh?.trim() : undefined;
  return zh && radar.modelSourceKey?.startsWith('sensors/') && /[\u3400-\u9fff]/.test(zh) ? zh : radar.model || '名称未提供';
}
