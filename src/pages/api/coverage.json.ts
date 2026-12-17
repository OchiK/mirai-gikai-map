import type { APIRoute } from 'astro';
import { buildCoverage, siteOrigin } from '../../lib/ai-export';
import { loadMunicipalities, loadRegistryUpdatedOn, loadSites } from '../../lib/data';

export const GET: APIRoute = ({ site }) => {
  const input = {
    sites: loadSites('data/sites.yaml'),
    municipalities: loadMunicipalities('data/municipalities.csv'),
    origin: siteOrigin(site),
    registryUpdatedOn: loadRegistryUpdatedOn('data/sites.yaml', 'data/status.json'),
  };
  return new Response(JSON.stringify(buildCoverage(input)), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
