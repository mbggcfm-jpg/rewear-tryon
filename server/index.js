// ReWear server — Node.js built-ins only, no npm dependencies.
// Serves the static frontend and proxies the Clothsy AI try-on API.
// The API key lives ONLY here (env CLOTHSY_API_KEY) and never reaches the browser.
//
// Modes:
//   live — CLOTHSY_API_KEY is set: real Clothsy API calls.
//   demo — no key: the full flow runs against pre-made demo results, so the
//          prototype is testable end-to-end before the hackathon key arrives.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const API_BASE = 'https://api.clothsyai.fabricvton.com/api/v1';
const API_KEY = process.env.CLOTHSY_API_KEY || '';
const MODE = API_KEY ? 'live' : 'demo';

// Demo jobs live in memory: id -> { garmentId, demoResult, createdAt, delayMs }
const demoJobs = new Map();
// Uploaded-image id cache: garmentId -> { id, expiresAt } (live mode only)
const garmentImageCache = new Map();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function loadGarments() {
  const raw = fs.readFileSync(path.join(PUBLIC_DIR, 'data', 'garments.json'), 'utf8');
  return JSON.parse(raw);
}

function garmentById(id) {
  return loadGarments().find((g) => g.id === id);
}

// Deterministic demo latency per garment: 9-14s, so the progress UI feels real.
function demoDelayMs(garmentId) {
  let h = 0;
  for (const ch of garmentId) h = (h * 31 + ch.charCodeAt(0)) % 1000;
  return 9000 + (h % 6000);
}

async function clothsyUploadImage(buffer, filename, contentType) {
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: contentType }), filename);
  const res = await fetch(`${API_BASE}/images`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${API_KEY}` },
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Upload failed (${res.status})`);
    err.code = data.code || 'UPLOAD_FAILED';
    err.status = res.status;
    throw err;
  }
  return data; // { id, expiresAt }
}

async function clothsyUploadGarment(garment) {
  const cached = garmentImageCache.get(garment.id);
  if (cached && new Date(cached.expiresAt).getTime() > Date.now() + 60000) return cached.id;
  const filePath = path.join(PUBLIC_DIR, garment.image.replace(/^\//, ''));
  const buffer = fs.readFileSync(filePath);
  const data = await clothsyUploadImage(buffer, `${garment.id}.jpg`, 'image/jpeg');
  garmentImageCache.set(garment.id, data);
  return data.id;
}

async function clothsyCreateTryon({ personImageId, garmentImageId, title }) {
  const res = await fetch(`${API_BASE}/tryons`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      'Idempotency-Key': crypto.randomUUID(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ personImageId, garmentImageId, title, consent: true }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Try-on failed (${res.status})`);
    err.code = data.code || 'TRYON_FAILED';
    err.status = res.status;
    throw err;
  }
  return data; // { id, status: 'pending', pollUrl }
}

async function clothsyGetTryon(id) {
  const res = await fetch(`${API_BASE}/tryons/${id}`, {
    headers: { Authorization: `Bearer ${API_KEY}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Poll failed (${res.status})`);
    err.code = data.code || 'POLL_FAILED';
    err.status = res.status;
    throw err;
  }
  return data; // { id, status, resultUrl, message? }
}

async function handleTryon(req, res) {
  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch {
    return sendJson(res, 400, { error: '请求不是合法 JSON' });
  }
  const { garmentId, personImageDataUrl, consent } = body;
  if (consent !== true) return sendJson(res, 400, { error: '需要确认已获得照片本人的同意' });
  const garment = garmentById(garmentId);
  if (!garment) return sendJson(res, 404, { error: '找不到这件衣服' });

  // ---- Demo mode: no key, full flow against pre-made results ----
  if (MODE === 'demo') {
    if (!garment.demoResult) {
      return sendJson(res, 400, { error: '演示模式下这件衣服暂无预生成试穿图' });
    }
    const id = `demo-${crypto.randomUUID()}`;
    demoJobs.set(id, {
      garmentId,
      demoResult: garment.demoResult,
      createdAt: Date.now(),
      delayMs: demoDelayMs(garmentId),
    });
    return sendJson(res, 202, { id, status: 'pending', mode: 'demo' });
  }

  // ---- Live mode: real Clothsy API ----
  try {
    let personImageId;
    if (personImageDataUrl) {
      const match = personImageDataUrl.match(/^data:(image\/jpeg|image\/png);base64,(.+)$/);
      if (!match) return sendJson(res, 400, { error: '照片格式不对，需要 JPEG 或 PNG' });
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 4 * 1024 * 1024) {
        return sendJson(res, 413, { error: '照片超过 4MB，请换一张小一点的' });
      }
      const uploaded = await clothsyUploadImage(
        buffer, 'person.jpg', match[1]
      );
      personImageId = uploaded.id;
    } else {
      // No photo uploaded: use the bundled sample model photo.
      const samplePath = path.join(PUBLIC_DIR, 'assets', 'rewear-model.jpg');
      const buffer = fs.readFileSync(samplePath);
      const uploaded = await clothsyUploadImage(buffer, 'rewear-model.jpg', 'image/jpeg');
      personImageId = uploaded.id;
    }
    const garmentImageId = await clothsyUploadGarment(garment);
    const created = await clothsyCreateTryon({
      personImageId, garmentImageId, title: garment.title,
    });
    return sendJson(res, 202, { id: created.id, status: 'pending', mode: 'live' });
  } catch (err) {
    return sendJson(res, err.status || 500, { error: err.message, code: err.code });
  }
}

async function handleCombo(req, res) {
  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch {
    return sendJson(res, 400, { error: '请求不是合法 JSON' });
  }
  const { comboId, personImageDataUrl, consent } = body;
  if (consent !== true) return sendJson(res, 400, { error: '需要确认已获得照片本人的同意' });
  // The curated look: cream knit sweater + navy pleated skirt.
  if (comboId !== 'look-1') return sendJson(res, 404, { error: '找不到这个搭配' });

  if (MODE === 'demo') {
    const id = `demo-${crypto.randomUUID()}`;
    demoJobs.set(id, {
      garmentId: 'combo-look-1',
      demoResult: '/assets/demo-combo-sweater-skirt.jpg',
      createdAt: Date.now(),
      delayMs: 12000,
    });
    return sendJson(res, 202, { id, status: 'pending', mode: 'demo' });
  }

  // Live mode: chain two try-ons — sweater first, then use that result
  // photo as the person photo for the skirt.
  try {
    let personImageId;
    if (personImageDataUrl) {
      const match = personImageDataUrl.match(/^data:(image\/jpeg|image\/png);base64,(.+)$/);
      if (!match) return sendJson(res, 400, { error: '照片格式不对，需要 JPEG 或 PNG' });
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 4 * 1024 * 1024) {
        return sendJson(res, 413, { error: '照片超过 4MB，请换一张小一点的' });
      }
      personImageId = (await clothsyUploadImage(buffer, 'person.jpg', match[1])).id;
    } else {
      const samplePath = path.join(PUBLIC_DIR, 'assets', 'rewear-model.jpg');
      personImageId = (await clothsyUploadImage(
        fs.readFileSync(samplePath), 'rewear-model.jpg', 'image/jpeg')).id;
    }
    const sweater = garmentById('knit-sweater');
    const skirt = garmentById('pleated-skirt');
    const first = await clothsyCreateTryon({
      personImageId,
      garmentImageId: await clothsyUploadGarment(sweater),
      title: sweater.title,
    });
    // Wait for the first try-on to finish (up to ~90s), then chain the second.
    let resultUrl = null;
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const polled = await clothsyGetTryon(first.id);
      if (polled.status === 'success') { resultUrl = polled.resultUrl; break; }
      if (polled.status === 'failed') throw new Error('第一件试穿失败，请重试');
    }
    if (!resultUrl) throw new Error('第一件试穿超时，请重试');
    // Second try-on: the first result photo becomes the person photo.
    const secondRes = await fetch(`${API_BASE}/tryons`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        'Idempotency-Key': crypto.randomUUID(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personImageUrl: resultUrl,
        garmentImageId: await clothsyUploadGarment(skirt),
        title: skirt.title,
        consent: true,
      }),
    });
    const second = await secondRes.json().catch(() => ({}));
    if (!secondRes.ok) throw new Error(second.error || `Try-on failed (${secondRes.status})`);
    return sendJson(res, 202, { id: second.id, status: 'pending', mode: 'live' });
  } catch (err) {
    return sendJson(res, err.status || 500, { error: err.message, code: err.code });
  }
}

async function handlePoll(req, res, id) {
  const demo = demoJobs.get(id);
  if (demo) {
    const elapsed = Date.now() - demo.createdAt;
    if (elapsed >= demo.delayMs) {
      return sendJson(res, 200, {
        id, status: 'success', mode: 'demo',
        resultUrl: demo.demoResult, latencyMs: demo.delayMs,
      });
    }
    return sendJson(res, 200, { id, status: 'pending', mode: 'demo', elapsedMs: elapsed });
  }
  if (MODE !== 'live') return sendJson(res, 404, { error: '找不到这个试穿' });
  try {
    const data = await clothsyGetTryon(id);
    return sendJson(res, 200, { ...data, mode: 'live' });
  } catch (err) {
    return sendJson(res, err.status || 500, { error: err.message, code: err.code });
  }
}

function serveStatic(req, res) {
  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';
  const filePath = path.join(PUBLIC_DIR, urlPath.replace(/^\//, ''));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403); res.end('Forbidden'); return;
  }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'GET' && req.url === '/api/status') {
      return sendJson(res, 200, {
        mode: MODE,
        note: MODE === 'demo'
          ? '演示模式：使用预生成试穿图，API key 到账后切真实试穿'
          : '真实模式：Clothsy AI 试穿 API',
      });
    }
    if (req.method === 'POST' && req.url === '/api/tryon') return handleTryon(req, res);
    if (req.method === 'POST' && req.url === '/api/combo') return handleCombo(req, res);
    if (req.method === 'GET' && req.url.startsWith('/api/tryon/')) {
      return handlePoll(req, res, decodeURIComponent(req.url.slice('/api/tryon/'.length)));
    }
    if (req.method === 'GET') return serveStatic(req, res);
    res.writeHead(405); res.end('Method not allowed');
  } catch (err) {
    sendJson(res, 500, { error: err.message || '服务器错误' });
  }
});

server.listen(PORT, () => {
  console.log(`ReWear running at http://localhost:${PORT} (mode: ${MODE})`);
});
