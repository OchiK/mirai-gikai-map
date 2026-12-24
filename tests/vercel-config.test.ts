import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

type Redirect = { source: string; destination: string; permanent?: boolean };
type RouteSegment = { name: string; dynamic: boolean };

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')) as {
  cleanUrls?: boolean;
  redirects: Redirect[];
  headers: unknown;
};

function routeSegments(page: string): RouteSegment[] {
  const segments = page.slice(0, -'.astro'.length).split(sep);
  if (segments.at(-1) === 'index') segments.pop();

  return segments.map((segment) => {
    const parameter = /^\[([\w$]+)\]$/.exec(segment);
    if (parameter) return { name: `:${parameter[1]}`, dynamic: true };
    if (segment.includes('[') || segment.includes(']')) {
      throw new Error(`Unsupported Astro route syntax in src/pages/${page}`);
    }
    return { name: segment, dynamic: false };
  });
}

function afterConstraint(source: string): string {
  let depth = 0;
  // An escape or character class can contain parentheses without opening or closing a group.
  for (const match of source.matchAll(/\\.|(?:\[(?:\\.|[^\\\]])*\])|[()]/g)) {
    if (match[0] === '(') depth++;
    if (match[0] === ')' && --depth === 0) return source.slice(match.index + 1);
  }
  return source;
}

function matchesSource(source: string, segments: RouteSegment[]): boolean {
  let remaining = source;
  for (const { name, dynamic } of segments) {
    const prefix = `/${name}`;
    if (!remaining.startsWith(prefix)) return false;
    remaining = remaining.slice(prefix.length);
    if (dynamic && remaining.startsWith('(')) remaining = afterConstraint(remaining);
  }
  return remaining === '';
}

describe('Vercel routing', () => {
  it('pins the permanent redirects, clean URLs, and response headers', () => {
    expect(config.cleanUrls).toBe(true);
    expect(config).not.toHaveProperty('trailingSlash');
    expect(config.redirects).toEqual([
      { source: '/sitemap.xml', destination: '/sitemap-index.xml', permanent: true },
      { source: '/about', destination: '/about/', permanent: true },
      { source: '/sites', destination: '/sites/', permanent: true },
      { source: '/submit', destination: '/submit/', permanent: true },
      { source: '/pref/:code(\\d{2})', destination: '/pref/:code/', permanent: true },
    ]);
    const cors = { key: 'Access-Control-Allow-Origin', value: '*' };
    const json = { key: 'Content-Type', value: 'application/json; charset=utf-8' };
    const plain = { key: 'Content-Type', value: 'text/plain; charset=utf-8' };
    expect(config.headers).toEqual([
      { source: '/api/(.*)', headers: [cors, json] },
      { source: '/llms.txt', headers: [cors, plain] },
      { source: '/llms-full.txt', headers: [cors, plain] },
    ]);
  });

  it('has a permanent trailing-slash redirect for each non-root Astro page', () => {
    const pagesDir = fileURLToPath(new URL('../src/pages/', import.meta.url));
    const pages = readdirSync(pagesDir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith('.astro'))
      .map((entry) => relative(pagesDir, join(entry.parentPath, entry.name)))
      .filter((page) => page !== 'index.astro')
      .sort();
    expect(pages.length, 'Expected at least one non-root Astro page').toBeGreaterThan(0);

    for (const page of pages) {
      const segments = routeSegments(page);
      const destination = `/${segments.map(({ name }) => name).join('/')}/`;
      const hasRedirect = config.redirects.some(
        (rule) =>
          rule.permanent === true &&
          !Object.hasOwn(rule, 'has') &&
          !Object.hasOwn(rule, 'missing') &&
          rule.destination === destination &&
          matchesSource(rule.source, segments),
      );
      expect(
        hasRedirect,
        `Missing permanent redirect to ${destination} for src/pages/${page}`,
      ).toBe(true);
    }
  });
});
