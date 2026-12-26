import * as T from 'three';

/**
 * How long a picture may take, in milliseconds. From `PARTLY` on only what changes in it is drawn at once; from `SLOW` on a
 * turning view is coarser as well. Whatever was left out follows as soon as nothing moves.
 */
const PARTLY = 12,
  SLOW = 40;
/** After so many milliseconds without a change nothing moves any more. */
const REST = 220;
/** So many pictures may be on their way to the screen; with more of them everything would show later and later. */
const AHEAD = 2;
/** The coarsest picture, in pixels of the graphics card per pixel of the page. */
const COARSEST = 0.5;

/**
 * The renderer, and whether it works without a graphics card (`soft`), as in many remote browsers. Smooth edges triple the
 * work there; more pixels while nothing moves look as good.
 */
export function makeRenderer() {
  const wishes: WebGLContextAttributes = {
    alpha: true,
    depth: true,
    stencil: false,
    antialias: true,
    premultipliedAlpha: true,
    // One part of a picture stays while another one is drawn anew.
    preserveDrawingBuffer: true,
  };
  const open = (antialias: boolean) => {
    const canvas = document.createElement('canvas');
    return { canvas, context: canvas.getContext('webgl2', { ...wishes, antialias }) ?? undefined };
  };
  let made = open(true);
  const { context } = made,
    about = context?.getExtension('WEBGL_debug_renderer_info'),
    name = about ? String(context!.getParameter(about.UNMASKED_RENDERER_WEBGL)) : '',
    soft = /swiftshader|llvmpipe|softpipe|basic render|software/i.test(name);
  if (soft) {
    context!.getExtension('WEBGL_lose_context')?.loseContext();
    made = open(false);
  }
  return { renderer: new T.WebGLRenderer({ ...wishes, ...made }), soft };
}

/** A view and its place on the stage, in pixels of the page from the lower left corner. */
export type Sight = {
  camera: T.PerspectiveCamera;
  x: number;
  y: number;
  width: number;
  height: number;
};
type Field = { left: number; low: number; right: number; top: number };
/** What moves: the view, or something in a part of the space. */
export type Move = 'view' | T.Box3;

const allOf = ({ x, y, width, height }: Sight): Field => ({
  left: x,
  low: y,
  right: x + width,
  top: y + height,
});
const common = (a: Field, b: Field): Field | undefined => {
  const field = {
    left: Math.max(a.left, b.left),
    low: Math.max(a.low, b.low),
    right: Math.min(a.right, b.right),
    top: Math.min(a.top, b.top),
  };
  return field.left < field.right && field.low < field.top ? field : undefined;
};
const around = (a: Field, b: Field): Field => ({
  left: Math.min(a.left, b.left),
  low: Math.min(a.low, b.low),
  right: Math.max(a.right, b.right),
  top: Math.max(a.top, b.top),
});
/** Where a part of the space shows in a view; all of the view if it reaches up to the eye. */
export function fieldOf(space: T.Box3, view: Sight): Field | undefined {
  const { camera, x, y, width, height } = view,
    spots = new T.Box2(),
    corner = new T.Vector4();
  if (space.isEmpty()) return;
  for (let k = 0; k < 8; k++) {
    corner
      .set(
        k & 1 ? space.max.x : space.min.x,
        k & 2 ? space.max.y : space.min.y,
        k & 4 ? space.max.z : space.min.z,
        1,
      )
      .applyMatrix4(camera.matrixWorldInverse)
      .applyMatrix4(camera.projectionMatrix);
    if (corner.w < camera.near) return allOf(view);
    spots.expandByPoint(new T.Vector2(corner.x / corner.w, corner.y / corner.w));
  }
  // Two pixels more for smooth edges.
  return common(allOf(view), {
    left: Math.floor(x + ((spots.min.x + 1) / 2) * width) - 2,
    low: Math.floor(y + ((spots.min.y + 1) / 2) * height) - 2,
    right: Math.ceil(x + ((spots.max.x + 1) / 2) * width) + 2,
    top: Math.ceil(y + ((spots.max.y + 1) / 2) * height) + 2,
  });
}

/**
 * Draws the stage, at most once for each picture of the screen: the vehicle (`main`) and in a corner before it the other
 * side (`other`), if there is one, which is drawn by way of `aside`. `prepare` is called before each picture.
 */
export function stagePainter(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  soft: boolean,
  parts: {
    /** `whole`: nothing may be left out of this picture. Says whether something was. */
    prepare(whole: boolean): boolean;
    main(): Sight;
    other(): Sight | undefined;
    aside(draw: () => void): void;
  },
) {
  const gl = renderer.getContext() as WebGL2RenderingContext,
    /** Pixels of the graphics card per pixel of the page while nothing moves. */
    still = Math.min(2, devicePixelRatio * (soft ? 1.5 : 1));
  renderer.setPixelRatio(still);
  let queued = false,
    polling = false,
    rest = 0,
    /** What is due: all of it as it should be, or the view while it turns, or else what lies in `area`. */
    due: 'all' | 'view' | 'part' = 'all',
    /** The same number for a turning view, as far as it is known that this is slow. */
    coarse = still,
    /** Whether the other side turns along. */
    both = true;
  const area = new T.Box3(),
    /** Pictures that the graphics card works on. */
    waiting: { sync: WebGLSync | null; start: number; kind: 'all' | 'view' | 'part' }[] = [],
    /** How long the last ones took of which nothing was left out. */
    times: number[] = [];
  let finished = 0;

  /** Even a picture that is not worth much takes long. */
  const isSlow = () => times.length > 0 && Math.min(...times) > SLOW;
  function check() {
    let first = true;
    while (waiting.length) {
      const [{ sync, start, kind }] = waiting,
        now = performance.now();
      // A card that was lost never answers.
      if (sync && gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.UNSIGNALED && now - start < 4000)
        return;
      waiting.shift();
      gl.deleteSync(sync);
      const time = now - Math.max(start, finished);
      finished = now;
      // Several were finished since the last look: nobody knows when.
      if (!first) continue;
      first = false;
      if (kind === 'all') {
        times.push(time);
        if (times.length > 4) times.shift();
      } else if (kind === 'view' && time > SLOW) {
        if (coarse <= COARSEST) both = false;
        coarse = Math.max(COARSEST, coarse * 0.8);
      }
    }
  }
  function poll() {
    if (polling || !waiting.length) return;
    polling = true;
    setTimeout(() => {
      polling = false;
      check();
      poll();
    }, 3);
  }
  function drawView({ camera, x, y, width, height }: Sight, field: Field, empty = false) {
    renderer.setScissor(field.left, field.low, field.right - field.left, field.top - field.low);
    renderer.setScissorTest(true);
    renderer.setViewport(x, y, width, height);
    if (empty) renderer.clear();
    else renderer.render(scene, camera);
    renderer.setScissorTest(false);
  }

  function frame() {
    queued = false;
    check();
    // The last one, which leaves nothing out, does not wait.
    if (due !== 'all' && waiting.length >= AHEAD) return queue();
    const start = performance.now(),
      main = parts.main(),
      other = parts.other(),
      time = Math.min(...times),
      slow = isSlow(),
      partly = due === 'part' && times.length > 0 && time > PARTLY,
      turning = due === 'view' && slow,
      rough = parts.prepare(due === 'all') || partly || turning;
    if (!slow) {
      coarse = still;
      both = true;
    }
    if (!partly) {
      if (turning && coarse === still)
        coarse = Math.max(COARSEST, still * Math.sqrt((SLOW * 0.7) / time));
      const ratio = turning ? Math.min(still, coarse) : still;
      if (ratio !== renderer.getPixelRatio()) renderer.setPixelRatio(ratio);
    }
    const shown = partly ? fieldOf(area, main) : allOf(main);
    if (shown) drawView(main, shown);
    if (other && !partly) parts.aside(() => drawView(other, allOf(other), turning && !both));
    else if (other) {
      const changed = slow ? undefined : fieldOf(area, other),
        // The main view went over it.
        spoilt = shown && common(shown, allOf(other)),
        field = changed && spoilt ? around(changed, spoilt) : (changed ?? spoilt);
      if (field) parts.aside(() => drawView(other, field));
    }
    renderer.setViewport(0, 0, main.width, main.height);
    waiting.push({
      sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0),
      start,
      kind: partly ? 'part' : turning ? 'view' : 'all',
    });
    gl.flush();
    poll();
    due = 'part';
    area.makeEmpty();
    clearTimeout(rest);
    // How fast this computer is shows after two pictures.
    if (rough || times.length + waiting.length < 2) {
      rest = window.setTimeout(() => render(), REST);
    }
  }
  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(frame);
  }
  /** Something changed: all of the picture, as it should be, or while something moves that alone. */
  function render(move?: Move) {
    if (!move) due = 'all';
    else if (move !== 'view') area.union(move);
    else if (due === 'part') due = 'view';
    queue();
  }
  return {
    render,
    /** Whether a picture of all of the stage takes longer than somebody who moves something would wait. */
    isSlow,
    /** Whether the graphics card still works on what it got before. */
    isBehind: () => waiting.length >= AHEAD,
  };
}
