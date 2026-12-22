import { afterEach, describe, expect, it } from 'vitest';
import { NEED_IDS } from '../lib/reach/model';
import { resetStores } from '../test/stores';
import { useCompareStore } from './compareStore';
import { useReachStore } from './reachStore';

afterEach(resetStores);

const compare = () => useCompareStore.getState();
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
