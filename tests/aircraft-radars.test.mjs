import test from 'node:test';
import assert from 'node:assert/strict';
import { isOpticalTracker, parseRadar, parseLocalization, parseEsm } from '../tools/aircraft-radars.mjs';
test('infrared and television trackers are no radars, a radar with an infrared channel is one', () => {
  const sensor = (...kinds) => ({ type: 'radar', transivers: Object.fromEntries(kinds.map((kind, i) => ['t' + i, { range: 10000, targetSignatureType: kind }])) });
  assert.equal(isOpticalTracker(sensor('infraRed')), true);
  assert.equal(isOpticalTracker(sensor('optic')), true);
  assert.equal(isOpticalTracker(sensor(undefined, 'infraRed')), false);
  // Radar-intercept receivers (ESM) have a card of their own.
  assert.equal(isOpticalTracker(sensor('radarIntercept')), false);
  assert.equal(isOpticalTracker({}), false);
});
test('raid assessment mode counts its own targets (AN/APG-63 PSP)', () => {
  const radar = parseRadar({ type: 'radar', name: 'AN/APG-63 PSP', transivers: { pd: { range: 150000 } }, signals: { search: {} }, scanPatterns: { ram: {} },
    fsms: { ram: { transitions: { init: { actions: { setModeName: { name: 'PD RAM' }, setTransiver: { transiver: 'pd' }, setSignal: { signal: 'search' } } },
      addTarget: { actions: { updateTargetOfInterest: { limit: 4 } } } } } } });
  assert.equal(radar.trackingTargetsMax, 4);
});
test('passive radar intercept uses receiver distances and only selected search patterns', () => {
  const common = { targetSignatureType: 'radarIntercept', active: false, receiver: {range: 100000, rangeMax: 250000} };
  const sensor = {type: 'radar', transivers: { common }, scopeRangeSets: { search: { range1: 200000 } },
    scanPatternSets: { search: {scanPattern1:'searchWide'} },
    scanPatterns: {searchWide: {azimuthLimits:[-30,30],elevationLimits:[-30,30],period:0.5}, track:{}},
    fsms: {actions: {updateTargetOfInterest: {limit:100}}}};
  const data = parseEsm(sensor);
  assert.deepEqual([data.range, data.maximum, data.scales, data.targetLimit], [100000,250000,[200000],100]);
  assert.deepEqual(data.scans.map(x=>x.key), ['searchWide']);
  common.active = true;
  assert.equal(parseEsm(sensor), null);
});
const fixture = () => ({
  type: 'radar',
  name: 'Test radar',
  weaponTargetsMax: 6,
  transivers: {
    pulse: { range: 100000, rangeMax: 200000, rcs: 3 },
    ir: { visibilityType: 'infraRed', range: 999999, rcs: 50 },
  },
  signals: {
    search: { aircraftAsTarget: true, friendFoeId: true, dopplerSpeed: { presents: true } },
    infrared: { aircraftAsTarget: true },
  },
  scopeRangeSets: { normal: { range1: 50000, range2: 200000 } },
  scanPatterns: {
    search: {
      type: 'pyramide',
      width: 30,
      barHeight: 2,
      barsCount: 4,
      rowMajor: true,
      azimuthLimits: [-60, 60],
      elevationLimits: [-40, 40],
      tws: true,
    },
    ir: { type: 'pyramide', width: 90 },
  },
  scanPatternSets: { normal: { scanPattern1: 'search' } },
  fsms: {
    main: {
      actionsTemplates: {
        common: {
          setScanPatternSet: { scanPatternSet: 'normal' },
          setScopeRangeSet: { scopeRangeSet: 'normal' },
          setFsmActive: { fsm: 'tws', active: true },
        },
        search: {
          common: {},
          setTransiver: { transiver: 'pulse' },
          setSignal: { signal: 'search' },
          setModeName: { name: 'TWS search' },
        },
        infrared: {
          setTransiver: { transiver: 'ir' },
          setSignal: { signal: 'infrared' },
          setScanPattern: { scanPattern: 'ir' },
        },
      },
    },
    tws: { transitions: { update: { actions: { matchTargetsOfInterest: { limit: 24 } } } } },
  },
});
test('preserves model, source, target types and distinct tracking/weapon limits', () => {
  const r = parseRadar(fixture(), { source: 'https://example.test/radar' });
  assert.equal(r.model, 'Test radar');
  assert.equal(r.trackingTargetsMax, 24);
  assert.equal(r.weaponTargetsMax, 6);
  assert.deepEqual(r.targetTypes, ['aircraft']);
  assert.deepEqual(r.capabilities, { iff: true, pd: true, tws: true });
  assert.match(r.modes[0].sourcePointer, /^\/fsms\/main/);
  assert.equal(r.modes[0].source, 'https://example.test/radar');
});
test('range scales, reference range and RCS are separate; rangeMax is not detection', () => {
  const m = parseRadar(fixture()).modes[0];
  assert.deepEqual(m.rangeScalesM, [50000, 200000]);
  assert.deepEqual(m.referenceDetection, { rangeM: 100000, rcsM2: 3 });
});
test('mechanical limits never become scan width', () => {
  const p = parseRadar(fixture()).modes[0].scanPatterns[0];
  assert.equal(p.azimuthWidthDeg, null);
  assert.equal(p.elevationHeightDeg, null);
  assert.equal(p.configuredWidthDeg, 30);
  assert.deepEqual(p.azimuthLimitsDeg, [-60, 60]);
  assert.equal(p.bars, 4);
});
test('combined optical sensor retains only radio modes', () => {
  const r = parseRadar(fixture());
  assert.equal(r.modes.length, 1);
  assert.equal(r.modes[0].transceiver, 'pulse');
});
test('RWR and IRST-only sensors excluded', () => {
  assert.equal(parseRadar({ type: 'rwr' }), null);
  assert.equal(
    parseRadar({
      type: 'radar',
      transivers: { irst: { visibilityType: 'infraRed', range: 999999 } },
    }),
    null,
  );
});
test('fixed gun-ranging radar retained despite no scan width or target flags', () => {
  const r = parseRadar({
    type: 'radar',
    name: 'AN/APG-30',
    transivers: { ranging: { range: 2500, rcs: 5 } },
    signals: { ranging: { track: true } },
    scanPatterns: { ranging: { type: 'no', azimuthLimits: [-9, 9], elevationLimits: [-9, 9] } },
    fsms: {
      main: {
        actionsTemplates: {
          init: {
            setTransiver: { transiver: 'ranging' },
            setSignal: { signal: 'ranging' },
            setScanPattern: { scanPattern: 'ranging' },
          },
        },
      },
    },
  });
  assert.equal(r.modes[0].kind, 'ranging');
  assert.equal(r.trackingTargetsMax, null);
  assert.deepEqual(r.targetTypes, []);
  assert.equal(r.capabilities.iff, null);
  assert.equal(r.modes[0].scanPatterns[0].azimuthWidthDeg, null);
});
test('explicit negative IFF remains false, missing data stays unknown', () => {
  const d = fixture();
  d.signals.search.friendFoeId = false;
  delete d.signals.search.dopplerSpeed;
  const r = parseRadar(d);
  assert.equal(r.capabilities.iff, false);
  assert.equal(r.capabilities.pd, null);
});
test('recursive action templates cannot loop', () => {
  const d = fixture();
  d.fsms.main.actionsTemplates.common.common = {};
  assert.equal(parseRadar(d).modes.length, 1);
});
test('ground target flags are not transformed into aircraft or simultaneous count', () => {
  const d = fixture();
  d.signals.search = { groundVehiclesAsTarget: true, shipsAsTarget: true };
  const r = parseRadar(d);
  assert.deepEqual(r.targetTypes, ['groundVehicles', 'ships']);
  assert.equal(r.weaponTargetsMax, 6);
});
test('passive radar interception is excluded even when type is radar', () => {
  assert.equal(
    parseRadar({
      type: 'radar',
      transivers: { common: { visibilityType: 'radarIntercept', range: 50000 } },
    }),
    null,
  );
});
test('track mode inherits the explicit parent activation scan pattern', () => {
  const r = parseRadar({
    type: 'radar',
    name: 'Test',
    transivers: { pulse: { range: 50000, rcs: 3 } },
    signals: { track: { track: true } },
    scanPatterns: { track: { type: 'no', azimuthLimits: [-60, 60] } },
    fsms: {
      main: {
        actionsTemplates: {
          setTrack: {
            setScanPattern: { scanPattern: 'track' },
            setFsmActive: { fsm: 'track', active: true },
          },
        },
      },
      track: {
        actionsTemplates: {
          init: { setTransiver: { transiver: 'pulse' }, setSignal: { signal: 'track' } },
        },
      },
    },
  });
  assert.equal(r.modes[0].scanPatterns[0].id, 'track');
});
test('Soviet updateTargetOfInterest TWS limit is distinct from weapon count', () => {
  const d = fixture();
  d.fsms.tws.transitions.update.actions = { updateTargetOfInterest: { limit: 10 } };
  const r = parseRadar(d);
  assert.equal(r.trackingTargetsMax, 10);
  assert.equal(r.weaponTargetsMax, 6);
});
test('object and array transitions have valid source pointers', () => {
  const d = fixture();
  d.fsms.main.transitions = {
    single: { actions: d.fsms.main.actionsTemplates.search },
    array: [
      {
        actions: { ...d.fsms.main.actionsTemplates.search, setModeName: { name: 'Other search' } },
      },
    ],
  };
  const r = parseRadar(d);
  const m = r.modes.find((m) => m.name === 'Other search');
  assert.equal(m.sourcePointer, '/fsms/main/transitions/array/0/actions');
});

test('game localization parses quoted semicolons, multiline values and zero-width Chinese', () => {
  const m = parseLocalization(
    '"<ID|readonly|noverify>";"<English>";"<Chinese>"\n"sensors/test";"Radar; \"\"A\"\"";"ì\u200b-25"\n"other";"line\nnext";"����"',
  );
  assert.equal(m.get('sensors/test').en, 'Radar; "A"');
  assert.equal(m.get('sensors/test').zh, 'ì-25');
  assert.equal(m.get('other').en, 'line\nnext');
});
