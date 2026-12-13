// Static-demo shim: intercepts /api/* so the full ReWear flow runs on
// plain static hosting (GitHub Pages etc.) with pre-generated results.
// The live build uses server/index.js + the real Clothsy API instead.
(function () {
  const jobs = new Map();
  const realFetch = window.fetch.bind(window);
  const json = (obj, status = 200) =>
    Promise.resolve(new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } }));
  let garmentsCache = null;
  async function garments() {
    if (!garmentsCache) garmentsCache = await realFetch('data/garments.json').then((r) => r.json());
    garmentsCache.forEach((g) => { if (window.ASSETS && window.ASSETS[g.demoResult]) g.demoResult = window.ASSETS[g.demoResult]; });
    return garmentsCache;
  }
  window.fetch = async function (url, opts = {}) {
    const u = String(url);
    if (u.endsWith('/api/status')) return json({ mode: 'demo', note: 'static demo' });
    if (u.endsWith('/api/tryon') && (opts.method || 'GET') === 'POST') {
      const body = JSON.parse(opts.body || '{}');
      const g = (await garments()).find((x) => x.id === body.garmentId);
      if (!g) return json({ error: 'unknown garment' }, 404);
      const id = 'demo-' + Math.random().toString(36).slice(2);
      jobs.set(id, { result: g.demoResult.replace(/^\//, ''), readyAt: Date.now() + 9000 + Math.random() * 5000 });
      return json({ id, status: 'pending', mode: 'demo' });
    }
    if (u.endsWith('/api/combo') && (opts.method || 'GET') === 'POST') {
      const id = 'demo-' + Math.random().toString(36).slice(2);
      jobs.set(id, { result: (window.ASSETS && window.ASSETS['assets/demo-combo-sweater-skirt.jpg']) || 'assets/demo-combo-sweater-skirt.jpg', readyAt: Date.now() + 11000 + Math.random() * 5000 });
      return json({ id, status: 'pending', mode: 'demo' });
    }
    const m = u.match(/\/api\/tryon\/(.+)$/);
    if (m) {
      const job = jobs.get(decodeURIComponent(m[1]));
      if (!job) return json({ error: 'not found' }, 404);
      if (Date.now() < job.readyAt) return json({ status: 'pending' });
      return json({ status: 'success', resultUrl: job.result });
    }
    return realFetch(url, opts);
  };
})();
