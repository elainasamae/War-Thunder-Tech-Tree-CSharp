import { uiText } from '../shared/site-language';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import {
  angleDirection,
  constrainDirection,
  directionAngles,
  effectiveLocks,
  type DragMode,
  type Locks,
  type PointId,
  type Points,
  type Vec3,
} from './geometry';
import { type Flight } from '../missiles/physics';
import { useMissileNames } from '../missiles/useMissileNames';
import { MissileTelemetryCard, TELEMETRY_ID } from '../missiles/MissileTelemetryCard';
import { sampleAtTime } from '../missiles/telemetry';

export type View = 'perspective' | 'top' | 'front' | 'side';
export interface SceneHandle {
  view: (view: View) => void;
  fit: () => void;
}
interface Props {
  points: Points;
  active: PointId;
  locks: Record<PointId, Locks>;
  mode: DragMode;
  radius: number | null;
  flight: Flight | null;
  time: number;
  dragging: boolean;
  onSelect: (id: PointId) => void;
  onMove: (id: PointId, desired: Vec3) => Vec3;
  onDrag: (dragging: boolean) => void;
  /** Launch direction shown by the arrow at the launcher: heading (0° along +X, 90° along +Z) and pitch, degrees. */
  aim: { heading: number; pitch: number };
  /** Dragging the arrow head sets a new launch direction. */
  onAim: (heading: number, pitch: number) => void;
  /** Direction components (X, Y, Z) held while the arrow is dragged. */
  aimLocks: Locks;
}
const v3 = (v: Vec3) => new THREE.Vector3(...v);
const COLORS = { launcher: 0xe0a526, target: 0xe5634f };
const AIM_COLOR = 0xf0a91c;
/** Arrow length in marker units (markers are scaled to a constant size on screen). */
const AIM_LENGTH = 34;
const AIM_HEAD = 6;
const aimVector = (heading: number, pitch: number) => v3(angleDirection(heading, pitch));

export const Scene3D = forwardRef<SceneHandle, Props>(function Scene3D(props, ref) {
  const { missileName } = useMissileNames();
  const host = useRef<HTMLDivElement>(null);
  const launcherLabel = useRef<HTMLButtonElement>(null),
    targetLabel = useRef<HTMLButtonElement>(null);
  const projectileHit = useRef<HTMLButtonElement>(null);
  const [hovered, setHovered] = useState(false);
  useEffect(() => setHovered(false), [props.flight, props.dragging]);
  const latest = useRef(props);
  latest.current = props;
  const api = useRef<SceneHandle | null>(null);
  const [error, setError] = useState('');
  useImperativeHandle(
    ref,
    () => ({ view: (v) => api.current?.view(v), fit: () => api.current?.fit() }),
    [],
  );

  useEffect(() => {
    const element = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch {
      setError('浏览器未能启动三维渲染。请开启硬件加速后重新加载此测试页。');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0xe9ebe4);
    renderer.domElement.setAttribute('aria-label', uiText('三维弹道场景，拖动彩色箭头移动点位'));
    renderer.domElement.dataset.testid = 'scene-canvas';
    element.prepend(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 10, 3000000);
    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.1;
    orbit.minDistance = 300;
    orbit.maxDistance = 1200000;
    orbit.maxPolarAngle = Math.PI * 0.49;
    const transform = new TransformControls(camera, renderer.domElement);
    transform.setMode('translate');
    transform.setSpace('world');
    transform.setSize(0.86);
    transform.setColors(0xda6d79, 0x28a984, 0x5e8ade, 0xf3b951);
    scene.add(transform.getHelper());

    const grid = new THREE.GridHelper(60000, 60, 0xa3a99a, 0xcfd3c6);
    let gridSize = 60000;
    let gridColors: [number, number] = [0xa3a99a, 0xcfd3c6];
    scene.add(grid);
    const axes = new THREE.AxesHelper(7000);
    axes.setColors(0xda6d79, 0x28a984, 0x5e8ade);
    axes.position.y = 4;
    scene.add(axes);
    const markers = {} as Record<PointId, THREE.Group>;
    (['launcher', 'target'] as PointId[]).forEach((id) => {
      const group = new THREE.Group();
      group.userData.point = id;
      group.add(
        new THREE.Mesh(
          new THREE.SphereGeometry(1, 24, 16),
          new THREE.MeshBasicMaterial({ color: COLORS[id] }),
        ),
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.45, 0.09, 8, 32),
        new THREE.MeshBasicMaterial({ color: COLORS[id], transparent: true, opacity: 0.55 }),
      );
      ring.rotation.x = Math.PI / 2;
      group.add(ring);
      group.position.copy(v3(latest.current.points[id]));
      markers[id] = group;
      scene.add(group);
    });
    const groundLines = (['launcher', 'target'] as PointId[]).map((id) => {
      const line = new THREE.Line(
        new THREE.BufferGeometry(),
        new THREE.LineDashedMaterial({
          color: COLORS[id],
          dashSize: 140,
          gapSize: 100,
          transparent: true,
          opacity: 0.35,
        }),
      );
      scene.add(line);
      return line;
    });
    const direct = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineDashedMaterial({
        color: 0x94a0b8,
        dashSize: 240,
        gapSize: 180,
        transparent: true,
        opacity: 0.7,
      }),
    );
    scene.add(direct);
    const pathMaterial = new LineMaterial({ color: 0xa86f00, linewidth: 3 });
    const trajectory = new Line2(new LineGeometry(), pathMaterial);
    scene.add(trajectory);
    const targetTrail = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineDashedMaterial({
        color: 0xee8061,
        dashSize: 150,
        gapSize: 100,
        transparent: true,
        opacity: 0.6,
      }),
    );
    scene.add(targetTrail);
    const projectile = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x8e51d5 }),
    );
    scene.add(projectile);
    const movingTarget = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 12),
      new THREE.MeshBasicMaterial({ color: COLORS.target }),
    );
    scene.add(movingTarget);
    // Launch direction: a yellow arrow at the launcher whose head can be dragged around it.
    const aimArrow = new THREE.Group();
    const aimMaterial = new THREE.MeshBasicMaterial({ color: AIM_COLOR, depthTest: false, transparent: true });
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.6, AIM_LENGTH - AIM_HEAD - 1.5).translate(0, (AIM_LENGTH - AIM_HEAD - 1.5) / 2 + 1.5, 0),
      aimMaterial,
    );
    const head = new THREE.Mesh(new THREE.ConeGeometry(2.4, AIM_HEAD, 18).translate(0, AIM_LENGTH - AIM_HEAD / 2, 0), aimMaterial);
    // A larger invisible ball around the head makes it easy to grab, also with a finger.
    const grip = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 12, 8).translate(0, AIM_LENGTH - AIM_HEAD / 2, 0),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    for (const part of [shaft, head, grip]) part.renderOrder = 20;
    aimArrow.add(shaft, head, grip);
    scene.add(aimArrow);
    const sphere = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.SphereGeometry(1, 28, 16)),
      new THREE.LineBasicMaterial({ color: 0x9aa39a, transparent: true, opacity: 0.1 }),
    );
    sphere.visible = false;
    scene.add(sphere);

    const updateTheme = () => {
      const dark = document.documentElement.dataset.theme === 'dark';
      renderer.setClearColor(dark ? 0x0f1318 : 0xe9ebe4);
      gridColors = dark ? [0x46505c, 0x252c35] : [0xa3a99a, 0xcfd3c6];
      const replacement = new THREE.GridHelper(gridSize, gridSize / 1000, ...gridColors);
      grid.geometry.dispose();
      grid.geometry = replacement.geometry;
      replacement.material.dispose();
      pathMaterial.color.setHex(dark ? 0xe0a526 : 0xa86f00);
      projectile.material.color.setHex(dark ? 0xc393ff : 0x8e51d5);
    };
    updateTheme();
    window.addEventListener('wt-theme-change', updateTheme);

    let lastFlight: Flight | null | undefined;
    let lastPoints = '';
    let attached: PointId | null = null;
    let raf = 0,
      disposed = false;
    const replaceGeometry = (object: THREE.Line, points: THREE.Vector3[]) => {
      object.geometry.dispose();
      object.geometry = new THREE.BufferGeometry().setFromPoints(points);
      if (object.material instanceof THREE.LineDashedMaterial) object.computeLineDistances();
    };
    const fit = (view: View = 'perspective') => {
      const p = latest.current;
      const bounds = new THREE.Box3().setFromPoints([
        v3(p.points.launcher),
        v3(p.points.target),
        ...(p.flight?.samples.map((s) => new THREE.Vector3(s.x, s.y, s.z)) ?? []),
      ]);
      const center = bounds.getCenter(new THREE.Vector3());
      const extent = Math.max(bounds.getSize(new THREE.Vector3()).length(), 5000);
      const directions: Record<View, THREE.Vector3> = {
        perspective: new THREE.Vector3(0.9, 0.8, 1.2),
        top: new THREE.Vector3(0, 1, 0.0001),
        front: new THREE.Vector3(0, 0.18, 1),
        side: new THREE.Vector3(1, 0.18, 0),
      };
      camera.position
        .copy(center)
        .add(
          directions[view].normalize().multiplyScalar(extent * Math.max(1.7, 1.4 / camera.aspect)),
        );
      camera.up.set(0, 1, 0);
      orbit.target.copy(center);
      orbit.update();
    };
    api.current = { view: (v) => fit(v), fit: () => fit() };
    const resize = () => {
      const { width, height } = element.getBoundingClientRect();
      camera.aspect = Math.max(width, 1) / Math.max(height, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      pathMaterial.resolution.set(width, height);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();
    fit();
    const select = (event: PointerEvent) => {
      if (event.button !== 0 || transform.dragging || transform.axis !== null) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const ray = new THREE.Raycaster();
      ray.setFromCamera(
        new THREE.Vector2(
          ((event.clientX - rect.left) / rect.width) * 2 - 1,
          (-(event.clientY - rect.top) / rect.height) * 2 + 1,
        ),
        camera,
      );
      const hit = ray.intersectObjects(Object.values(markers), true)[0];
      if (hit) {
        let node: THREE.Object3D | null = hit.object;
        while (node && !node.userData.point) node = node.parent;
        if (node) latest.current.onSelect(node.userData.point as PointId);
      }
    };
    renderer.domElement.addEventListener('pointerdown', select);
    // Aim drag: the head moves on a sphere around the launcher; captured before the orbit and gizmo see the
    // pointer so the view does not turn while aiming.
    let aiming: { radius: number; pointer: number } | null = null;
    let pendingAim: [number, number] | null = null;
    const pointerRay = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const ray = new THREE.Raycaster();
      ray.setFromCamera(
        new THREE.Vector2(
          ((event.clientX - rect.left) / rect.width) * 2 - 1,
          (-(event.clientY - rect.top) / rect.height) * 2 + 1,
        ),
        camera,
      );
      return ray;
    };
    const aimFrom = (event: PointerEvent) => {
      if (!aiming) return;
      const ray = pointerRay(event).ray;
      const center = markers.launcher.position;
      const tip = center.clone().addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(aimArrow.quaternion), aiming.radius);
      const toCenter = center.clone().sub(ray.origin);
      const along = toCenter.dot(ray.direction);
      const nearest = ray.origin.clone().addScaledVector(ray.direction, along);
      const gap = nearest.distanceTo(center);
      let point: THREE.Vector3;
      if (gap <= aiming.radius) {
        // Of the two crossings of the sphere, keep the one nearer the arrow's current tip.
        const half = Math.sqrt(aiming.radius ** 2 - gap ** 2);
        const a = ray.origin.clone().addScaledVector(ray.direction, along - half),
          b = ray.origin.clone().addScaledVector(ray.direction, along + half);
        point = a.distanceTo(tip) <= b.distanceTo(tip) ? a : b;
      } else point = nearest;
      const d = point.sub(center).normalize();
      if (!Number.isFinite(d.x)) return;
      // Locked components of the direction stay put; the free ones follow the pointer.
      const { aim, aimLocks } = latest.current;
      const constrained = constrainDirection(angleDirection(aim.heading, aim.pitch), d.toArray() as Vec3, aimLocks);
      if (!constrained) return;
      const angles = directionAngles(constrained);
      pendingAim = [angles.heading, angles.pitch];
    };
    const aimMove = (event: PointerEvent) => {
      if (!aiming || event.pointerId !== aiming.pointer) return;
      event.preventDefault();
      aimFrom(event);
    };
    const aimEnd = (event: PointerEvent) => {
      if (!aiming || event.pointerId !== aiming.pointer) return;
      aiming = null;
      orbit.enabled = true;
      window.removeEventListener('pointermove', aimMove);
      window.removeEventListener('pointerup', aimEnd);
      window.removeEventListener('pointercancel', aimEnd);
    };
    const aimStart = (event: PointerEvent) => {
      if (event.button !== 0 || transform.axis !== null || transform.dragging || latest.current.aimLocks.every(Boolean)) return;
      if (!pointerRay(event).intersectObject(grip, false).length) return;
      event.stopPropagation();
      event.preventDefault();
      aiming = { radius: (AIM_LENGTH - AIM_HEAD / 2) * markers.launcher.scale.x, pointer: event.pointerId };
      orbit.enabled = false;
      window.addEventListener('pointermove', aimMove, { passive: false });
      window.addEventListener('pointerup', aimEnd);
      window.addEventListener('pointercancel', aimEnd);
    };
    element.addEventListener('pointerdown', aimStart, { capture: true });
    transform.addEventListener('dragging-changed', (event) => {
      orbit.enabled = !event.value;
      latest.current.onDrag(Boolean(event.value));
    });
    transform.addEventListener('objectChange', () => {
      const id = attached;
      if (!id) return;
      const accepted = latest.current.onMove(id, markers[id].position.toArray() as Vec3);
      markers[id].position.set(...accepted);
    });
    const animate = () => {
      if (disposed) return;
      const p = latest.current;
      if (attached !== p.active && !transform.dragging) {
        attached = p.active;
        transform.attach(markers[p.active]);
      }
      const locks = effectiveLocks(p.locks[p.active], p.mode);
      transform.showX = !locks[0];
      transform.showY = !locks[1];
      transform.showZ = !locks[2];
      transform.showXY = !locks[0] && !locks[1];
      transform.showYZ = !locks[1] && !locks[2];
      transform.showXZ = !locks[0] && !locks[2];
      transform.enabled = !locks.every(Boolean);
      const pointKey = JSON.stringify(p.points);
      if (pointKey !== lastPoints) {
        lastPoints = pointKey;
        const nextGridSize =
          Math.ceil(
            Math.max(
              60000,
              Math.max(
                Math.abs(p.points.target[0] - p.points.launcher[0]),
                Math.abs(p.points.target[2] - p.points.launcher[2]),
              ) *
                1.5 +
                20000,
            ) / 1000,
          ) * 1000;
        if (nextGridSize !== gridSize) {
          const replacement = new THREE.GridHelper(
            nextGridSize,
            nextGridSize / 1000,
            ...gridColors,
          );
          grid.geometry.dispose();
          grid.geometry = replacement.geometry;
          replacement.material.dispose();
          gridSize = nextGridSize;
        }
        grid.position.set(
          Math.round((p.points.launcher[0] + p.points.target[0]) / 2000) * 1000,
          0,
          Math.round((p.points.launcher[2] + p.points.target[2]) / 2000) * 1000,
        );
        (['launcher', 'target'] as PointId[]).forEach((id, i) => {
          markers[id].position.copy(v3(p.points[id]));
          replaceGeometry(groundLines[i], [
            v3(p.points[id]),
            new THREE.Vector3(p.points[id][0], 0, p.points[id][2]),
          ]);
        });
        replaceGeometry(direct, [v3(p.points.launcher), v3(p.points.target)]);
      }
      sphere.visible = p.radius !== null;
      if (p.radius !== null) {
        sphere.position.copy(markers[p.active === 'launcher' ? 'target' : 'launcher'].position);
        sphere.scale.setScalar(p.radius);
      }
      if (lastFlight !== p.flight) {
        lastFlight = p.flight;
        trajectory.geometry.dispose();
        trajectory.geometry = new LineGeometry();
        if (p.flight) {
          trajectory.geometry.setPositions(p.flight.samples.flatMap((s) => [s.x, s.y, s.z]));
          trajectory.computeLineDistances();
          replaceGeometry(
            targetTrail,
            p.flight.samples.map((s) => new THREE.Vector3(s.tx, s.ty, s.tz)),
          );
        }
      }
      trajectory.visible = !!p.flight && !p.dragging;
      targetTrail.visible = !!p.flight && !p.dragging;
      projectile.visible = !!p.flight && !p.dragging;
      movingTarget.visible = !!p.flight && !p.dragging && p.time > 0;
      if (p.flight) {
        const samples = p.flight.samples;
        let i = samples.findIndex((s) => s.t >= p.time);
        if (i < 0) i = samples.length - 1;
        const a = samples[Math.max(0, i - 1)],
          b = samples[i];
        if (a && b) {
          const f = b.t === a.t ? 0 : THREE.MathUtils.clamp((p.time - a.t) / (b.t - a.t), 0, 1);
          projectile.position.set(
            THREE.MathUtils.lerp(a.x, b.x, f),
            THREE.MathUtils.lerp(a.y, b.y, f),
            THREE.MathUtils.lerp(a.z, b.z, f),
          );
          movingTarget.position.set(
            THREE.MathUtils.lerp(a.tx, b.tx, f),
            THREE.MathUtils.lerp(a.ty, b.ty, f),
            THREE.MathUtils.lerp(a.tz, b.tz, f),
          );
          projectile.scale.setScalar(camera.position.distanceTo(projectile.position) / 180);
          movingTarget.scale.setScalar(camera.position.distanceTo(movingTarget.position) / 160);
        }
      }
      (['launcher', 'target'] as PointId[]).forEach((id) => {
        const marker = markers[id];
        marker.scale.setScalar(camera.position.distanceTo(marker.position) / 180);
        const label = id === 'launcher' ? launcherLabel.current : targetLabel.current;
        if (label) {
          const ndc = marker.position.clone().project(camera);
          const rect = element.getBoundingClientRect();
          label.style.left = `${(ndc.x + 1) * 0.5 * rect.width}px`;
          label.style.top = `${(1 - ndc.y) * 0.5 * rect.height}px`;
          label.style.visibility =
            ndc.z > 1 || ndc.z < -1 || Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1
              ? 'hidden'
              : 'visible';
        }
      });
      // One launch-direction update per frame while dragging; the page recomputes the flight from it.
      if (pendingAim) {
        const [h, pitch] = pendingAim;
        pendingAim = null;
        if (h !== p.aim.heading || pitch !== p.aim.pitch) p.onAim(h, pitch);
      }
      aimArrow.position.copy(markers.launcher.position);
      aimArrow.scale.copy(markers.launcher.scale);
      aimArrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), aimVector(p.aim.heading, p.aim.pitch));
      aimArrow.visible = !p.dragging;
      orbit.update();
      renderer.render(scene, camera);
      const hit = projectileHit.current;
      if (hit) {
        const ndc = projectile.position.clone().project(camera);
        const visible =
          projectile.visible &&
          ndc.z >= -1 &&
          ndc.z <= 1 &&
          Math.abs(ndc.x) <= 1 &&
          Math.abs(ndc.y) <= 1;
        hit.style.display = visible ? '' : 'none';
        if (visible) {
          hit.style.left = `${(ndc.x + 1) * 0.5 * element.clientWidth}px`;
          hit.style.top = `${(1 - ndc.y) * 0.5 * element.clientHeight}px`;
        }
      }
      raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('wt-theme-change', updateTheme);
      api.current = null;
      renderer.domElement.removeEventListener('pointerdown', select);
      element.removeEventListener('pointerdown', aimStart, { capture: true });
      window.removeEventListener('pointermove', aimMove);
      window.removeEventListener('pointerup', aimEnd);
      window.removeEventListener('pointercancel', aimEnd);
      transform.dispose();
      orbit.dispose();
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
        else mesh.material?.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div className="scene" ref={host}>
      {uiText(error && (
        <div className="scene-error" role="alert">
          {uiText(error)}
        </div>
      ))}
      {!error && (
        <>
          <button
            ref={launcherLabel}
            className={`scene-label launcher ${props.active === 'launcher' ? 'active' : ''}`}
            onClick={() => props.onSelect('launcher')}
          >{uiText("发射点 ")}<span>A</span>
          </button>
          <button
            ref={targetLabel}
            className={`scene-label target ${props.active === 'target' ? 'active' : ''}`}
            onClick={() => props.onSelect('target')}
          >{uiText("目标点 ")}<span>B</span>
          </button>
          {props.flight && (
            <button
              ref={projectileHit}
              className="scene-missile-hotspot"
              aria-label={uiText(`查看 ${missileName(props.flight.missile)} 当前参数`)}
              aria-describedby={hovered ? TELEMETRY_ID : undefined}
              onMouseEnter={() => setHovered(true)}
              onMouseLeave={(event) => {
                if (document.activeElement !== event.currentTarget) setHovered(false);
              }}
              onFocus={() => setHovered(true)}
              onBlur={() => setHovered(false)}
              onClick={() => setHovered(true)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') setHovered(false);
              }}
            />
          )}
          {hovered && props.flight && projectileHit.current && !props.dragging && (
            <MissileTelemetryCard
              flight={props.flight}
              sample={sampleAtTime(props.flight, props.time)!}
              time={props.time}
              color="#8e51d5"
              anchor={projectileHit.current}
            />
          )}
          <div className="scene-help">
            <span className="desktop-scene-help">{uiText("拖动彩色箭头摆放 · 拖动黄色箭头调整发射方向 · 左键旋转 · 右键平移 · 滚轮缩放 · 悬停导弹查看参数")}</span>
            <span className="mobile-scene-help">{uiText("拖动彩色箭头摆放 · 拖动黄色箭头调整发射方向 · 单指旋转 · 双指缩放 / 平移 · 点击导弹查看参数")}</span>
          </div>
          <div className="axis-legend">
            <span className="x">X</span>
            <span className="y">{uiText("Y 高度")}</span>
            <span className="z">Z</span>
            <small>{uiText("网格 1 km · 各轴等比例")}</small>
          </div>
        </>
      )}
    </div>
  );
});
