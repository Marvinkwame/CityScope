import { describe, expect, it } from 'vitest';
import { assertPoolTarget, parseTestServerUrl, testDatabaseUrl } from './testDatabaseUrl.js';

describe('parseTestServerUrl', () => {
  it.each([
    'postgres://postgres:postgres@localhost:5432/postgres',
    'postgresql://postgres@localhost:55432/postgres',
  ])('accepts %s', (raw) => expect(parseTestServerUrl(raw).hostname).toBe('localhost'));

  it('fails, naming the variable, when it is not set', () => {
    expect(() => parseTestServerUrl(undefined)).toThrow(/TEST_DATABASE_URL/);
    expect(() => parseTestServerUrl('')).toThrow(/TEST_DATABASE_URL/);
  });

  it.each([
    'postgres://u:p@127.0.0.1:5432/postgres', // db.ts would turn SSL on
    'postgres://u:p@[::1]:5432/postgres',
    'postgres://u:p@ep-example.eu-west-2.aws.neon.tech/neondb',
    'postgres://u:p@localhost.example.com/postgres',
    'postgres://u:p@localhost/postgres?host=ep-example.neon.tech', // pg would connect to the ?host=
    'postgres://u:p@localhost/postgres?sslmode=require',
    'postgres://u:p@localhost/postgres#x',
    'mysql://u:p@localhost/postgres',
    'not a url',
    'http://localhost\\@evil.example/x \\..\\..\\cityscope_test',
    'https://localhost\\@evil.example/x%zz\\..\\..\\cityscope_test',
    'socket://localhost/cityscope_test',
  ])('refuses %s', (raw) => expect(() => parseTestServerUrl(raw)).toThrow());

  it('never prints the password in an error', () => {
    expect(() => parseTestServerUrl('postgres://u:secret123@ep-example.neon.tech/x')).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('secret123') }),
    );
  });
});

describe('testDatabaseUrl', () => {
  it('swaps the database', () => {
    const server = parseTestServerUrl('postgresql://postgres@localhost:55432/postgres');
    expect(testDatabaseUrl(server, 'cityscope_test')).toBe('postgresql://postgres@localhost:55432/cityscope_test');
  });
});

describe('assertPoolTarget', () => {
  it('passes for the test database on localhost', () => {
    expect(() => assertPoolTarget('postgresql://postgres@localhost:55432/cityscope_test', 'cityscope_test')).not.toThrow();
  });
  it.each([
    [undefined],
    ['postgresql://postgres@localhost:55432/cityscope'],
    ['postgresql://postgres@localhost:55432/cityscope_test?host=ep-example.neon.tech'],
    ['postgres://u:p@ep-example.neon.tech/cityscope_test'],
    ['http://localhost\\@evil.example/x \\..\\..\\cityscope_test'],
    ['https://localhost\\@evil.example/x%zz\\..\\..\\cityscope_test'],
    ['socket://localhost/cityscope_test'],
  ])('throws for %s', (cs) => expect(() => assertPoolTarget(cs, 'cityscope_test')).toThrow());
});
