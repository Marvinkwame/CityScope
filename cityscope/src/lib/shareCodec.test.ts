import { describe, it, expect } from 'vitest';
import {
  encodeState,
  decodeState,
  effectiveClock,
  effectiveReach,
  type ShareClock,
  type ShareReach,
  type ShareState,
} from './shareCodec';

const base: ShareState = {
  v: 1,
  city: 'berlin',
  view: { lng: 13.4, lat: 52.5, zoom: 12.3, bearing: 0, pitch: 0 },
  layers: { roads: true, buildings: false, districts: true, heatmap: false },
  is3D: false,
};

const polygon = {
  type: 'Polygon' as const,
  coordinates: [[[13.3, 52.5], [13.4, 52.5], [13.4, 52.6], [13.3, 52.5]]],
};

/** Encode an arbitrary object the way the codec does, bypassing type checks. */
function raw(obj: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

describe('shareCodec', () => {
  it('round-trips a view-only state', () => {
    expect(decodeState(encodeState(base))).toEqual(base);
  });
  it('round-trips a state with an isochrone tool', () => {
    const s: ShareState = { ...base, tool: { kind: 'isochrone', profile: 'walking', contourMinutes: [5, 10, 15], origin: { lng: 13.4, lat: 52.5 } } };
    expect(decodeState(encodeState(s))).toEqual(s);
  });
  it('round-trips a state with a route tool', () => {
    const s: ShareState = { ...base, tool: { kind: 'route', profile: 'cycling', origin: { lng: 13.4, lat: 52.5 }, destination: { lng: 13.5, lat: 52.6 } } };
    expect(decodeState(encodeState(s))).toEqual(s);
  });
  it('round-trips a state with a drawn polygon', () => {
    const s: ShareState = { ...base, tool: { kind: 'draw', polygon } };
    expect(decodeState(encodeState(s))).toEqual(s);
  });
  it('returns null for garbage', () => {
    expect(decodeState('!!!not-valid!!!')).toBeNull();
  });
  it('returns null for a wrong version', () => {
    expect(decodeState(btoa('{"v":2}'))).toBeNull();
  });
  it('produces URL-safe output (no + / =)', () => {
    expect(encodeState(base)).not.toMatch(/[+/=]/);
  });
});

// An incomplete tool used to survive validation, leaving `undefined` in the
// stores. Every `enabled` guard downstream tests `!== null`, which `undefined`
// passes — so the query fired and threw. A malformed tool is dropped; the
// shared view itself is still honoured.
describe('decodeState tool validation', () => {
  const withTool = (tool: unknown) => raw({ ...base, tool });

  it('drops an isochrone tool with no origin', () => {
    expect(decodeState(withTool({ kind: 'isochrone', profile: 'walking', contourMinutes: [5] }))).toEqual(base);
  });
  it('drops an isochrone tool whose origin is not numeric', () => {
    expect(decodeState(withTool({ kind: 'isochrone', profile: 'walking', contourMinutes: [5], origin: { lng: 'x', lat: 52.5 } }))).toEqual(base);
  });
  it('drops an isochrone tool with an unknown profile', () => {
    expect(decodeState(withTool({ kind: 'isochrone', profile: 'teleport', contourMinutes: [5], origin: { lng: 13.4, lat: 52.5 } }))).toEqual(base);
  });
  it('drops an isochrone tool with empty contourMinutes', () => {
    expect(decodeState(withTool({ kind: 'isochrone', profile: 'walking', contourMinutes: [], origin: { lng: 13.4, lat: 52.5 } }))).toEqual(base);
  });
  it('drops an isochrone tool with non-numeric contourMinutes', () => {
    expect(decodeState(withTool({ kind: 'isochrone', profile: 'walking', contourMinutes: ['5'], origin: { lng: 13.4, lat: 52.5 } }))).toEqual(base);
  });
  it('drops a route tool with no destination', () => {
    expect(decodeState(withTool({ kind: 'route', profile: 'walking', origin: { lng: 13.4, lat: 52.5 } }))).toEqual(base);
  });
  it('drops a draw tool with no polygon', () => {
    expect(decodeState(withTool({ kind: 'draw' }))).toEqual(base);
  });
  it('drops a draw tool whose ring is too short', () => {
    expect(decodeState(withTool({ kind: 'draw', polygon: { type: 'Polygon', coordinates: [[[13.3, 52.5], [13.4, 52.5]]] } }))).toEqual(base);
  });
  it('drops a draw tool whose geometry is not a Polygon', () => {
    expect(decodeState(withTool({ kind: 'draw', polygon: { type: 'Point', coordinates: [13.4, 52.5] } }))).toEqual(base);
  });
  it('drops an unknown tool kind', () => {
    expect(decodeState(withTool({ kind: 'elevation', foo: 1 }))).toEqual(base);
  });
  it('keeps a valid tool alongside the view', () => {
    const decoded = decodeState(withTool({ kind: 'draw', polygon }));
    expect(decoded?.tool).toEqual({ kind: 'draw', polygon });
  });
});

describe('decodeState output narrowing', () => {
  it('ignores unknown top-level keys rather than passing them through', () => {
    const decoded = decodeState(raw({ ...base, evil: 'payload' }));
    expect(decoded).toEqual(base);
    expect(decoded && 'evil' in decoded).toBe(false);
  });
  it('ignores unknown keys inside layers', () => {
    const decoded = decodeState(raw({ ...base, layers: { ...base.layers, sneaky: true } }));
    expect(decoded?.layers).toEqual(base.layers);
  });
  it('ignores unknown keys inside view', () => {
    const decoded = decodeState(raw({ ...base, view: { ...base.view, extra: 9 } }));
    expect(decoded?.view).toEqual(base.view);
  });
});

describe('shareCodec reach entry', () => {
  const R: ShareReach = { t: 10, n: ['sm', 'pk'], c: '891f1d48947ffff' };
  const iso: ShareState['tool'] = { kind: 'isochrone', profile: 'walking', contourMinutes: [5], origin: { lng: 13.4, lat: 52.5 } };
  const decode = (obj: unknown) => decodeState(raw(obj));

  it('round-trips a reach entry with a block', () => {
    const s: ShareState = { ...base, reach: R };
    expect(decodeState(encodeState(s))).toEqual(s);
  });
  it('drops reach whose t is not 5, 10, 15 or 20', () => {
    for (const t of [12, '15']) {
      const d = decode({ ...base, reach: { t, n: ['sm'] } });
      expect(d).not.toBeNull();
      expect(Object.keys(d!)).not.toContain('reach');
    }
  });
  it('drops reach whose n is empty, not an array, or holds an unknown need', () => {
    for (const n of [[], 'sm', ['sm', 'bus']]) {
      const d = decode({ ...base, reach: { t: 15, n } });
      expect(d).not.toBeNull();
      expect(Object.keys(d!)).not.toContain('reach');
    }
  });
  it('de-duplicates n and puts it in display order', () => {
    expect(decode({ ...base, reach: { t: 15, n: ['st', 'sm', 'st'] } })?.reach).toEqual({ t: 15, n: ['sm', 'st'] });
  });
  it('drops only c when it is not a resolution-9 H3 id', () => {
    for (const c of ['891F1D48947FFFF', '891f1d48947fff', '881f1d48947ffff', 42])
      expect(decode({ ...base, reach: { t: 15, n: ['sm'], c } })?.reach).toEqual({ t: 15, n: ['sm'] });
  });
  it('decodes an old link exactly as before, with no reach key', () => {
    expect(Object.keys(decodeState(encodeState(base))!)).not.toContain('reach');
  });
  it('lets a tool or the heatmap win over reach', () => {
    expect(effectiveReach({ ...base, reach: R, tool: iso })).toBeUndefined();
    expect(effectiveReach({ ...base, reach: R, layers: { ...base.layers, heatmap: true } })).toBeUndefined();
    expect(effectiveReach({ ...base, reach: R })).toEqual(R);
  });
});

describe('shareCodec clock entry', () => {
  const C: ShareClock = { s: 316, t: 15, c: '891f1d48947ffff' };
  const decoded = (entry: unknown) => decodeState(raw({ ...base, clock: entry }));

  it('round-trips a time with a block', () => {
    expect(decoded(C)).toEqual({ ...base, clock: C });
  });

  it.each([
    ['a time past the week', { ...C, s: 336 }],
    ['a time before it', { ...C, s: -1 }],
    ['a time between half hours', { ...C, s: 1.5 }],
    ['a time that is text', { ...C, s: '5' }],
    ['no time', { t: 15 }],
    ['a walk nobody offers', { ...C, t: 7 }],
    ['no object at all', 316],
  ])('drops only the clock when it has %s', (_what, entry) => {
    expect(decoded(entry)).toEqual(base);
  });

  it('drops only c when it is not a block', () => {
    expect(decoded({ ...C, c: 'x' })).toEqual({ ...base, clock: { s: 316, t: 15 } });
  });

  it('lets a tool, the heatmap or Everyday reach win over it', () => {
    const s: ShareState = { ...base, clock: C };
    expect(effectiveClock(s)).toEqual(C);
    expect(effectiveClock({ ...s, tool: { kind: 'draw', polygon } })).toBeUndefined();
    expect(effectiveClock({ ...s, layers: { ...base.layers, heatmap: true } })).toBeUndefined();
    expect(effectiveClock({ ...s, reach: { t: 10, n: ['sm'] } })).toBeUndefined();
  });
});

describe('shareCodec comparison entry', () => {
  const compare = { a: 'paris', b: 'london', t: 10, n: ['sm', 'st'] };
  const decoded = (entry: unknown) => decodeState(raw({ ...base, compare: entry }));

  it('round-trips a comparison', () => {
    expect(decoded(compare)).toEqual({ ...base, compare });
  });

  it('round-trips the half hour of one about open supermarkets', () => {
    expect(decoded({ ...compare, s: 316 })).toEqual({ ...base, compare: { ...compare, s: 316 } });
  });

  it.each([336, -1, 1.5, 'x', null])('drops only a half hour the week does not have: %s', (s) => {
    expect(decoded({ ...compare, s })).toEqual({ ...base, compare });
  });

  it.each([
    ['the same city twice', { ...compare, b: 'paris' }],
    ['no second city', { ...compare, b: undefined }],
    ['a city that is not text', { ...compare, a: 7 }],
    ['a time nobody offers', { ...compare, t: 12 }],
    ['no needs', { ...compare, n: [] }],
    ['an unknown need', { ...compare, n: ['sm', 'zz'] }],
    ['no object at all', 'paris'],
  ])('drops only the comparison when it has %s', (_what, entry) => {
    expect(decoded(entry)).toEqual(base);
  });

  it('puts the needs in display order, once each, and drops keys it does not know', () => {
    expect(decoded({ ...compare, n: ['st', 'sm', 'st'], extra: 1 })).toEqual({ ...base, compare });
  });
});
