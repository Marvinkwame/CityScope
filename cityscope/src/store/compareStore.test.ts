import { afterEach, describe, expect, it } from 'vitest';
import { NEED_IDS } from '../lib/reach/model';
import { resetStores } from '../test/stores';
import { useCompareStore } from './compareStore';
import { useReachStore } from './reachStore';

afterEach(resetStores);

const compare = () => useCompareStore.getState();
const SUNDAY_14 = 316;
const PAIR = { a: 'paris', b: 'london', minutes: 10, needs: [...NEED_IDS] } as const;
const open = () => compare().openWith({ ...PAIR, needs: [...PAIR.needs] });

describe('compareStore', () => {
  it('starts closed', () => {
    expect(compare().open).toBe(false);
  });

  it('opens on the pair, time and needs it is given', () => {
    open();
    expect(compare()).toMatchObject({ open: true, ...PAIR });
  });

  it('opens on Everyday needs, or on open supermarkets at the time it is given', () => {
    open();
    expect(compare()).toMatchObject({ question: 'needs', slot: SUNDAY_14 });

    compare().openWith({ ...PAIR, needs: [...PAIR.needs], slot: 100 });
    expect(compare()).toMatchObject({ question: 'clock', slot: 100 });

    // The time is still there for whoever asks about open supermarkets again.
    open();
    expect(compare()).toMatchObject({ question: 'needs', slot: 100 });
  });

  it('keeps the pair when it closes', () => {
    open();
    compare().close();
    expect(compare()).toMatchObject({ open: false, a: 'paris', b: 'london' });
  });

  it('changes either side, but never to the city already on the other', () => {
    open();
    compare().setCity(1, 'tokyo');
    expect(compare()).toMatchObject({ a: 'paris', b: 'tokyo' });
    compare().setCity(0, 'tokyo');
    expect(compare()).toMatchObject({ a: 'paris', b: 'tokyo' });
  });

  it('replaces a city without enough hours, and brings it back', () => {
    open();
    compare().ask('clock');
    expect(compare()).toMatchObject({ question: 'clock', a: 'paris', b: 'munich', replaced: { b: 'london' } });

    compare().ask('needs');
    expect(compare()).toMatchObject({ question: 'needs', a: 'paris', b: 'london' });
    expect(compare().replaced).toEqual({});
  });

  it('keeps a side the visitor has changed since', () => {
    open();
    compare().ask('clock');
    compare().setCity(1, 'berlin');
    expect(compare().replaced).toEqual({});

    compare().ask('needs');
    expect(compare()).toMatchObject({ a: 'paris', b: 'berlin' });
  });

  it('never puts a city back beside itself', () => {
    open();
    compare().ask('clock');
    compare().setCity(0, 'london');
    // It isn't missing any more, so nothing says it was replaced.
    expect(compare().replaced).toEqual({});
    compare().ask('needs');
    expect(compare()).toMatchObject({ a: 'london', b: 'munich' });
  });

  it('brings back only the side the visitor left alone', () => {
    compare().openWith({ ...PAIR, a: 'sydney', b: 'tokyo', needs: [...PAIR.needs] });
    compare().ask('clock');
    expect(compare()).toMatchObject({ a: 'paris', b: 'munich', replaced: { a: 'sydney', b: 'tokyo' } });

    compare().setCity(0, 'berlin');
    expect(compare().replaced).toEqual({ b: 'tokyo' });
    compare().ask('needs');
    expect(compare()).toMatchObject({ a: 'berlin', b: 'tokyo' });
  });

  it('asking the same question again changes nothing', () => {
    open();
    compare().ask('clock');
    compare().setCity(1, 'london');
    compare().ask('clock');
    expect(compare()).toMatchObject({ question: 'clock', a: 'paris', b: 'london' });
  });

  it('opens exactly the pair it is given, whatever was replaced before', () => {
    open();
    compare().ask('clock');
    compare().openWith({ ...PAIR, needs: [...PAIR.needs], slot: 100 });
    expect(compare()).toMatchObject({ question: 'clock', a: 'paris', b: 'london' });
    expect(compare().replaced).toEqual({});
  });

  it('keeps at least one need chosen', () => {
    compare().openWith({ ...PAIR, needs: ['sm', 'pk'] });
    compare().toggleNeed('sm');
    compare().toggleNeed('pk');
    expect(compare().needs).toEqual(['pk']);
  });

  it("leaves the map's own time and needs alone", () => {
    open();
    compare().setMinutes(5);
    compare().toggleNeed('sm');
    expect(useReachStore.getState()).toMatchObject({ enabled: false, minutes: 15, needs: [...NEED_IDS] });
  });
});
