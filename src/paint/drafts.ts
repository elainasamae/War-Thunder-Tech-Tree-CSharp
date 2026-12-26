import type { Packed } from './project';

/**
 * Drafts in this browser only (IndexedDB), one for each vehicle. A stroke or a picture is stored once, under a key of its
 * own; after that only the short list of what belongs to the painting is written again.
 */
const NAME = 'wtwiki-paint',
  DRAFTS = 'drafts',
  PIECES = 'pieces',
  /** A file for another vehicle, on its way to that one's page. */
  PARCEL = 'parcel';
/** So many vehicles keep a draft, in so many bytes; the oldest ones go first. */
const VEHICLES = 8,
  BYTES = 160e6;
/** A parcel that nobody picked up in this time, in milliseconds, is out of date. */
const LATE = 10 * 60e3;

type Draft = {
  time: number;
  size: number;
  head: string;
  /** The keys of the strokes, the pictures, the fonts and the strokes' covers; an empty one where there is nothing. */
  keys: [string[], string[], string[], string[]];
  /** What the covers hold for. */
  stamp?: string;
};

/** The browser may refuse to store anything, or never answer; painting goes on without drafts then. */
function open() {
  const opened = new Promise<IDBDatabase>((done, fail) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => {
      for (const store of [DRAFTS, PIECES, PARCEL]) request.result.createObjectStore(store);
    };
    request.onsuccess = () => {
      // Another tab may want to delete or to change it.
      request.result.onversionchange = () => request.result.close();
      done(request.result);
    };
    request.onerror = () => fail(request.error);
  });
  return Promise.race([opened, patience()]);
}
/**
 * Gives up after ten seconds in which the page could have heard an answer. One that stands still for that long, as while a
 * model is made ready without a graphics card, only counts as a moment: the answer is there as soon as it listens again.
 */
function patience() {
  return new Promise<never>((_, fail) => {
    let left = 20;
    const wait = () => setTimeout(() => (--left > 0 ? wait() : fail(Error('No answer'))), 500);
    wait();
  });
}
const finished = (work: IDBTransaction) =>
  new Promise<void>((done, fail) => {
    work.oncomplete = () => done();
    work.onabort = work.onerror = () => fail(work.error);
  });
const answer = <V>(request: IDBRequest<V>) =>
  new Promise<V>((done, fail) => {
    request.onsuccess = () => done(request.result);
    request.onerror = () => fail(request.error);
  });

export function draftStore(vehicle: string) {
  let ready: IDBDatabase | undefined,
    database = connect(),
    /** Whether it is known what the draft of this vehicle was: one that could not be read must not be lost. */
    seen = false;
  function connect() {
    ready = undefined;
    const next = open();
    next
      .then((db) => {
        ready = db;
        // The browser may close it by itself when the disk is full or its store breaks down.
        db.onclose = () => (database = connect());
      })
      // Nobody may have asked yet.
      .catch(() => {});
    return next;
  }
  const session = Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    range = (id: string) => IDBKeyRange.bound(id + '/', id + '/\uffff');
  let serial = 0,
    /** When the draft was written that this page knows. */
    latest: number | undefined;
  /** The key of everything that is stored already. */
  const known = new WeakMap<Uint8Array, string>();
  function draftOf({ head, strokes, pictures, fonts, covers = [], stamp }: Packed) {
    /** By their keys; what is not stored yet gets a new one. */
    const pieces = new Map<string, Uint8Array>();
    let size = head.length;
    const keys = [strokes, pictures, fonts, covers].map((all) =>
      all.map((piece) => {
        if (!piece) return '';
        const key = known.get(piece) ?? `${vehicle}/${session}/${++serial}`;
        size += piece.length;
        pieces.set(key, piece);
        return key;
      }),
    ) as Draft['keys'];
    return { draft: { time: Date.now(), size, head, keys, stamp }, pieces };
  }
  const stored = (pieces: Map<string, Uint8Array>) =>
    pieces.forEach((piece, key) => known.set(piece, key));
  /** Begins some work, on a new connection if the old one is gone. */
  async function begun(stores: string[], mode: IDBTransactionMode) {
    try {
      return (await database).transaction(stores, mode);
    } catch {
      return (await (database = connect())).transaction(stores, mode);
    }
  }
  /** Puts a draft away. Another tab may have tidied up after itself, so what is missing is written again. */
  async function put(packed: Packed, alone = false) {
    const work = await begun([DRAFTS, PIECES], 'readwrite'),
      { draft, pieces } = draftOf(packed),
      drafts = work.objectStore(DRAFTS),
      store = work.objectStore(PIECES),
      done = finished(work);
    const there = store.getAllKeys(range(vehicle));
    there.onsuccess = () => {
      const old = new Set(there.result as string[]);
      for (const [key, piece] of pieces) if (!old.delete(key)) store.put(piece, key);
      for (const key of old) store.delete(key);
      drafts.put(draft, vehicle);
    };
    const ids = drafts.getAllKeys(),
      all = drafts.getAll();
    all.onsuccess = () => {
      const others = (all.result as Draft[])
        .map(({ time, size }, i) => ({ id: ids.result[i] as string, time, size }))
        .filter(({ id }) => id !== vehicle)
        .sort((a, b) => b.time - a.time);
      let sum = draft.size;
      others.forEach(({ id, size }, i) => {
        sum += size;
        if (!alone && i < VEHICLES - 1 && sum <= BYTES) return;
        drafts.delete(id);
        store.delete(range(id));
      });
    };
    await done;
    stored(pieces);
    latest = draft.time;
  }
  return {
    /** The draft of this vehicle, if there is one that can be read. */
    async load(): Promise<Packed | undefined> {
      const work = await begun([DRAFTS, PIECES], 'readonly'),
        draft: Draft | undefined = await answer(work.objectStore(DRAFTS).get(vehicle));
      seen = true;
      latest = draft?.time;
      if (!draft) return;
      const store = work.objectStore(PIECES),
        [keys, pieces] = await Promise.all([
          answer(store.getAllKeys(range(vehicle))),
          answer(store.getAll(range(vehicle))),
        ]),
        found = new Map(keys.map((key, i) => [key as string, pieces[i] as Uint8Array]));
      const [strokes, pictures, fonts, covers] = draft.keys.map((keys) =>
        keys.map((key) => {
          const piece = found.get(key);
          if (piece) known.set(piece, key);
          return piece;
        }),
      );
      // The browser may have lost one: the rest is still worth having.
      const whole = (all: (Uint8Array | undefined)[]) => all.map((one) => one ?? new Uint8Array());
      return {
        head: draft.head,
        strokes: whole(strokes),
        pictures: whole(pictures),
        fonts: whole(fonts),
        covers,
        stamp: draft.stamp,
      };
    },
    /** Whether the draft is stored now. */
    async save(packed: Packed): Promise<boolean> {
      const size = [packed.strokes, packed.pictures, packed.fonts]
        .flat()
        .reduce((sum, { length }) => sum + length, packed.head.length);
      if (size > BYTES) return false;
      try {
        if (!seen) {
          const drafts = (await begun([DRAFTS], 'readonly')).objectStore(DRAFTS);
          if (await answer(drafts.count(vehicle))) return false;
          seen = true;
        }
        await put(packed);
        return true;
      } catch (error) {
        if ((error as DOMException | null)?.name !== 'QuotaExceededError') {
          database = connect();
          return put(packed).then(
            () => true,
            () => false,
          );
        }
        // Full: this painting is worth more than the older ones, and its covers can be done without.
        return put({ ...packed, covers: undefined }, true).then(
          () => true,
          () => false,
        );
      }
    },
    /** The same while the page is closing: everything is handed over at once and nobody waits for an answer. */
    flush(packed: Packed): boolean {
      if (!ready) return false;
      try {
        const { draft, pieces } = draftOf(packed),
          work = ready.transaction([DRAFTS, PIECES], 'readwrite');
        for (const [key, piece] of pieces)
          if (!known.has(piece)) work.objectStore(PIECES).put(piece, key);
        work.objectStore(DRAFTS).put(draft, vehicle);
        work.commit?.();
        stored(pieces);
        latest = draft.time;
        return true;
      } catch {
        return false;
      }
    },
    /** Whether another tab went on with the painting since. */
    async elsewhere() {
      const drafts = (await begun([DRAFTS], 'readonly')).objectStore(DRAFTS),
        draft: Draft | undefined = await answer(drafts.get(vehicle));
      return !!draft && draft.time !== latest;
    },
    async remove() {
      const work = await begun([DRAFTS, PIECES], 'readwrite');
      work.objectStore(DRAFTS).delete(vehicle);
      work.objectStore(PIECES).delete(range(vehicle));
      await finished(work);
    },
    /** Hands a file over to the page of the vehicle that it belongs to. */
    async send(id: string, file: Blob, name: string) {
      const bytes = await file.arrayBuffer(),
        work = await begun([PARCEL], 'readwrite');
      work.objectStore(PARCEL).put({ id, name, time: Date.now(), bytes }, 0);
      await finished(work);
    },
    /** The file that was sent to this page; it is given out once, whatever becomes of it. */
    async receive(): Promise<{ file: Blob; name: string } | undefined> {
      const work = await begun([PARCEL], 'readwrite'),
        store = work.objectStore(PARCEL),
        parcel = await answer(store.get(0));
      if (!parcel) return;
      store.delete(0);
      await finished(work);
      if (parcel.id === vehicle && Date.now() - parcel.time < LATE)
        return { file: new Blob([parcel.bytes]), name: parcel.name };
    },
  };
}
export type DraftStore = ReturnType<typeof draftStore>;
