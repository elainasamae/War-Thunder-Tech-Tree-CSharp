import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import React from 'react';
import { build } from 'esbuild';

// The active simulator uses the November 11 release with the later UI fixes.
// Link its renderer and the glTF loader against the same Three.js instance.
const previous = 'penetration-20261111-36fb2bd7ac89.js';
const digest = value => createHash('sha256').update(value).digest('hex');
let code = await readFile('Data/assets/' + previous, 'utf8');
if (!digest(code).startsWith('36fb2bd7ac89')) throw Error('Unexpected simulator bundle');
function replace(previousText, next) {
  if (code.split(previousText).length !== 2) throw Error('Unexpected bundle structure: ' + previousText);
  code = code.replace(previousText, () => next);
}
const renderingImport = code.match(/import\{[^}]+\}from"\.\/OrbitControls-[^"]+\.js";/)[0];
replace(renderingImport, `
  import {
    WebGLRenderer as xs, Scene as gs, PerspectiveCamera as ys, HemisphereLight as ks,
    DirectionalLight as vs, GridHelper as ws, Group as Wt, MeshStandardMaterial as Tt,
    DoubleSide as pn, LineBasicMaterial as bs, MeshBasicMaterial as Et, CylinderGeometry as Rt,
    SphereGeometry as xn, AdditiveBlending as gn, ConeGeometry as js, Color as $s,
    DataTexture as Nn, Vector2 as Jt, BufferGeometry as Vn, Float32BufferAttribute as Yn,
    Mesh as it, LineSegments as In, EdgesGeometry as zn, Shape as Ss, Path as _s, ExtrudeGeometry as Es,
    Quaternion as Pn, Vector3 as Zn, NormalBlending as As, LinearFilter as Ns, Raycaster as Rn,
    BoxGeometry as Tn, CapsuleGeometry as Is
  } from 'three';
  import { OrbitControls as Ms } from 'three/addons/controls/OrbitControls.js';
  import { garageAppearance } from './src/shot/garageAppearance.ts';
  import { GaragePage } from './src/shot/GaragePage.tsx';
  import { GroundVehiclePicker } from './src/shot/VehiclePicker.tsx';
  import { useVehicleNames } from './src/shared/vehicle-display-names.tsx';
  import { GroundInspection, GroundViewModes } from './src/shot/GroundInspection.tsx';
  import { useGroundModelFiles } from './src/shot/groundModelFiles.ts';
  import { readGroundView, saveGroundView } from './src/shot/ground-view.ts';
`);
replace('a.jsx(Wn,{label:"攻击车辆",', 'a.jsx(GroundVehiclePicker,{side:"attacker",');
replace('a.jsx(Wn,{label:"目标车辆",', 'a.jsx(GroundVehiclePicker,{side:"target",');
replace(',on=new URLSearchParams(location.search);function Co(){', ';function Co({switcher}){const names=useVehicleNames();const on=new URLSearchParams(location.search);const [groundView,setGroundView]=de.useState(readGroundView);de.useEffect(()=>saveGroundView(groundView),[groundView]);');
replace('children:[z.name," 装甲数据"]','children:[names.label(z.id,z.name)," 装甲数据"]');
replace('"SHOT SIMULATOR"', '"VEHICLE MODELS"');
replace('current:"/penetration/"', 'current:"/models/"');
replace('a.jsx("h1",{children:"击穿模拟"})]})', 'a.jsx("h1",{children:"载具模型"}),switcher,a.jsx(GroundViewModes,{value:groundView,onChange:setGroundView})]})');
// Both ground views consume the same request and selection. Inspection never mounts the firing canvas.
const fileLoader = code.match(/const\[ve,Me\]=de\.useState\(new Set\),\[Ie,ct\][\s\S]*?\[p,ve,Ie\?\.id,e\]\);/);
if (!fileLoader) throw Error('Missing ground model loader');
replace(fileLoader[0], 'const modelFiles=useGroundModelFiles(z?.id??"",z?.dm),ve=modelFiles.index,Ie=modelFiles.files?.data?modelFiles.files:void 0;');
replace(':!I||!z||!Q?a.jsx(', ':groundView!=="exterior"&&z?a.jsx(GroundInspection,{mode:groundView,source:modelFiles,armorClasses:o?.classes,id:z.id,name:names.label(z.id,z.name),picker:a.jsx(GroundVehiclePicker,{side:"target",items:e,value:p,onChange:k=>{if(k!==p){resetVehicleShot();f(k)}}})},z.id):!I||!z||!Q?a.jsx(');
replace('children:a.jsx(Co,{})', 'children:a.jsx(GaragePage,{Ground:Co,header:a.jsx(ms,{current:"/models/"})})');
replace('l.add(f,g);', 'l.add(f,g);const garage=garageAppearance(l,t,f,r,m,h);');
replace('function me(){const{result:P,xray:X}', 'function me(){garage.update(o.current.vehicleId,!o.current.xray&&!o.current.overlay);const{result:P,xray:X}');
replace('[s.result,s.xray]', '[s.result,s.xray,s.vehicleId,s.overlay]');
replace('ref:Z,model:I,result:V', 'ref:Z,vehicleId:z.id,model:I,result:V');
replace('cancelAnimationFrame(Te),R++', 'garage.dispose(),cancelAnimationFrame(Te),R++');
// Give the default three-quarter view room for the tracks and the full gun barrel.
replace('oblique:[L*.78,N+1.1,L*.62]', 'oblique:[L*.92,N+L*.36,L*.98]');
replace('h.target.set(0,N,0),h.update()}c.current=', 'h.target.set(0,N,0),h.update(),garage.frame()}c.current=');
// OrbitControls handles right-button panning. Only a primary left click can fire.
replace('st=P=>{Be={x:P.clientX,y:P.clientY}}', 'st=P=>{Be=P.isPrimary&&P.button===0?{x:P.clientX,y:P.clientY}:null}');
replace('if(!Be||Math.hypot(', 'if(!P.isPrimary||P.button!==0||!Be||Math.hypot(');
replace('拖动旋转视角，滚轮缩放；在装甲上单击即从当前视角开火', '左键拖动旋转，按住右键拖动平移，滚轮缩放。点击车体开火。');
const result = await build({
  stdin: { contents: code, resolveDir: resolve('.'), sourcefile: 'november-simulator.js' },
  bundle: true, minify: true, format: 'esm', target: 'es2022', write: false,
  define: { 'import.meta.env.BASE_URL': '"/"' },
  external: ['./SiteHeader-*.js','./chevron-down-*.js','./shield-check-*.js','./play-*.js','./rotate-ccw-*.js'],
  plugins: [{
    name: 'archived-react',
    setup(builder) {
      const header = code.match(/from"(\.\/SiteHeader-[^"]+\.js)"/)[1];
      builder.onResolve({filter: /^react(?:\/jsx-runtime)?$/}, args => ({path: args.path, namespace: 'archived-react'}));
      builder.onLoad({filter: /.*/, namespace: 'archived-react'}, args => ({
        resolveDir: resolve('.'),
        contents: args.path === 'react' ?
          `import {r as react} from "${header}"; export default react; export const {${Object.keys(React).filter(name => name !== 'default').join(',')}} = react;` :
          `import {j as runtime} from "${header}"; export const {jsx, jsxs, Fragment} = runtime;`,
      }));
      builder.onLoad({filter: /aircraftGarage\.css$/}, async () => ({
        contents: await readFile('src/shot/aircraftGarage.css', 'utf8'), loader: 'text',
      }));
    },
  }],
});
// Keep the archived renderer and its UI helpers on the same shared modules as the page.
const html = await readFile('pages/models/index.html', 'utf8');
const preloads = [...html.matchAll(/<link rel="modulepreload"[^>]+href="\/assets\/([^"]+\.js)"/g)].map(match => match[1]);
const script = Buffer.from(result.outputFiles[0].text.replace(/from"\.\/([^"]+\.js)"/g, (_, name) => {
  const pinned = preloads.find(file => file === name || file.startsWith(name.slice(0, -3) + '-'));
  if (!pinned) throw Error('Missing shared module in the vehicle model page: ' + name);
  return 'from"./' + pinned + '"';
}));
const next = 'penetration-20261111-' + digest(script).slice(0,12) + '.js';
await writeFile('Data/assets/' + next, script);
console.log(next);
