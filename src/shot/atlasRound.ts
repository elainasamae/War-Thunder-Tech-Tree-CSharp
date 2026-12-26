import { CylinderGeometry, Group, Mesh, MeshBasicMaterial, Texture } from 'three';
import atlas from './projectile-sprites.json';
import { mappedModel } from './projectileArt';

let sheet: Texture<HTMLImageElement> | undefined;
function texture(url: string) {
  if (!sheet) {
    const image = new Image();
    const map = new Texture<HTMLImageElement>(image);
    map.colorSpace = 'srgb';
    image.onload = () => {
      map.needsUpdate = true;
    };
    image.src = url;
    sheet = map;
  }
  return sheet;
}

// The full GLB takes precedence. If unavailable, use the registered outline to
// distinguish a missile from a gun shell with the same damage family.
export function atlasRound(key?: string, caliber?: number, url?: string) {
  const name = mappedModel(key);
  if (!name || !/rocket|missile|^125mm_9m119m/.test(name)) return;
  const sprite = atlas.sprites[name as keyof typeof atlas.sprites];
  const [x, y, w] = sprite.rect;
  const [sw, sh] = atlas.size;
  const rings = sprite.edge.slice().reverse();
  const diameters = rings.map(([, top, bottom]) => bottom - top).sort((a, b) => a - b);
  const diameter = Math.max(1, diameters[Math.floor(diameters.length / 2)]);
  const scale = (caliber || 100) / 1000 / diameter;
  const segments = 16;
  const geometry = new CylinderGeometry(1, 1, 1, segments, rings.length - 1, true);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < rings.length; i++) {
    const [col, top, bottom] = rings[i];
    const span = bottom - top;
    for (let j = 0; j <= segments; j++) {
      const k = i * (segments + 1) + j;
      const angle = (j * Math.PI * 2) / segments;
      // Keep fins thin instead of turning their span into a full circular ring.
      const radius = ((j % 4 ? Math.min(span, diameter) : span) * scale) / 2;
      position.setXYZ(k, radius * Math.sin(angle), (col - w + 1) * scale, radius * Math.cos(angle));
      uv.setXY(
        k,
        (x + col + 0.5) / sw,
        1 - (y + (top + bottom + Math.cos(angle) * (span - 1)) / 2) / sh,
      );
    }
  }
  geometry.computeBoundingSphere();
  const material = new MeshBasicMaterial({ color: 0xbac5ce, depthTest: false, depthWrite: false });
  if (url && typeof Image !== 'undefined') {
    const map = texture(url);
    const apply = () => {
      material.map = map;
      material.color.set(0xffffff);
      material.needsUpdate = true;
    };
    if (map.image.naturalWidth) apply();
    else if (!map.image.complete) {
      map.image.addEventListener('load', apply, { once: true });
      material.addEventListener('dispose', () => map.image.removeEventListener('load', apply));
    }
  }
  const mesh = new Mesh(geometry, material);
  mesh.userData.ownMaterial = true;
  mesh.renderOrder = 7;
  mesh.name = name;
  return new Group().add(mesh);
}
