export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });

    const url = new URL(request.url);
    const key = url.searchParams.get('key') || 'default';

    const auth = request.headers.get('Authorization') || '';
    if (auth !== `Bearer ${env.API_KEY}`) {
      return new Response('Unauthorized', { status: 401, headers: cors });
    }

    if (request.method === 'GET') {
      const data = await env.TASKS.get(key);
      return new Response(data || '[]', { headers: { ...cors, 'Content-Type': 'application/json' } });
    }
    if (request.method === 'POST') {
      const body = await request.text();
      await env.TASKS.put(key, body);
      return new Response('OK', { headers: cors });
    }
    return new Response('Method not allowed', { status: 405, headers: cors });
  }
};
