// Cloudflare-Adapter: Worker-Env lesen, Core-API aufrufen. Keine Logik hier.
import type { PeConfig } from '../../core/schema.ts';
import { erstelleApi } from '../../core/api.ts';
import { githubRepo } from '../../core/github.ts';
import { d1Kv } from './d1.ts';

const PFLICHT = ['PE_EMAIL', 'PE_PASSWORT_HASH', 'PE_SESSION_SECRET', 'PE_GITHUB_TOKEN', 'PE_GITHUB_REPO', 'PE_BRANCH'] as const;

export type PeEnv = { DB: D1Database } & Record<(typeof PFLICHT)[number], string>;

export function cloudflareHandler(config: PeConfig) {
  return async (req: Request, env: PeEnv): Promise<Response> => {
    const fehlt = PFLICHT.filter((k) => !env[k]);
    if (fehlt.length) {
      console.error('[pe] Einrichtung unvollständig, fehlt:', fehlt.join(', '));
      return new Response(JSON.stringify({ fehler: 'konfig' }), { status: 503, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    }
    return erstelleApi(config, {
      email: env.PE_EMAIL,
      passwortHash: env.PE_PASSWORT_HASH,
      sessionSecret: env.PE_SESSION_SECRET,
      repo: githubRepo({ token: env.PE_GITHUB_TOKEN, repo: env.PE_GITHUB_REPO, branch: env.PE_BRANCH }),
      kv: d1Kv(env.DB),
    }).route(req);
  };
}
