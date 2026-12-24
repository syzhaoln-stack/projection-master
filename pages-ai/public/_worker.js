// This Pages endpoint has no provider credential and no public upstream URL.
// Send the original request through an account-local Cloudflare Service binding.
// The existing Worker enforces the same origin, input limits and SQLite quota.
const SITE = 'https://syzhaoln-stack.github.io';
function reject(status, origin) {
  const headers = { 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (origin === SITE) headers['Access-Control-Allow-Origin'] = SITE;
  return new Response(null, { status, headers });
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');
    const chat = url.pathname === '/api/ai/chat';
    if ((!chat && url.pathname !== '/api/ai/status') || url.search) return reject(404);
    if (request.method !== 'OPTIONS' && request.method !== (chat ? 'POST' : 'GET')) return reject(405);
    if (origin !== SITE && (chat || origin !== null)) return reject(403);
    if (request.headers.has('Authorization') || request.headers.has('Upgrade')) return reject(400, origin);
    try {
      return await env.CLASSROOM_AI.fetch(request);
    } catch {
      return reject(503, origin);
    }
  }
};
