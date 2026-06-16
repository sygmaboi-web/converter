/* ═══════════════════════════════════════════════════════
   FileForge — Client-Side Processing Engine
   All processing happens locally in the browser.
   No file is ever uploaded to a server.
   ═══════════════════════════════════════════════════════ */

'use strict';

// ─── State ──────────────────────────────────────────────
const state = {
  category: 'image',
  files: [],           // Array of { file, id, status, outputBlob, outputName }
  ffmpegLoaded: false,
  ffmpegLoading: false,
  processing: false,
  originalWidth: null,
  originalHeight: null,
};

// ─── Category Config ─────────────────────────────────────
const CATEGORIES = {
  image: {
    accept: 'image/*,.heic,.heif',
    subtitle: 'atau klik untuk memilih file • JPG, PNG, WEBP, GIF, BMP, HEIC',
    formats: [
      { value: 'image/jpeg', label: 'JPG — Joint Photographic Experts Group' },
      { value: 'image/png',  label: 'PNG — Portable Network Graphics' },
      { value: 'image/webp', label: 'WEBP — Web Picture Format (Terkecil)' },
      { value: 'image/gif',  label: 'GIF — Graphics Interchange Format' },
      { value: 'image/bmp',  label: 'BMP — Bitmap Image File' },
    ],
    showCompression: true,
    showResolution: true,
    showVideoOptions: false,
    showAudioOptions: false,
  },
  audio: {
    accept: '.mp3,.wav,.aac,.ogg,audio/*',
    subtitle: 'atau klik untuk memilih file • MP3, WAV, AAC, OGG',
    formats: [
      { value: 'mp3',  label: 'MP3 — MPEG Audio Layer III' },
      { value: 'wav',  label: 'WAV — Waveform Audio File' },
      { value: 'aac',  label: 'AAC — Advanced Audio Codec' },
      { value: 'ogg',  label: 'OGG — Ogg Vorbis Audio' },
    ],
    showCompression: false,
    showResolution: false,
    showVideoOptions: false,
    showAudioOptions: true,
  },
  video: {
    accept: '.mp4,.webm,.mov,.avi,video/*',
    subtitle: 'atau klik untuk memilih file • MP4, WEBM, MOV, AVI',
    formats: [
      { value: 'mp4',  label: 'MP4 — MPEG-4 Part 14 (Kompatibel Luas)' },
      { value: 'webm', label: 'WEBM — Web Media Format (Browser)' },
      { value: 'mov',  label: 'MOV — QuickTime Movie (iPhone/Mac)' },
    ],
    showCompression: true,
    showResolution: true,
    showVideoOptions: true,
    showAudioOptions: false,
  },
  document: {
    accept: '.txt,.csv,.pdf,.docx',
    subtitle: 'atau klik untuk memilih file • TXT, CSV, PDF, DOCX',
    formats: [
      { value: 'pdf', label: 'PDF — Portable Document Format' },
      { value: 'txt', label: 'TXT — Plain Text' },
      { value: 'csv', label: 'CSV — Comma-Separated Values' },
    ],
    showCompression: false,
    showResolution: false,
    showVideoOptions: false,
    showAudioOptions: false,
  },
};

// ─── Format MIME helpers ─────────────────────────────────
const EXT_MAP = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
  'image/gif': 'gif', 'image/bmp': 'bmp',
  'mp3': 'mp3', 'wav': 'wav', 'aac': 'aac', 'ogg': 'ogg',
  'mp4': 'mp4', 'webm': 'webm', 'mov': 'mov',
  'pdf': 'pdf', 'txt': 'txt', 'csv': 'csv',
};
const MIME_MAP = {
  mp3: 'audio/mpeg', wav: 'audio/wav', aac: 'audio/aac', ogg: 'audio/ogg',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime',
  pdf: 'application/pdf', txt: 'text/plain', csv: 'text/csv',
};

// ─── File type emoji ─────────────────────────────────────
function getFileEmoji(file) {
  const t = file.type;
  if (t.startsWith('image/')) return '🖼️';
  if (t.startsWith('audio/')) return '🎵';
  if (t.startsWith('video/')) return '🎬';
  if (t === 'application/pdf') return '📕';
  if (t === 'text/plain') return '📝';
  if (t === 'text/csv') return '📊';
  if (t.includes('word') || file.name.endsWith('.docx')) return '📘';
  return '📄';
}

// ─── Init ────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  drawHeroCanvas();
  setupDropzone();
  setupSliders();
  setupFileInput();
  setupResolutionLock();
  switchCategory('image', document.querySelector('.cat-btn.active'));
});

// ─── Hero Canvas Animation ────────────────────────────────
function drawHeroCanvas() {
  const canvas = document.getElementById('heroCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let frame = 0;

  function resize() {
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  const particles = Array.from({ length: 60 }, () => ({
    x: Math.random(), y: Math.random(),
    vx: (Math.random() - 0.5) * 0.0008,
    vy: (Math.random() - 0.5) * 0.0008,
    size: Math.random() * 1.5 + 0.5,
    opacity: Math.random() * 0.5 + 0.2,
  }));

  function tick() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    frame++;

    particles.forEach(p => {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0) p.x = 1; if (p.x > 1) p.x = 0;
      if (p.y < 0) p.y = 1; if (p.y > 1) p.y = 0;

      ctx.beginPath();
      ctx.arc(p.x * canvas.width, p.y * canvas.height, p.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0, 212, 255, ${p.opacity})`;
      ctx.fill();
    });

    // Connect nearby particles
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = (particles[i].x - particles[j].x) * canvas.width;
        const dy = (particles[i].y - particles[j].y) * canvas.height;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 120) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x * canvas.width, particles[i].y * canvas.height);
          ctx.lineTo(particles[j].x * canvas.width, particles[j].y * canvas.height);
          ctx.strokeStyle = `rgba(0, 212, 255, ${0.06 * (1 - dist / 120)})`;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }
    }

    requestAnimationFrame(tick);
  }
  tick();
}

// ─── Category Switch ─────────────────────────────────────
function switchCategory(cat, btn) {
  state.category = cat;
  state.files = [];

  // Update button states
  document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');

  const cfg = CATEGORIES[cat];

  // Update file input accept
  const fi = document.getElementById('fileInput');
  fi.accept = cfg.accept;
  fi.multiple = true;

  // Update drop subtitle
  document.getElementById('dropSubtitle').textContent = cfg.subtitle;

  // Populate format select
  const sel = document.getElementById('outputFormat');
  sel.innerHTML = cfg.formats.map(f => `<option value="${f.value}">${f.label}</option>`).join('');

  // Show/hide setting groups
  document.getElementById('compressionGroup').style.display = cfg.showCompression ? '' : 'none';
  document.getElementById('resolutionGroup').style.display = cfg.showResolution ? '' : 'none';
  document.getElementById('videoGroup').style.display = cfg.showVideoOptions ? '' : 'none';
  document.getElementById('audioGroup').style.display = cfg.showAudioOptions ? '' : 'none';

  // Clear queue UI
  document.getElementById('fileQueue').style.display = 'none';
  document.getElementById('queueList').innerHTML = '';
  document.getElementById('convertBtn').disabled = true;
  document.getElementById('convertBtnText').textContent = 'Pilih File Terlebih Dahulu';

  // Document warning
  const sp = document.querySelector('.settings-panel');
  const existWarn = sp.querySelector('.doc-warning');
  if (existWarn) existWarn.remove();

  if (cat === 'document') {
    const warn = document.createElement('div');
    warn.className = 'doc-warning';
    warn.innerHTML = '⚠️ <span>Konversi dokumen berjalan di browser. TXT & CSV dikonversi ke PDF via jsPDF. DOCX ke PDF via Mammoth.js. Format dengan tabel/gambar kompleks mungkin tidak sempurna karena ketiadaan server renderer.</span>';
    sp.insertBefore(warn, sp.querySelector('.btn-convert'));
  }

  // FFmpeg status
  if (cat === 'audio' || cat === 'video') {
    if (!state.ffmpegLoaded && !state.ffmpegLoading) {
      showFFmpegStatus('Klik "Mulai Konversi" untuk memuat FFmpeg.wasm (~31MB, sekali unduh per sesi)');
    } else if (state.ffmpegLoaded) {
      document.getElementById('ffmpegStatus').style.display = 'none';
    }
  } else {
    document.getElementById('ffmpegStatus').style.display = 'none';
  }

  // Reset resolution
  document.getElementById('resWidth').value = '';
  document.getElementById('resHeight').value = '';
  state.originalWidth = null;
  state.originalHeight = null;
}

// ─── Dropzone ─────────────────────────────────────────────
function setupDropzone() {
  const dz = document.getElementById('dropzone');

  dz.addEventListener('dragover', e => {
    e.preventDefault();
    dz.classList.add('drag-over');
  });
  dz.addEventListener('dragleave', () => dz.classList.remove('drag-over'));
  dz.addEventListener('drop', e => {
    e.preventDefault();
    dz.classList.remove('drag-over');
    addFiles([...e.dataTransfer.files]);
  });
  dz.addEventListener('click', e => {
    if (e.target.closest('.btn-pick')) return;
    document.getElementById('fileInput').click();
  });
}

function setupFileInput() {
  document.getElementById('fileInput').addEventListener('change', e => {
    addFiles([...e.target.files]);
    e.target.value = '';
  });
}

// ─── Add Files to Queue ───────────────────────────────────
function addFiles(files) {
  if (!files.length) return;

  files.forEach(file => {
    const id = `f_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    state.files.push({ file, id, status: 'waiting', outputBlob: null, outputName: null });
    renderQueueItem(id);
  });

  document.getElementById('fileQueue').style.display = '';
  document.getElementById('convertBtn').disabled = false;
  document.getElementById('convertBtnText').textContent = `Konversi ${state.files.length} File`;

  // Preview first image to get dimensions
  if (state.category === 'image' && files[0]) {
    previewImageDimensions(files[0]);
  }
}

function previewImageDimensions(file) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    state.originalWidth = img.width;
    state.originalHeight = img.height;
    URL.revokeObjectURL(url);
    const wInp = document.getElementById('resWidth');
    const hInp = document.getElementById('resHeight');
    if (!wInp.value && !hInp.value) {
      wInp.placeholder = `${img.width}px (original)`;
      hInp.placeholder = `${img.height}px (original)`;
    }
  };
  img.src = url;
}

// ─── Render Queue Item ────────────────────────────────────
function renderQueueItem(id) {
  const entry = state.files.find(f => f.id === id);
  if (!entry) return;
  const { file } = entry;

  const list = document.getElementById('queueList');
  const existing = document.getElementById(`qi_${id}`);
  if (existing) existing.remove();

  const ext = file.name.split('.').pop().toUpperCase();
  const size = formatBytes(file.size);
  const emoji = getFileEmoji(file);

  const div = document.createElement('div');
  div.className = 'queue-item';
  div.id = `qi_${id}`;

  // Thumbnail for images
  let iconHtml;
  if (file.type.startsWith('image/') || file.name.match(/\.heic$/i)) {
    const thumbUrl = URL.createObjectURL(file);
    iconHtml = `<img class="item-thumb" src="${thumbUrl}" alt="" onerror="this.outerHTML='<div class=&quot;item-icon-wrap&quot;>${emoji}</div>'" />`;
  } else {
    iconHtml = `<div class="item-icon-wrap">${emoji}</div>`;
  }

  div.innerHTML = `
    ${iconHtml}
    <div class="item-info">
      <div class="item-name" title="${file.name}">${file.name}</div>
      <div class="item-meta">
        <span class="item-badge badge-format">${ext}</span>
        <span class="item-badge badge-size">${size}</span>
        <span class="badge-arrow" id="arrow_${id}" style="display:none">→</span>
        <span class="item-badge badge-size-new" id="newsize_${id}" style="display:none"></span>
      </div>
      <div class="item-progress" id="prog_${id}" style="display:none">
        <div class="progress-bar-track"><div class="progress-bar-fill" id="progbar_${id}" style="width:0%"></div></div>
        <div class="progress-label"><span id="progtxt_${id}">Mempersiapkan...</span><span id="progpct_${id}">0%</span></div>
      </div>
      <div class="item-error" id="err_${id}" style="display:none"></div>
    </div>
    <div class="item-actions" id="act_${id}">
      <span class="item-status status-waiting">Menunggu</span>
      <button class="btn-item-action" onclick="removeQueueItem('${id}')" title="Hapus">✕</button>
    </div>
  `;
  list.appendChild(div);
}

function removeQueueItem(id) {
  state.files = state.files.filter(f => f.id !== id);
  const el = document.getElementById(`qi_${id}`);
  if (el) el.remove();
  if (state.files.length === 0) {
    document.getElementById('fileQueue').style.display = 'none';
    document.getElementById('convertBtn').disabled = true;
    document.getElementById('convertBtnText').textContent = 'Pilih File Terlebih Dahulu';
  } else {
    document.getElementById('convertBtnText').textContent = `Konversi ${state.files.length} File`;
  }
}

function clearQueue() {
  state.files = [];
  document.getElementById('queueList').innerHTML = '';
  document.getElementById('fileQueue').style.display = 'none';
  document.getElementById('convertBtn').disabled = true;
  document.getElementById('convertBtnText').textContent = 'Pilih File Terlebih Dahulu';
}

// ─── Sliders ──────────────────────────────────────────────
function setupSliders() {
  // Compression quality
  const cs = document.getElementById('compressionSlider');
  const cf = document.getElementById('sliderFill');
  const cv = document.getElementById('compressionValue');
  cs.addEventListener('input', () => {
    const pct = ((cs.value - cs.min) / (cs.max - cs.min)) * 100;
    cf.style.width = pct + '%';
    cv.textContent = cs.value + '%';
  });

  // Video bitrate
  const vs = document.getElementById('videoBitrateSlider');
  const vf = document.getElementById('videoBitrateFill');
  const vl = document.getElementById('bitrateLabel');
  vs.addEventListener('input', () => {
    const pct = ((vs.value - vs.min) / (vs.max - vs.min)) * 100;
    vf.style.width = pct + '%';
    vl.textContent = vs.value + ' kbps';
  });

  // Audio bitrate
  const as2 = document.getElementById('audioBitrateSlider');
  const af = document.getElementById('audioBitrateFill');
  const av = document.getElementById('audioBitrateValue');
  as2.addEventListener('input', () => {
    const pct = ((as2.value - as2.min) / (as2.max - as2.min)) * 100;
    af.style.width = pct + '%';
    av.textContent = as2.value + ' kbps';
  });
}

// ─── Resolution Lock ──────────────────────────────────────
function setupResolutionLock() {
  const lockCb = document.getElementById('lockRatio');
  const lockIcon = document.getElementById('lockIcon');
  const wInp = document.getElementById('resWidth');
  const hInp = document.getElementById('resHeight');

  lockCb.addEventListener('change', () => {
    lockIcon.textContent = lockCb.checked ? '🔒' : '🔓';
  });

  wInp.addEventListener('input', () => {
    if (!lockCb.checked) return;
    if (!state.originalWidth || !state.originalHeight) return;
    const ratio = state.originalHeight / state.originalWidth;
    if (wInp.value) hInp.value = Math.round(Number(wInp.value) * ratio);
  });

  hInp.addEventListener('input', () => {
    if (!lockCb.checked) return;
    if (!state.originalWidth || !state.originalHeight) return;
    const ratio = state.originalWidth / state.originalHeight;
    if (hInp.value) wInp.value = Math.round(Number(hInp.value) * ratio);
  });
}

// ─── Conversion Entry Point ───────────────────────────────
async function startConversion() {
  if (state.processing || state.files.length === 0) return;
  state.processing = true;

  const btn = document.getElementById('convertBtn');
  btn.disabled = true;
  document.getElementById('convertBtnText').textContent = 'Memproses...';
  showProcessingWarning(true);

  const outputFormat = document.getElementById('outputFormat').value;
  const quality = parseInt(document.getElementById('compressionSlider').value) / 100;
  const targetW = parseInt(document.getElementById('resWidth').value) || null;
  const targetH = parseInt(document.getElementById('resHeight').value) || null;
  const audioBitrate = document.getElementById('audioBitrateSlider').value;
  const videoBitrate = document.getElementById('videoBitrateSlider').value;

  for (const entry of state.files) {
    if (entry.status === 'done') continue;
    setItemStatus(entry.id, 'processing');

    try {
      if (state.category === 'image') {
        await processImage(entry, outputFormat, quality, targetW, targetH);
      } else if (state.category === 'audio') {
        await processAudio(entry, outputFormat, audioBitrate);
      } else if (state.category === 'video') {
        await processVideo(entry, outputFormat, quality, targetW, targetH, videoBitrate);
      } else if (state.category === 'document') {
        await processDocument(entry, outputFormat);
      }
      setItemStatus(entry.id, 'done');
    } catch (err) {
      console.error(`Error processing ${entry.file.name}:`, err);
      setItemStatus(entry.id, 'error', err.message || 'Gagal memproses file');
    }
  }

  state.processing = false;
  showProcessingWarning(false);
  btn.disabled = false;
  document.getElementById('convertBtnText').textContent = 'Konversi Lagi';

  // Show all-done banner if all succeeded
  const allDone = state.files.every(f => f.status === 'done');
  if (allDone) showAllDoneBanner();
}

// ─── Status Helpers ───────────────────────────────────────
function setItemStatus(id, status, errorMsg) {
  const entry = state.files.find(f => f.id === id);
  if (entry) entry.status = status;

  const actEl = document.getElementById(`act_${id}`);
  const progEl = document.getElementById(`prog_${id}`);
  const errEl = document.getElementById(`err_${id}`);

  const statusMap = {
    waiting:    { label: 'Menunggu',    cls: 'status-waiting' },
    processing: { label: 'Memproses…', cls: 'status-processing' },
    done:       { label: 'Selesai ✓',  cls: 'status-done' },
    error:      { label: 'Error',       cls: 'status-error' },
  };
  const s = statusMap[status] || statusMap.waiting;

  if (status === 'processing') {
    progEl.style.display = '';
    if (actEl) actEl.innerHTML = `<span class="item-status ${s.cls}">${s.label}</span>`;
  } else if (status === 'done') {
    progEl.style.display = 'none';
    setProgress(id, 100, 'Selesai');
    const entry2 = state.files.find(f => f.id === id);
    if (actEl && entry2 && entry2.outputBlob) {
      const dlUrl = URL.createObjectURL(entry2.outputBlob);
      actEl.innerHTML = `
        <a href="${dlUrl}" download="${entry2.outputName}" class="btn-item-action btn-download">⬇ Unduh</a>
        <button class="btn-item-action" onclick="removeQueueItem('${id}')" title="Hapus">✕</button>
      `;
    }
  } else if (status === 'error') {
    progEl.style.display = 'none';
    if (actEl) actEl.innerHTML = `<span class="item-status ${s.cls}">${s.label}</span><button class="btn-item-action" onclick="removeQueueItem('${id}')" title="Hapus">✕</button>`;
    if (errEl) { errEl.style.display = ''; errEl.textContent = `⚠ ${errorMsg}`; }
  } else {
    if (actEl) actEl.innerHTML = `<span class="item-status ${s.cls}">${s.label}</span><button class="btn-item-action" onclick="removeQueueItem('${id}')" title="Hapus">✕</button>`;
  }
}

function setProgress(id, pct, label) {
  const fill = document.getElementById(`progbar_${id}`);
  const txt = document.getElementById(`progtxt_${id}`);
  const pctEl = document.getElementById(`progpct_${id}`);
  if (fill) fill.style.width = Math.min(100, pct) + '%';
  if (txt && label) txt.textContent = label;
  if (pctEl) pctEl.textContent = Math.min(100, Math.round(pct)) + '%';
}

function setNewSize(id, blob) {
  const arrowEl = document.getElementById(`arrow_${id}`);
  const newsizeEl = document.getElementById(`newsize_${id}`);
  if (arrowEl) arrowEl.style.display = '';
  if (newsizeEl) { newsizeEl.style.display = ''; newsizeEl.textContent = formatBytes(blob.size); }
}

// ─── Image Processing ─────────────────────────────────────
async function processImage(entry, outputFormat, quality, targetW, targetH) {
  const { file, id } = entry;
  setProgress(id, 10, 'Membaca file...');

  let sourceFile = file;

  // Handle HEIC
  if (file.name.toLowerCase().match(/\.(heic|heif)$/) || file.type === 'image/heic' || file.type === 'image/heif') {
    setProgress(id, 20, 'Mengonversi HEIC → data...');
    try {
      const blob = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.95 });
      sourceFile = new File([blob], file.name.replace(/\.(heic|heif)$/i, '.jpg'), { type: 'image/jpeg' });
    } catch (e) {
      throw new Error('Gagal membaca HEIC. Pastikan library heic2any termuat. ' + e.message);
    }
  }

  setProgress(id, 30, 'Memuat gambar...');

  // Load into canvas
  const img = await loadImage(sourceFile);
  state.originalWidth = img.naturalWidth;
  state.originalHeight = img.naturalHeight;

  let dstW = targetW || img.naturalWidth;
  let dstH = targetH || img.naturalHeight;

  // Keep within reasonable bounds
  if (dstW > 8000) dstW = 8000;
  if (dstH > 8000) dstH = 8000;

  setProgress(id, 50, `Resize ke ${dstW}×${dstH}...`);

  const canvas = document.createElement('canvas');
  canvas.width = dstW;
  canvas.height = dstH;
  const ctx = canvas.getContext('2d');

  // High-quality downscaling for large images
  if (img.naturalWidth > dstW * 2 || img.naturalHeight > dstH * 2) {
    await stepDownscale(ctx, img, dstW, dstH);
  } else {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, dstW, dstH);
  }

  setProgress(id, 75, 'Mengompresi...');

  // For GIF/BMP output, fallback to PNG (canvas can't natively produce GIF/BMP)
  let actualFormat = outputFormat;
  if (outputFormat === 'image/gif' || outputFormat === 'image/bmp') {
    actualFormat = 'image/png';
  }

  const blob = await canvasToBlob(canvas, actualFormat, quality);

  const ext = EXT_MAP[outputFormat] || 'jpg';
  const baseName = file.name.replace(/\.[^.]+$/, '');
  entry.outputBlob = blob;
  entry.outputName = `${baseName}_converted.${ext}`;

  setProgress(id, 100, 'Selesai!');
  setNewSize(id, blob);
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Gagal memuat gambar')); };
    img.src = url;
  });
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('Canvas toBlob gagal'));
    }, type, quality);
  });
}

async function stepDownscale(ctx, img, dstW, dstH) {
  // Step-down algorithm for high quality
  let w = img.naturalWidth;
  let h = img.naturalHeight;
  let offscreen = document.createElement('canvas');
  offscreen.width = w;
  offscreen.height = h;
  const offCtx = offscreen.getContext('2d');
  offCtx.drawImage(img, 0, 0);

  while (w > dstW * 1.5 || h > dstH * 1.5) {
    w = Math.max(Math.floor(w / 1.5), dstW);
    h = Math.max(Math.floor(h / 1.5), dstH);
    const tmp = document.createElement('canvas');
    tmp.width = w; tmp.height = h;
    const tCtx = tmp.getContext('2d');
    tCtx.imageSmoothingEnabled = true;
    tCtx.imageSmoothingQuality = 'high';
    tCtx.drawImage(offscreen, 0, 0, w, h);
    offscreen = tmp;
    offCtx; // unused after reassign
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(offscreen, 0, 0, dstW, dstH);
}

// ─── Audio Processing (FFmpeg.wasm) ──────────────────────
async function processAudio(entry, outputFormat, bitrate) {
  const { file, id } = entry;
  await ensureFFmpeg(id);

  setProgress(id, 10, 'Membaca file audio...');
  const { FFmpeg } = window.FFmpegWASM || {};
  if (!window._ffmpeg) throw new Error('FFmpeg tidak berhasil dimuat');
  const ffmpeg = window._ffmpeg;

  const inputName = `input_${id}.${file.name.split('.').pop()}`;
  const outputName = `output_${id}.${outputFormat}`;

  setProgress(id, 20, 'Menulis ke memori WASM...');
  const data = await file.arrayBuffer();
  await ffmpeg.writeFile(inputName, new Uint8Array(data));

  setProgress(id, 30, 'Menjalankan FFmpeg...');

  const args = ['-i', inputName];

  // Codec selection
  if (outputFormat === 'mp3') args.push('-codec:a', 'libmp3lame', '-b:a', `${bitrate}k`);
  else if (outputFormat === 'aac') args.push('-codec:a', 'aac', '-b:a', `${bitrate}k`);
  else if (outputFormat === 'wav') args.push('-codec:a', 'pcm_s16le');
  else if (outputFormat === 'ogg') args.push('-codec:a', 'libvorbis', '-b:a', `${bitrate}k`);

  args.push(outputName);

  try {
    await ffmpeg.exec(args);
  } catch (e) {
    throw new Error('FFmpeg audio exec gagal: ' + e.message);
  }

  setProgress(id, 80, 'Membaca hasil...');
  const outData = await ffmpeg.readFile(outputName);
  const mime = MIME_MAP[outputFormat] || 'audio/mpeg';
  const blob = new Blob([outData], { type: mime });

  const baseName = file.name.replace(/\.[^.]+$/, '');
  entry.outputBlob = blob;
  entry.outputName = `${baseName}_converted.${outputFormat}`;

  // Cleanup WASM memory
  try { await ffmpeg.deleteFile(inputName); } catch {}
  try { await ffmpeg.deleteFile(outputName); } catch {}

  setProgress(id, 100, 'Selesai!');
  setNewSize(id, blob);
}

// ─── Video Processing (FFmpeg.wasm) ──────────────────────
async function processVideo(entry, outputFormat, quality, targetW, targetH, bitrate) {
  const { file, id } = entry;
  await ensureFFmpeg(id);

  setProgress(id, 5, 'Membaca file video...');
  const ffmpeg = window._ffmpeg;

  const inputExt = file.name.split('.').pop().toLowerCase() || 'mp4';
  const inputName = `input_${id}.${inputExt}`;
  const outputName = `output_${id}.${outputFormat}`;

  setProgress(id, 15, 'Menulis ke memori WASM (mungkin lama untuk file besar)...');
  const data = await file.arrayBuffer();
  await ffmpeg.writeFile(inputName, new Uint8Array(data));

  setProgress(id, 30, 'Menjalankan FFmpeg...');

  const args = ['-i', inputName];

  // Video filter for resize
  if (targetW && targetH) {
    args.push('-vf', `scale=${targetW}:${targetH}`);
  } else if (targetW) {
    args.push('-vf', `scale=${targetW}:-2`);
  } else if (targetH) {
    args.push('-vf', `scale=-2:${targetH}`);
  }

  // Codec & bitrate
  if (outputFormat === 'mp4') {
    args.push('-codec:v', 'libx264', '-b:v', `${bitrate}k`, '-preset', 'fast', '-crf', String(Math.round((1 - quality) * 35 + 18)));
    args.push('-codec:a', 'aac', '-b:a', '128k');
  } else if (outputFormat === 'webm') {
    args.push('-codec:v', 'libvpx-vp9', '-b:v', `${bitrate}k`, '-crf', String(Math.round((1 - quality) * 50 + 10)));
    args.push('-codec:a', 'libopus', '-b:a', '96k');
  } else if (outputFormat === 'mov') {
    args.push('-codec:v', 'libx264', '-b:v', `${bitrate}k`);
    args.push('-codec:a', 'aac', '-b:a', '128k');
  }

  args.push(outputName);

  try {
    await ffmpeg.exec(args);
  } catch (e) {
    throw new Error('FFmpeg video exec gagal: ' + e.message);
  }

  setProgress(id, 90, 'Membaca hasil...');
  const outData = await ffmpeg.readFile(outputName);
  const mime = MIME_MAP[outputFormat] || 'video/mp4';
  const blob = new Blob([outData], { type: mime });

  const baseName = file.name.replace(/\.[^.]+$/, '');
  entry.outputBlob = blob;
  entry.outputName = `${baseName}_converted.${outputFormat}`;

  try { await ffmpeg.deleteFile(inputName); } catch {}
  try { await ffmpeg.deleteFile(outputName); } catch {}

  setProgress(id, 100, 'Selesai!');
  setNewSize(id, blob);
}

// ─── Document Processing ──────────────────────────────────
async function processDocument(entry, outputFormat) {
  const { file, id } = entry;
  const ext = file.name.split('.').pop().toLowerCase();

  setProgress(id, 20, 'Membaca dokumen...');

  if (ext === 'txt' || ext === 'csv') {
    await textToPdf(entry, outputFormat, id);
  } else if (ext === 'docx') {
    await docxToPdf(entry, id);
  } else if (ext === 'pdf') {
    // PDF → PDF (compress by re-rendering — limited without server)
    const blob = new Blob([await file.arrayBuffer()], { type: 'application/pdf' });
    entry.outputBlob = blob;
    entry.outputName = file.name.replace('.pdf', '_copy.pdf');
    setProgress(id, 100, 'Selesai (PDF disalin langsung)');
    setNewSize(id, blob);
  } else {
    throw new Error(`Format .${ext} tidak didukung untuk konversi dokumen`);
  }
}

async function textToPdf(entry, outputFormat, id) {
  const { file } = entry;
  const text = await file.text();

  if (outputFormat === 'pdf') {
    setProgress(id, 50, 'Membuat PDF...');
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);

    const lines = doc.splitTextToSize(text, 180);
    const pageH = doc.internal.pageSize.getHeight();
    let y = 20;

    lines.forEach(line => {
      if (y > pageH - 20) { doc.addPage(); y = 20; }
      doc.text(line, 15, y);
      y += 6;
    });

    const pdfBlob = doc.output('blob');
    entry.outputBlob = pdfBlob;
    entry.outputName = file.name.replace(/\.[^.]+$/, '') + '.pdf';
    setProgress(id, 100, 'PDF siap!');
    setNewSize(id, pdfBlob);
  } else {
    // txt/csv remain as text
    const blob = new Blob([text], { type: 'text/plain' });
    entry.outputBlob = blob;
    entry.outputName = file.name.replace(/\.[^.]+$/, '') + '.' + outputFormat;
    setProgress(id, 100, 'Selesai');
    setNewSize(id, blob);
  }
}

async function docxToPdf(entry, id) {
  const { file } = entry;
  setProgress(id, 30, 'Membaca DOCX via Mammoth.js...');

  try {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    const text = result.value;

    setProgress(id, 60, 'Menghasilkan PDF...');
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);

    const lines = doc.splitTextToSize(text, 180);
    const pageH = doc.internal.pageSize.getHeight();
    let y = 20;
    lines.forEach(line => {
      if (y > pageH - 20) { doc.addPage(); y = 20; }
      doc.text(line, 15, y);
      y += 6;
    });

    const pdfBlob = doc.output('blob');
    entry.outputBlob = pdfBlob;
    entry.outputName = file.name.replace(/\.docx$/i, '') + '.pdf';
    setProgress(id, 100, 'Selesai!');
    setNewSize(id, pdfBlob);

    if (result.messages && result.messages.length > 0) {
      const errEl = document.getElementById(`err_${id}`);
      if (errEl) {
        errEl.style.display = '';
        errEl.textContent = '⚠ Beberapa format kompleks (tabel/gambar) mungkin hilang. Ini adalah keterbatasan konversi di browser.';
        errEl.style.color = '#FCD34D';
      }
    }
  } catch (e) {
    throw new Error('Gagal membaca DOCX: ' + e.message);
  }
}

// ─── FFmpeg Loader ────────────────────────────────────────
async function ensureFFmpeg(itemId) {
  if (state.ffmpegLoaded) return;
  if (state.ffmpegLoading) {
    // Wait for existing load
    await new Promise(resolve => {
      const interval = setInterval(() => {
        if (state.ffmpegLoaded) { clearInterval(interval); resolve(); }
      }, 200);
    });
    return;
  }

  state.ffmpegLoading = true;
  showFFmpegStatus('Memuat FFmpeg.wasm (~31MB, mohon tunggu)…');
  if (itemId) setProgress(itemId, 5, 'Memuat FFmpeg.wasm...');

  try {
    // Check if FFmpegWASM is available from unpkg CDN
    if (!window.FFmpegWASM && typeof FFmpeg !== 'undefined') {
      window.FFmpegWASM = { FFmpeg };
    }

    const { FFmpeg: FF } = window.FFmpegWASM;
    const ffmpeg = new FF();

    ffmpeg.on('progress', ({ progress, time }) => {
      const pct = Math.round(progress * 100);
      // Update all processing items
      state.files.filter(f => f.status === 'processing').forEach(f => {
        setProgress(f.id, 30 + pct * 0.6, `FFmpeg: ${pct}% (${Math.round(time / 1000000)}s)`);
      });
    });

    ffmpeg.on('log', ({ message }) => {
      // Optional: console.log('[FFmpeg]', message);
    });

    const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';
    showFFmpegStatus('Mengunduh FFmpeg core (sekali per sesi)...');

    await ffmpeg.load({
      coreURL: `${baseURL}/ffmpeg-core.js`,
      wasmURL: `${baseURL}/ffmpeg-core.wasm`,
    });

    window._ffmpeg = ffmpeg;
    state.ffmpegLoaded = true;
    state.ffmpegLoading = false;
    document.getElementById('ffmpegStatus').style.display = 'none';
  } catch (e) {
    state.ffmpegLoading = false;
    document.getElementById('ffmpegStatus').style.display = 'none';
    throw new Error('Gagal memuat FFmpeg.wasm. Pastikan koneksi internet aktif. ' + e.message);
  }
}

function showFFmpegStatus(msg) {
  const el = document.getElementById('ffmpegStatus');
  const txt = document.getElementById('ffmpegStatusText');
  el.style.display = '';
  if (txt) txt.textContent = msg;
}

// ─── UI Helpers ───────────────────────────────────────────
function showProcessingWarning(show) {
  const w = document.getElementById('processingWarning');
  if (show) w.classList.remove('hidden');
  else w.classList.add('hidden');
}

function showAllDoneBanner() {
  const list = document.getElementById('queueList');
  const existing = list.querySelector('.all-done-banner');
  if (existing) return;
  const div = document.createElement('div');
  div.className = 'all-done-banner';
  div.style.margin = '16px';
  div.innerHTML = '✅ Semua file selesai diproses! Klik tombol "⬇ Unduh" di setiap file.';
  list.appendChild(div);
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

// ─── Expose functions to global scope for HTML onclick ────
window.switchCategory = switchCategory;
window.startConversion = startConversion;
window.removeQueueItem = removeQueueItem;
window.clearQueue = clearQueue;
