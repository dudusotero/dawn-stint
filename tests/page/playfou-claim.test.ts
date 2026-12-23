import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Spec 032 (FR-004): the catalogue site's ownership line, byte for byte, once, inside the head.
// The build copies the head unchanged, so the root page is the one read here (research R1).
const LINE = '<meta name="playfou-claim" content="5b9487d24818a355f5143191c7bbeb23742813aa" />';

const count = (text: string, part: string): number => text.split(part).length - 1;

describe('the playfou ownership line', () => {
  it('is in the page exactly once, inside the head', () => {
    const page = readFileSync('index.html', 'utf8');
    const start = page.indexOf('<head>');
    const end = page.indexOf('</head>');
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    expect(count(page, LINE)).toBe(1);
    expect(count(page.slice(start, end), LINE)).toBe(1);
  });
});
