import standard from './catalogue.json';
import special from './vehicles.json';
import planes from './aircraft.json';
import { replayCountries } from '../replays/countries';
import { identifyVariants } from './variants';
export type Kind = 'ground' | 'air' | 'heli';
/** A texture of an aircraft: a skin replaces it as a whole, so its picture is needed in full. */
export type Skin = {
  image: string;
  width: number;
  height: number;
  /** Its alpha channel, if that cuts something out. */
  alpha?: string;
  /** The aircraft wears it instead of its model's own, which would come back below any other skin. */
  standard?: boolean;
};
type Vehicle = {
  name: string;
  thumbnail?: string;
  file: string;
  bindings: Record<string, string>;
  folder: string;
  kind: Kind;
  nation: string;
  rank?: number;
  /** The camouflage texture in the game's model: one for all its materials, or one for each. */
  camo?: string | Record<string, string>;
  /** Of aircraft, by part; the first one is the airframe. */
  skins?: Record<string, Skin>;
};
export const fleet: Record<string, Vehicle> = {};
/** The camouflage that a skin can replace on a material. Interiors have their own plain colours. */
export function camouflage({ camo }: Vehicle, material: string) {
  const name = typeof camo === 'string' ? camo : camo?.[material];
  return name?.includes('_inside_') ? undefined : name;
}
for (const [key, config] of Object.entries({ ...special, ...standard }))
  fleet[key] = { folder: 'WTWIKI_' + key, kind: 'ground', nation: key.split('_')[0], ...config };
{
  // build-paint-aircraft.mjs writes them as short rows: there are more than a thousand.
  const { images, aircraft } = planes as unknown as {
    images: Record<string, [string, number, number, string?]>;
    aircraft: Record<
      string,
      [string, string, number, 0 | 1, string, Record<string, string>, Record<string, string>?]
    >;
  };
  for (const [key, row] of Object.entries(aircraft)) {
    const [name, nation, rank, rotor, file, bindings, worn] = row,
      skins: Record<string, Skin> = {};
    for (const part of Object.values(bindings)) {
      const [image, width, height, alpha] = images[worn?.[part] ?? part];
      skins[part] = { image, width, height, alpha, standard: !!worn?.[part] };
    }
    const kind = rotor ? 'heli' : 'air';
    fleet[key] = { name, file, bindings, folder: 'WTWIKI_' + key, kind, nation, rank, skins };
  }
}
identifyVariants(fleet);
// The first part of a ground vehicle's id names its nation.
const nations = {
  us: 'usa',
  germ: 'germany',
  ussr: 'ussr',
  uk: 'britain',
  jp: 'japan',
  cn: 'china',
  it: 'italy',
  fr: 'france',
  sw: 'sweden',
  il: 'israel',
};
const countries = Object.fromEntries(
  Object.entries(nations).map(([code, name]) => [code, replayCountries[name]]),
);
const ranks = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
/** The picture of the tech tree's card. */
const slot = (key: string) =>
  'https://static.encyclopedia.warthunder.com/slots/' + (fleet[key].thumbnail ?? key) + '.png';
function picture(src: string, width: number, height: number, lazy = true) {
  const img = document.createElement('img');
  Object.assign(img, {
    alt: '',
    width,
    height,
    decoding: 'async',
    loading: lazy ? 'lazy' : 'eager',
  });
  // A vehicle without a picture keeps its place in the row.
  img.onerror = () => (img.style.visibility = 'hidden');
  img.src = src;
  return img;
}
/** Stands in for a picture that does not come. */
const NONE =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="74" height="52" fill="none" stroke="#8a8a94" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 34h42l4-5H17z"/><path d="M27 29l2-7h13l3 7M44 24h17"/><circle cx="21" cy="34" r="3"/><circle cx="36" cy="34" r="3"/><circle cx="51" cy="34" r="3"/></svg>',
  );
/** Their server turns a request down now and then, so it is asked again before giving up. */
function insist(img: HTMLImageElement, src: string) {
  let tries = 0;
  img.onerror = () => {
    if (img.src === NONE) return;
    tries++;
    if (tries < 3) setTimeout(() => (img.src = src + '?' + tries), tries * 900);
    else img.src = NONE;
  };
}
/** A vehicle's picture; its box is marked until it is there. */
function thumbnail(key: string) {
  const img = picture(slot(key), 74, 52);
  img.className = 'paint-wait';
  img.addEventListener('load', () => img.classList.remove('paint-wait'));
  insist(img, slot(key));
  return img;
}
const normalize = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^a-z0-9\u3400-\u9fff]/g, '');
const kinds: [Kind, string, string][] = [
  ['ground', '陆战', '辆'],
  ['air', '空军', '架'],
  ['heli', '直升机', '架'],
];
/** Vehicles outside the trees have no rank. */
const OTHER = 99;
/** So many rows are added at a time. */
const BATCH = 90;
type Choice = { kind: Kind; nation: string; rank: number };
const STORE = 'paint-fleet';
/** What was chosen before the last vehicle was opened: that loads the page anew. */
function remembered(kind: Kind): Choice {
  const fresh = { kind, nation: '', rank: 0 };
  try {
    const last = JSON.parse(sessionStorage.getItem(STORE) ?? 'null') as Choice | null;
    return last?.kind === kind ? { ...fresh, ...last } : fresh;
  } catch {
    return fresh;
  }
}
export function setupPicker(id: string, change: (next: string) => void) {
  const dialog = document.querySelector<HTMLDialogElement>('#fleet')!;
  const button = document.querySelector<HTMLButtonElement>('#vehicle')!;
  const input = dialog.querySelector('input')!;
  const results = dialog.querySelector('#matches')!;
  const info = dialog.querySelector('output')!;
  const items = Object.entries(fleet)
    .map(([key, v]) => ({
      key,
      v,
      rank: v.rank || OTHER,
      text: normalize(
        v.name + ' ' + key + ' ' + countries[v.nation].name + ' ' + v.file.split('-')[0],
      ),
    }))
    .sort(
      (a, b) => a.rank - b.rank || a.v.name.localeCompare(b.v.name, 'zh-CN', { numeric: true }),
    );
  type Item = (typeof items)[number];
  const choice = remembered(fleet[id].kind);
  /** A row of buttons, one of which is chosen. */
  function chips<V extends string | number>(
    box: Element,
    values: readonly (readonly [V, string, string?])[],
    chosen: () => V,
    choose: (value: V) => void,
  ) {
    const buttons = values.map(([value, label, flag]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.value = String(value);
      if (flag) b.append(picture(flag, 22, 15, false));
      b.append(label);
      b.onclick = () => {
        choose(value);
        filter();
      };
      box.append(b);
      return [value, b] as const;
    });
    return (any: (value: V) => boolean) => {
      for (const [value, b] of buttons) {
        b.setAttribute('aria-pressed', String(value === chosen()));
        b.hidden = !any(value);
      }
    };
  }
  const showKinds = chips(
    dialog.querySelector('#kinds')!,
    kinds.map(([kind, label]) => [kind, label] as const),
    () => choice.kind,
    (kind) => Object.assign(choice, { kind, nation: '', rank: 0 }),
  );
  const showNations = chips(
    dialog.querySelector('#nations')!,
    [
      ['', '全部国家'],
      ...Object.entries(countries).map(([code, { name, flag }]) => [code, name, flag] as const),
    ],
    () => choice.nation,
    (nation) => (choice.nation = nation),
  );
  const showRanks = chips(
    dialog.querySelector('#ranks')!,
    [[0, '全部等级'], ...ranks.slice(1).map((name, i) => [i + 1, name] as const), [OTHER, '其他']],
    () => choice.rank,
    (rank) => (choice.rank = rank),
  );
  // A row is built once and used again by every later search.
  const rows = new Map<string, HTMLButtonElement>();
  function row({ key, v }: Item) {
    let b = rows.get(key);
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.value = key;
      b.title = v.name;
      b.setAttribute('aria-pressed', String(key === id));
      const name = document.createElement('b'),
        hint = document.createElement('small');
      name.className = 'wt-vehicle-name';
      name.textContent = v.name;
      hint.append(
        picture(countries[v.nation].flag, 18, 12, false),
        // Several nations have a vehicle of the same name.
        countries[v.nation].name + (v.rank ? ' · ' + ranks[v.rank] + ' 级' : ''),
      );
      b.append(thumbnail(key), name, hint);
      rows.set(key, b);
    }
    return b;
  }
  let list: Item[] = [],
    built = 0;
  function more() {
    results.append(...list.slice(built, built + BATCH).map(row));
    built += BATCH;
  }
  results.addEventListener(
    'scroll',
    () => {
      if (
        built < list.length &&
        results.scrollTop + results.clientHeight * 2.5 > results.scrollHeight
      )
        more();
    },
    { passive: true },
  );
  function filter() {
    const { kind, nation, rank } = choice,
      ofKind = items.filter(({ v }) => v.kind === kind);
    const terms = input.value.split(/\s+/).map(normalize).filter(Boolean),
      matches = ({ text }: Item) => terms.every((t) => text.includes(t));
    list = ofKind.filter(
      (item) =>
        (!nation || nation === item.v.nation) && (!rank || rank === item.rank) && matches(item),
    );
    const unit = kinds.find(([k]) => k === kind)![2];
    info.textContent = list.length ? list.length + ' ' + unit : '没有匹配的载具';
    // A name is meant wherever the vehicle belongs.
    if (!list.length && terms.length) {
      list = items.filter(matches);
      if (list.length) info.textContent = '其他分类中找到 ' + list.length + ' 个';
    }
    showKinds(() => true);
    showNations((code) => !code || code === nation || ofKind.some(({ v }) => v.nation === code));
    showRanks(
      (r) =>
        !r ||
        r === rank ||
        ofKind.some((item) => item.rank === r && (!nation || nation === item.v.nation)),
    );
    built = 0;
    results.replaceChildren();
    more();
    results.scrollTop = 0;
  }
  input.oninput = filter;
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing && list.length === 1)
      results.querySelector('button')?.click();
  };
  results.addEventListener('click', (e) => {
    const row = (e.target as HTMLElement).closest('button');
    if (!row) return;
    dialog.close();
    if (row.value === id) return;
    try {
      // Found by its name somewhere else: the next look starts there.
      const { kind } = fleet[row.value];
      sessionStorage.setItem(
        STORE,
        JSON.stringify(kind === choice.kind ? choice : { kind, nation: '', rank: 0 }),
      );
    } catch {
      /* no storage: the filters start anew */
    }
    change(row.value);
  });
  button.querySelector('span')!.textContent = fleet[id].name;
  button.title = fleet[id].name;
  const thumb = button.querySelector('img')!;
  thumb.onload = () => (thumb.hidden = false);
  insist(thumb, slot(id));
  thumb.src = slot(id);
  /** The first pictures are fetched as soon as someone goes for the list. */
  let early = false;
  const prepare = () => {
    if (early) return;
    early = true;
    filter();
    for (const img of [...results.querySelectorAll<HTMLImageElement>('.paint-wait')].slice(0, 30))
      img.loading = 'eager';
  };
  for (const event of ['pointerenter', 'pointerdown', 'focus'] as const)
    button.addEventListener(event, prepare);
  button.onclick = () => {
    filter();
    dialog.showModal();
    // On a touch screen the field would open the keyboard over the list.
    if (matchMedia('(hover: hover)').matches) input.select();
    else input.blur();
  };
}
