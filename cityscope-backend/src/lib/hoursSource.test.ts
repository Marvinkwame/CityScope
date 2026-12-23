import { describe, expect, it } from 'vitest';
import { buildHoursQuery, hoursByPosition, hoursDataJson, readHoursAnswer } from './hoursSource';

describe('buildHoursQuery', () => {
  it('asks for the supermarkets in a box, with their tags, as the map was on a date', () => {
    const query = buildHoursQuery('52.32,13.058,52.693,13.791', '2026-10-20T12:00:00Z');
    expect(query).toContain('[date:"2026-10-20T12:00:00Z"]');
    // The same filter as the places download, so the same shops come back.
    expect(query).toContain('nwr["shop"~"(^|;)supermarket(;|$)"](52.32,13.058,52.693,13.791);');
    expect(query).toContain('out center tags;');
  });
});

describe('readHoursAnswer', () => {
  it("reads a node's own position and an area's centre, and null where no hours are listed", () => {
    const body = {
      elements: [
        { type: 'node', id: 1, lat: 52.5, lon: 13.4, tags: { shop: 'supermarket', opening_hours: ' 24/7 ' } },
        { type: 'way', id: 2, center: { lat: 52.6, lon: 13.5 }, tags: { shop: 'supermarket' } },
        { type: 'relation', id: 3, tags: { shop: 'supermarket' } },
        { type: 'node', id: 4, lat: 52.7, lon: 13.6, tags: { shop: 'supermarket', opening_hours: '  ' } },
      ],
    };
    expect(readHoursAnswer(body)).toEqual([
      { lat: 52.5, lng: 13.4, hours: '24/7' },
      { lat: 52.6, lng: 13.5, hours: null },
      { lat: 52.7, lng: 13.6, hours: null },
    ]);
  });

  it('refuses an answer that is not a list of elements', () => {
    expect(() => readHoursAnswer({ remark: 'no' })).toThrow('Overpass');
  });
});

describe('hoursByPosition', () => {
  const listed = [
    { lat: 52.5000001, lng: 13.4, hours: '24/7' },
    { lat: 52.6, lng: 13.5, hours: null },
    { lat: 52.7, lng: 13.6, hours: null },
    { lat: 52.7, lng: 13.6, hours: 'Mo-Sa 08:00-20:00' },
    { lat: 52.7, lng: 13.6, hours: null },
  ];

  it('gives each shop its own text, null when it lists none, undefined when it is not in the list', () => {
    const shops = [
      { lat: 52.6, lng: 13.5 },
      { lat: 52.5, lng: 13.4 },
      { lat: 1, lng: 1 },
    ];
    expect(hoursByPosition(shops, listed)).toEqual([null, '24/7', undefined]);
  });

  it('matches at the sixth decimal, not the fifth', () => {
    expect(hoursByPosition([{ lat: 52.500004, lng: 13.4 }], listed)).toEqual([undefined]);
  });

  it('takes the hours when two entries share a position and one lists them', () => {
    expect(hoursByPosition([{ lat: 52.7, lng: 13.6 }], listed)).toEqual(['Mo-Sa 08:00-20:00']);
  });
});

describe('hoursDataJson', () => {
  it('writes one shop to a line, and reads back the same', () => {
    const shops = [
      { lat: 52.5, lng: 13.4, hours: '24/7' },
      { lat: 52.6, lng: 13.5, hours: null },
    ];
    const text = hoursDataJson(shops);
    expect(text.trimEnd().split('\n')).toHaveLength(4);
    expect(JSON.parse(text)).toEqual(shops);
  });
});
