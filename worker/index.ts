// Bearbeiten-Modus: einziger Code auf Cloudflare, läuft nur für /api/pe/* (wrangler.jsonc). Logik in peter-und-co-editor/core.
import peConfig from '../pe.config.ts';
import { cloudflareHandler } from '../peter-und-co-editor/adapter/cloudflare/index.ts';

export default { fetch: cloudflareHandler(peConfig) };
