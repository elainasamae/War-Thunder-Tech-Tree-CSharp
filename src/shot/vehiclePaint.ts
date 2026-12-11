import type { DataTexture, MeshStandardMaterial } from 'three';
import type { Target } from './model';

interface Catalogue {
  vehicles: Record<string, string>;
  models: Record<string, string[]>;
  tiles: Record<string, string>;
}
let catalogue: Promise<Catalogue> | undefined;
function paintCatalogue() {
  catalogue ??= fetch('/shot/paint/catalogue.json').then(response => {
    if (!response.ok) throw Error('Paint catalogue unavailable');
    return response.json() as Promise<Catalogue>;
  }).catch(error => { catalogue = undefined; throw error; });
  return catalogue;
}

export function createVehiclePaint(
  host: HTMLElement,
  materials: MeshStandardMaterial[],
  makeTexture: (pixels: Uint8Array, width: number, height: number) => DataTexture,
) {
  const label = document.createElement('span');
  label.className = 'shot-paint-label';
  host.append(label);
  const tile = { value: null as DataTexture | null }, enabled = { value: 0 };
  for (const material of materials) {
    const previous = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.onBeforeCompile = function(shader, renderer) {
      previous.call(this, shader, renderer);
      Object.assign(shader.uniforms, { vehiclePaint: tile, vehiclePaintOn: enabled });
      shader.vertexShader = 'varying vec3 vPaintPosition;\nvarying vec3 vPaintNormal;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          vPaintPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vPaintNormal = mat3(modelMatrix) * normal;`);
      shader.fragmentShader = 'varying vec3 vPaintPosition;\nvarying vec3 vPaintNormal;\nuniform sampler2D vehiclePaint;\nuniform float vehiclePaintOn;\n' +
        shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
          if (vehiclePaintOn > 0.5) {
            vec3 w = abs(normalize(vPaintNormal));
            w *= w;
            w *= w;
            w /= max(w.x + w.y + w.z, 0.0001);
            vec3 p = vPaintPosition * 0.4;
            diffuseColor.rgb = texture2D(vehiclePaint, p.yz).rgb * w.x
                             + texture2D(vehiclePaint, p.xz).rgb * w.y
                             + texture2D(vehiclePaint, p.xy).rgb * w.z;
          }`);
    };
    material.customProgramCacheKey = () => key + '-vehicle-paint-v2';
  }
  let revision = 0, currentId: string | undefined, currentSkin: Target['paint'];
  function clear() {
    enabled.value = 0;
    tile.value?.dispose();
    tile.value = null;
  }
  async function select(id: string, skin?: Target['paint']) {
    if (id === currentId && skin === currentSkin) return;
    currentId = id;
    currentSkin = skin;
    const version = ++revision;
    clear();
    label.textContent = '';
    label.removeAttribute('title');
    delete host.dataset.paint;
    try {
      const { vehicles, models, tiles } = await paintCatalogue();
      let file: string | undefined = vehicles[id];
      if (skin) {
        const base = models[skin.model] ?? [];
        const overrides = [...new Set(base.map(name => skin.replace[name]).filter(Boolean))];
        const name = overrides.length === 1 ? overrides[0] : !overrides.length && base.length === 1 ? base[0] : undefined;
        file = name ? tiles[name] : undefined;
      }
      if (version !== revision) return;
      if (!file || !/^[a-z0-9_-]+\.webp$/.test(file)) throw Error('No matching paint');
      const image = new Image();
      image.src = '/shot/paint/' + file;
      await image.decode();
      if (version !== revision) return;
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      if (!context) throw Error('Could not read paint image');
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      tile.value = makeTexture(new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength), canvas.width, canvas.height);
      enabled.value = 1;
      host.dataset.paint = file;
      label.textContent = '游戏涂装';
      label.title = '按该车型的默认配置选取迷彩贴图，纹理位置按网页模型适配。';
    } catch {
      if (version !== revision) return;
      label.textContent = '示意配色';
      label.title = '当前未载入该车型的基础涂装。';
    }
  }
  return { select, dispose() { revision++; clear(); label.remove(); } };
}
