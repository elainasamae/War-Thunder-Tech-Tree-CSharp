// Extract only explicitly assigned ERA materials; NERA and lookalike names stay excluded.
export function eraModules(document, armorClasses) {
  const result = [];
  function visit(node, path) {
    if (!node || typeof node !== 'object') return;
    if (!Array.isArray(node) && armorClasses.has(node.armorClass)) result.push({ path, raw: node });
    for (const [key, value] of Object.entries(node)) visit(value, [...path, Array.isArray(node) ? Number(key) : key]);
  }
  visit(document.DamageParts, ['DamageParts']);
  return result;
}
export function eraMaterialIds(document) {
  return Object.keys(document).filter(key => /(^ERA_|_era_|_era$)/i.test(key));
}
