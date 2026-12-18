import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('Vercel routing', () => {
  it('redirects the legacy sitemap URL while preserving clean URLs and headers', () => {
    const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
    expect(config.cleanUrls).toBe(true);
    expect(config).not.toHaveProperty('trailingSlash');
    expect(config.redirects).toEqual([
      { source: '/sitemap.xml', destination: '/sitemap-index.xml', permanent: true },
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
});
