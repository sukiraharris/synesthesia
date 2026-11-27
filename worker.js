// Synesthesia API — a tiny Cloudflare Worker that keeps your Anthropic key secret.
// It only accepts Synesthesia-shaped requests, so it can't be used as a general Claude proxy.

const MODEL = 'claude-sonnet-5-5';
const MEDIA = ['book', 'film', 'song', 'podcast'];

// Sites allowed to call this worker. Add your custom domain here if you get one.
const ALLOWED_ORIGINS = [
  'https://sukiraharris.github.io',
  'http://localhost:8000',
];

function cors(origin) {
  const ok = ALLOWED_ORIGINS.includes(origin);
  return {
    'Access-Control-Allow-Origin': ok ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Vary': 'Origin',
  };
}

function json(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...cors(origin) },
  });
}

function buildPrompt(from, q, ks) {
  return `You are a cross-media curator with deep, specific, non-obvious taste.
The user loves this ${from}: "${q}".
1. Identify the work (title, creator, year). If unsure, interpret it from the words given.
2. Distil its essence: the feeling it leaves in one sentence, exactly 3 short themes, a mood, and a texture (pace, sound or visual quality).
3. Recommend exactly one work for EACH of these media, in this order: ${ks.join(', ')}. Each must share the essence, not just the genre. Avoid the obvious: no adaptations, soundtracks or works by the same creator. If the user's own medium is requested, pick a different work. Only real, existing works; for podcasts give a show, or a specific episode only if you are certain it exists.
For "why", write 2 sentences naming something concrete (a scene, a passage, a sound, an idea) and how it echoes the original. Never quote lyrics or text.
Return only JSON, no prose, no code fences:
{"essence":{"title":"","creator":"","year":"","medium":"${from}","feeling":"","themes":["","",""],"mood":"","texture":""},"picks":[{"medium":"book|film|song|podcast","title":"","creator":"","year":"","why":"","thread":"2-4 word shared thread"}]}`;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') return new Response(null, { headers: cors(origin) });
    if (request.method !== 'POST' || url.pathname !== '/recommend') return json({ error: 'not found' }, 404, origin);
    if (!ALLOWED_ORIGINS.includes(origin)) return json({ error: 'forbidden' }, 403, origin);

    let body;
    try { body = await request.json(); } catch { return json({ error: 'bad json' }, 400, origin); }

    const from = MEDIA.includes(body.from) ? body.from : 'book';
    const q = String(body.q || '').replace(/["\n\r]/g, ' ').trim().slice(0, 200);
    const ks = (Array.isArray(body.want) ? body.want : []).filter(k => MEDIA.includes(k));
    if (!q || !ks.length) return json({ error: 'missing input' }, 400, origin);

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1600,
        messages: [{ role: 'user', content: buildPrompt(from, q, ks) }],
      }),
    });

    if (r.status === 429) return json({ error: 'rate limited' }, 429, origin);
    if (!r.ok) return json({ error: 'upstream error' }, 502, origin);

    const data = await r.json();
    const text = (data.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
    const a = text.indexOf('{'), b = text.lastIndexOf('}');
    try {
      return json(JSON.parse(text.slice(a, b + 1)), 200, origin);
    } catch {
      return json({ error: 'unparseable' }, 502, origin);
    }
  },
};
