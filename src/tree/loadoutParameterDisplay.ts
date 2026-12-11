/** Round only the displayed projectile/explosive masses; calculations keep the source values. */
export function formatLoadoutParameter(label: string, value: string): string {
  if (!['Projectile Mass', 'Explosive Mass', 'TNT equivalent', '弹体质量', '装药量', 'TNT 当量'].includes(label)) return value;
  const match = /^([+-]?\d[\d,]*(?:\.\d+)?)\s*(kg|g|t|lb)$/i.exec(value.trim());
  if (!match) return value;
  const number = Number(match[1].replaceAll(',', ''));
  return Number.isFinite(number) ? `${Math.round(number).toLocaleString('zh-CN')} ${match[2]}` : value;
}
