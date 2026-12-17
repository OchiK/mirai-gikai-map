import type { APIRoute } from 'astro';
import { buildLlmsFull, siteOrigin } from '../lib/ai-export';
import { loadMunicipalities, loadRegistryUpdatedOn, loadSites } from '../lib/data';

export const GET: APIRoute = ({ site }) => {
  const input = {
    sites: loadSites('data/sites.yaml'),
    municipalities: loadMunicipalities('data/municipalities.csv'),
    origin: siteOrigin(site),
    registryUpdatedOn: loadRegistryUpdatedOn('data/sites.yaml', 'data/status.json'),
  };
  return new Response(buildLlmsFull(input), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
