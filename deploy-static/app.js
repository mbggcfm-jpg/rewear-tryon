// ReWear frontend — vanilla JS, no framework.
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

let garments = [];
let mode = 'demo';
let personPhotoDataUrl = null; // user-uploaded photo (live mode only)
let personPhotoLabel = '模特样张';
let favorites = new Set(JSON.parse(localStorage.getItem('rewear:favs') || '[]'));
let boughtCo2 = parseFloat(localStorage.getItem('rewear:boughtCo2') || '0');
let currentTryon = null; // { id, garment, startedAt, pollTimer }
let comparePct = 50;

const COMBO = {
  id: 'look-1',
  name: '奶油针织 × 藏青百褶',
  items: ['knit-sweater', 'pleated-skirt'],
  price: 168,
  co2: 20.2,
};

async function init() {
  const status = await fetch('/api/status').then((r) => r.json()).catch(() => ({ mode: 'demo' }));
  mode = status.mode || 'demo';
  const badge = $('#modeBadge');
  badge.textContent = mode === 'live' ? '● 真实试穿' : '● 演示模式';
  badge.classList.toggle('live', mode === 'live');
  $('#modeNote').textContent = mode === 'live'
    ? '真实模式：试穿由 Clothsy AI 实时生成。'
    : '演示模式：使用模特样张与预生成试穿图，完整流程可跑通；API key 到账后切换真实试穿，上传自己的照片即可。';
  $('#photoInput').disabled = mode === 'demo';
  if (mode === 'demo') {
    const uploadLabel = document.querySelector('label[for="photoInput"]');
    if (uploadLabel) uploadLabel.style.opacity = '.55';
    const note = document.querySelector('.photo-actions .fine-print');
    if (note) note.textContent = '演示模式：当前使用模特样张试穿；API key 到账后可上传自己的照片实时试穿。只对自愿成年人照片试穿。';
  }

  garments = await fetch('data/garments.json').then((r) => r.json());
  garments.forEach((g) => { g.image = (window.ASSETS && window.ASSETS[g.image]) || g.image; g.demoResult = (window.ASSETS && window.ASSETS[g.demoResult]) || g.demoResult; });
  renderGrid('all');
  renderImpact();

  $$('#filters .filter').forEach((btn) => {
    btn.addEventListener('click', () => {
      $$('#filters .filter').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderGrid(btn.dataset.filter);
    });
  });

  $('#photoInput').addEventListener('change', onPhotoPicked);
  $('#useSampleBtn').addEventListener('click', useSamplePhoto);
  $('#tryLookBtn').addEventListener('click', tryCombo);
  $('#saveBtn').addEventListener('click', saveLook);
  $('#shareBtn').addEventListener('click', shareLook);
  $('#buyBtn').addEventListener('click', buyCurrent);
  setupCompareSlider();
}

function renderImpact() {
  $('#impactTotal').textContent = boughtCo2.toFixed(1);
}

function garmentCard(g) {
  const fav = favorites.has(g.id) ? ' saved' : '';
  const favLabel = favorites.has(g.id) ? '♥ 已收藏' : '♡ 收藏';
  return `
  <article class="card" data-category="${g.category}">
    <img src="${g.image}" alt="${g.name}" loading="lazy">
    <div class="card-body">
      <div class="card-name">${g.name}</div>
      <div class="card-meta">${g.size}码 · ${g.condition} · ${g.seller} · ${g.listedDaysAgo}天前上架</div>
      <div class="card-price"><b>¥${g.price}</b><s>新品 ¥${g.originalPrice}</s></div>
      <div class="card-save">买这件省 ${g.co2SavedKg} kg CO₂ · ${g.waterSavedL.toLocaleString()} L 水</div>
      <div class="card-actions">
        <button class="btn btn-primary" data-tryon="${g.id}" type="button">试穿</button>
        <button class="btn btn-ghost fav-btn${fav}" data-fav="${g.id}" type="button">${favLabel}</button>
      </div>
    </div>
  </article>`;
}

function renderGrid(filter) {
  const list = garments.filter((g) => filter === 'all' || g.category === filter);
  $('#garmentGrid').innerHTML = list.map(garmentCard).join('');
  $$('#garmentGrid [data-tryon]').forEach((btn) => {
    btn.addEventListener('click', () => startTryon(btn.dataset.tryon));
  });
  $$('#garmentGrid [data-fav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.fav;
      if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
      localStorage.setItem('rewear:favs', JSON.stringify([...favorites]));
      renderGrid($('#filters .filter.active').dataset.filter);
    });
  });
}

function onPhotoPicked(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  if (!/^image\/(jpeg|png)$/.test(file.type)) {
    alert('请上传 JPEG 或 PNG 照片');
    return;
  }
  if (file.size > 4 * 1024 * 1024) {
    alert('照片超过 4MB，请换一张小一点的');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    personPhotoDataUrl = reader.result;
    personPhotoLabel = '我的照片';
    $('#personPreview').src = personPhotoDataUrl;
    $('#personLabel').textContent = '我的照片';
  };
  reader.readAsDataURL(file);
}

function useSamplePhoto() {
  personPhotoDataUrl = null;
  personPhotoLabel = '模特样张';
  $('#personPreview').src = (window.ASSETS && window.ASSETS['assets/rewear-model.jpg']) || 'assets/rewear-model.jpg';
  $('#personLabel').textContent = '模特样张';
  $('#photoInput').value = '';
}

function needConsent() {
  if (!$('#consentBox').checked) {
    alert('请先确认照片本人同意用于试穿');
    return false;
  }
  return true;
}

async function startTryon(garmentId) {
  if (!needConsent()) return;
  const g = garments.find((x) => x.id === garmentId);
  if (!g) return;
  showProgress(`正在试穿「${g.name}」…`);
  const startedAt = Date.now();
  let res;
  try {
    res = await fetch('/api/tryon', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        garmentId,
        personImageDataUrl: mode === 'live' ? personPhotoDataUrl : null,
        consent: true,
      }),
    });
  } catch (e) {
    return failProgress('网络出问题了，请检查服务是否在跑，再试一次');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return failProgress(data.error || `试穿没能开始（${res.status}）`);
  currentTryon = { id: data.id, garment: g, startedAt, kind: 'single' };
  pollTryon();
}

async function tryCombo() {
  if (!needConsent()) return;
  showProgress('正在试穿这一身：针织毛衣 + 百褶裙…');
  const startedAt = Date.now();
  let res;
  try {
    res = await fetch('/api/combo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        comboId: COMBO.id,
        personImageDataUrl: mode === 'live' ? personPhotoDataUrl : null,
        consent: true,
      }),
    });
  } catch (e) {
    return failProgress('网络出问题了，请检查服务是否在跑，再试一次');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return failProgress(data.error || `试穿没能开始（${res.status}）`);
  currentTryon = {
    id: data.id, startedAt, kind: 'combo',
    garment: { id: 'combo-look-1', name: COMBO.name, price: COMBO.price, co2SavedKg: COMBO.co2, sizeNote: '毛衣宽松、半裙松紧腰，S/M 都能穿' },
  };
  pollTryon();
}

function pollTryon() {
  const { id, startedAt } = currentTryon;
  const tick = async () => {
    const elapsed = Date.now() - startedAt;
    $('#progressTime').textContent = `已用 ${(elapsed / 1000).toFixed(1)} 秒`;
    $('#progressFill').style.width = `${Math.min(92, (elapsed / 14000) * 100)}%`;
    if (elapsed > 150000) {
      clearInterval(currentTryon.pollTimer);
      return failProgress('试穿超时了，请再试一次（失败不扣次数）');
    }
    let res;
    try {
      res = await fetch(`/api/tryon/${encodeURIComponent(id)}`);
    } catch {
      return; // transient network blip: keep polling
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      clearInterval(currentTryon.pollTimer);
      return failProgress(data.error || `查询失败（${res.status}）`);
    }
    if (data.status === 'success') {
      clearInterval(currentTryon.pollTimer);
      showResult(data);
    } else if (data.status === 'failed') {
      clearInterval(currentTryon.pollTimer);
      failProgress(data.message || '这次试穿没成功，次数已退回，换张照片或换件衣服再试');
    }
    // pending: keep polling
  };
  currentTryon.pollTimer = setInterval(tick, 2500);
  tick();
}

function showProgress(text) {
  const section = $('#resultSection');
  section.hidden = false;
  $('#progressBox').hidden = false;
  $('#progressText').textContent = text;
  $('#progressFill').style.width = '4%';
  $('#progressTime').textContent = '已用 0.0 秒';
  section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  document.querySelector('.result-box').style.display = 'none';
}

function failProgress(msg) {
  $('#progressText').textContent = msg;
  $('#progressFill').style.width = '0';
  $('#progressFill').style.background = '#b3541e';
  setTimeout(() => { $('#progressFill').style.background = ''; }, 100);
}

function showResult(data) {
  const { garment, startedAt } = currentTryon;
  const latencySec = ((Date.now() - startedAt) / 1000).toFixed(1);
  $('#progressBox').hidden = true;
  const box = document.querySelector('.result-box');
  box.style.display = '';
  $('#resultBefore').src = mode === 'live' && personPhotoDataUrl
    ? personPhotoDataUrl
    : ((window.ASSETS && window.ASSETS['assets/rewear-model.jpg']) || 'assets/rewear-model.jpg');
  $('#resultAfter').src = data.resultUrl;
  setCompare(50);
  $('#resultTitle').textContent = garment.name;
  $('#resultMeta').textContent = garment.size ? `${garment.size}码 · ¥${garment.price}` : `整套 ¥${garment.price}`;
  $('#resultFit').textContent = `尺码建议：${garment.sizeNote || '按平时尺码买'}`;
  $('#resultLatency').textContent = `本次试穿用时 ${latencySec} 秒${data.mode === 'demo' ? '（演示模式，预生成结果）' : '（Clothsy AI 实时生成）'}`;
  $('#resultImpact').textContent = `买这件二手，省 ${garment.co2SavedKg} kg CO₂`;
  currentTryon.resultUrl = data.resultUrl;
}

function setupCompareSlider() {
  const box = $('#compareBox');
  const setFromEvent = (e) => {
    const rect = box.getBoundingClientRect();
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    setCompare(Math.max(2, Math.min(98, (x / rect.width) * 100)));
  };
  box.addEventListener('pointerdown', (e) => {
    setFromEvent(e);
    const move = (ev) => setFromEvent(ev);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  });
}

function setCompare(pct) {
  comparePct = pct;
  $('#resultAfter').style.clipPath = `inset(0 0 0 ${pct}%)`;
}

function saveLook() {
  if (!currentTryon || !currentTryon.garment) return;
  const id = currentTryon.garment.id;
  favorites.add(id);
  localStorage.setItem('rewear:favs', JSON.stringify([...favorites]));
  $('#saveBtn').textContent = '♥ 已收藏';
  renderGrid($('#filters .filter.active').dataset.filter);
}

async function shareLook() {
  if (!currentTryon || !currentTryon.resultUrl) return;
  const text = `我在 ReWear 试穿了「${currentTryon.garment.name}」，二手价 ¥${currentTryon.garment.price}，省 ${currentTryon.garment.co2SavedKg} kg CO₂。试穿图由 AI 生成。`;
  try {
    await navigator.clipboard.writeText(`${text} ${location.origin}${currentTryon.resultUrl}`);
    $('#shareBtn').textContent = '已复制分享文案';
  } catch {
    prompt('复制这段分享文案：', text);
  }
}

function buyCurrent() {
  if (!currentTryon || !currentTryon.garment) return;
  const g = currentTryon.garment;
  boughtCo2 = +(boughtCo2 + g.co2SavedKg).toFixed(1);
  localStorage.setItem('rewear:boughtCo2', String(boughtCo2));
  renderImpact();
  $('#buyBtn').textContent = '✓ 已加入购买清单';
  $('#buyBtn').disabled = true;
}

init();
