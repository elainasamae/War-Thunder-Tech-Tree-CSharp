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

// Small projects still fit in Web Storage when IndexedDB is blocked. Keep the
// entire undo stack and fonts, but omit the regenerable surface cache.
function backupKey(vehicle: string) {
  return NAME + ':backup:' + vehicle;
}
function backupOf(vehicle: string) {
  let raw: string | null;
  try {
    raw = localStorage.getItem(backupKey(vehicle));
  } catch {
    return;
  }
  if (!raw) return;
  try {
    const { time, head, strokes, pictures, fonts } = JSON.parse(raw);
    if (!Number.isSafeInteger(time) || typeof head !== 'string') return;
    // Timestamp comparisons should not decode several megabytes of images.
    const bytes = (s: string) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));
    return {
      time: time as number,
      read: (): Packed => ({
        head,
        strokes: strokes.map(bytes),
        pictures: pictures.map(bytes),
        fonts: fonts.map(bytes),
      }),
    };
  } catch {
    // A damaged fallback must not prevent reading the primary store.
    return;
  }
}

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
    ready?.close();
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
  async function put(packed: Packed) {
    const work = await begun([DRAFTS, PIECES], 'readwrite'),
      { draft, pieces } = draftOf(packed),
      drafts = work.objectStore(DRAFTS),
      store = work.objectStore(PIECES),
      done = finished(work);
    const there = store.getAllKeys(range(vehicle));
    there.onsuccess = () => {
      try {
        const old = new Set(there.result as string[]);
        for (const [key, piece] of pieces) if (!old.delete(key)) store.put(piece, key);
        for (const key of old) store.delete(key);
        drafts.put(draft, vehicle);
      } catch {
        work.abort();
      }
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
        if (i < VEHICLES - 1 && sum <= BYTES) return;
        drafts.delete(id);
        store.delete(range(id));
      });
    };
    await done;
    stored(pieces);
    latest = draft.time;
    try {
      if (backedUp && (backupOf(vehicle)?.time ?? 0) <= latest)
        localStorage.removeItem(backupKey(vehicle));
    } catch {
      // The newer IndexedDB copy takes precedence.
    }
    backedUp = false;
  }
  let backedUp = false;
  const packedSize = (packed: Packed) => [packed.strokes, packed.pictures, packed.fonts]
    .flat()
    .reduce((sum, { length }) => sum + length, packed.head.length);
  function backup({ head, strokes, pictures, fonts }: Packed, size: number) {
    if (size > 3_500_000) return false;
    try {
      const key = backupKey(vehicle),
        time = Date.now();
      if ((backupOf(vehicle)?.time ?? 0) > (latest ?? 0)) return false;
      const encode = (bytes: Uint8Array) => {
        let binary = '';
        for (let i = 0; i < bytes.length; i += 8192)
          binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
        return btoa(binary);
      };
      const raw = JSON.stringify({
        time,
        head,
        strokes: strokes.map(encode),
        pictures: pictures.map(encode),
        fonts: fonts.map(encode),
      });
      localStorage.setItem(key, raw);
      if (localStorage.getItem(key) !== raw) return false;
      latest = time;
      backedUp = true;
      return true;
    } catch {
      return false;
    }
  }
  return {
    backedUp: () => backedUp,
    /** The draft of this vehicle, if there is one that can be read. */
    async load(): Promise<Packed | undefined> {
      const copy = backupOf(vehicle);
      let work: IDBTransaction, draft: Draft | undefined;
      try {
        work = await begun([DRAFTS, PIECES], 'readonly');
        draft = await answer(work.objectStore(DRAFTS).get(vehicle));
      } catch (error) {
        if (!copy) throw error;
      }
      if (copy && (!draft || copy.time > draft.time)) {
        try {
          const packed = copy.read();
          backedUp = true;
          latest = copy.time;
          return packed;
        } catch (error) {
          if (!draft) throw error;
        }
      }
      latest = draft?.time;
      if (!draft) {
        seen = true;
        return;
      }
      const store = work!.objectStore(PIECES),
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
      seen = true;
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
      const size = packedSize(packed);
      if (size > BYTES) return false;
      try {
        if (!seen) {
          const drafts = (await begun([DRAFTS], 'readonly')).objectStore(DRAFTS);
          const previous: Draft | undefined = await answer(drafts.get(vehicle));
          if (previous && (!backedUp || previous.time > latest!)) return false;
          seen = true;
        }
        await put(packed);
        return true;
      } catch {
        // A failed read is not permission to replace an unseen draft. On a
        // failed write retry without covers, never evict every other vehicle.
        if (seen) {
          try {
            await put({ ...packed, covers: undefined });
            return true;
          } catch {
            // Try the independent store below.
          }
        }
        return backup(packed, size);
      }
    },
    /** The same while the page is closing: everything is handed over at once and nobody waits for an answer. */
    flush(packed: Packed): boolean {
      // Reload can beat the idle save. A fallback draft needs a synchronous
      // update even when IndexedDB opened but its writes failed.
      if (backedUp || !ready || !seen) return backup(packed, packedSize(packed));
      try {
        const { draft, pieces } = draftOf(packed),
          work = ready.transaction([DRAFTS, PIECES], 'readwrite');
        for (const [key, piece] of pieces)
          if (!known.has(piece)) work.objectStore(PIECES).put(piece, key);
        work.objectStore(DRAFTS).put(draft, vehicle);
        work.commit?.();
        work.oncomplete = () => {
          stored(pieces);
          latest = draft.time;
        };
        return true;
      } catch {
        return backup(packed, packedSize(packed));
      }
    },
    /** Whether another tab went on with the painting since. */
    async elsewhere() {
      if ((backupOf(vehicle)?.time ?? 0) > (latest ?? 0)) return true;
      const drafts = (await begun([DRAFTS], 'readonly')).objectStore(DRAFTS),
        draft: Draft | undefined = await answer(drafts.get(vehicle));
      return !!draft && draft.time > (latest ?? 0);
    },
    async remove() {
      if (!seen) throw Error('Unread draft');
      const work = await begun([DRAFTS, PIECES], 'readwrite');
      work.objectStore(DRAFTS).delete(vehicle);
      work.objectStore(PIECES).delete(range(vehicle));
      await finished(work);
      if (backedUp) localStorage.removeItem(backupKey(vehicle));
      backedUp = false;
      latest = undefined;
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
