// Index original projectile blocks without normalising or merging variant data.
export function projectileBlocks(document) {
  const result = [];
  function visit(node, path = []) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach((value, i) => visit(value, [...path, i]));
      return;
    }
    const tail = path.at(-1);
    const parent = path.at(-2);
    if ((['bullet', 'rocket', 'bomb', 'torpedo'].includes(tail) || (typeof tail === 'number' && parent === 'bullet')) &&
        (node.caliber !== undefined || node.mass !== undefined || node.bulletName !== undefined || node.rocket)) {
      result.push({ path, raw: node, projectile: node.rocket ?? node });
      return;
    }
    for (const [key, value] of Object.entries(node)) visit(value, [...path, key]);
  }
  visit(document);
  return result;
}

export function projectileType(value, fallback = 'unknown') {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return [...new Set(value.filter(item => typeof item === 'string'))].join(' / ') || fallback;
  return fallback;
}
