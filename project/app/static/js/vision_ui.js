const THEMES = ['light', 'dark', 'contrast'];
const MODES = ['navigation', 'object', 'environment', 'road_sign', 'ocr'];
const STORAGE_KEYS = {
  theme: 'va_theme',
  logs: 'va_activity_log',
};
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_LOG_ENTRIES = 100;
const REQUEST_TIMEOUT_MS = 25000;

const COMMAND_KEYWORDS = [
  ['navigation', 'navigation'],
  ['object', 'object'],
  ['environment', 'environment'],
  ['sign', 'road_sign'],
  ['ocr', 'ocr'],
  ['text', 'ocr'],
];

const state = {
  mode: 'navigation',
  source: 'webcam',
  view: 'workspace',
  stream: null,
  busy: false,
  autoScanId: null,
  audioEnabled: true,
  themeIndex: 0,
  lastAudio: null,
  lastText: '',
  clearConfirmTimer: null,
  capabilities: {
    microphone_available: true,
    gemini_available: true,
    ocr_available: true,
  },
  logs: loadStoredLogs(),
};

const dom = {
  workspace: document.getElementById('workspace'),
  logPage: document.getElementById('log-page'),
  logsNavBtn: document.getElementById('logs-nav-btn'),
  logSummary: document.getElementById('log-summary'),
  logList: document.getElementById('log-list'),
  logSearch: document.getElementById('log-search'),
  logModeFilter: document.getElementById('log-mode-filter'),
  clearLogsBtn: document.getElementById('clear-logs-btn'),
  video: document.getElementById('video'),
  previewCanvas: document.getElementById('preview-canvas'),
  overlayCanvas: document.getElementById('overlay-canvas'),
  captureCanvas: document.getElementById('capture-canvas'),
  viewport: document.getElementById('viewport'),
  viewportEmpty: document.getElementById('viewport-empty'),
  fileInput: document.getElementById('file-input'),
  sourceBadge: document.getElementById('source-badge'),
  modeBadge: document.getElementById('mode-badge'),
  modeHint: document.getElementById('mode-hint'),
  liveStatus: document.getElementById('live-status'),
  healthStrip: document.getElementById('health-strip'),
  resultBox: document.getElementById('result-box'),
  detectionsList: document.getElementById('detections-list'),
  audioPlayer: document.getElementById('audio-player'),
  assistantForm: document.getElementById('assistant-form'),
  assistantInput: document.getElementById('assistant-input'),
  analyzeBtn: document.getElementById('analyze-btn'),
  autoscanBtn: document.getElementById('autoscan-btn'),
  audioToggle: document.getElementById('audio-toggle'),
  themeToggle: document.getElementById('theme-toggle'),
  guideToggle: document.getElementById('guide-toggle'),
  guidePanel: document.getElementById('guide-panel'),
  replayBtn: document.getElementById('replay-btn'),
  copyBtn: document.getElementById('copy-btn'),
  modeButtons: document.querySelectorAll('.mode-btn'),
};

const previewCtx = dom.previewCanvas.getContext('2d');
const overlayCtx = dom.overlayCanvas.getContext('2d');
const captureCtx = dom.captureCanvas.getContext('2d');

function loadStoredLogs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.logs);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLogs() {
  try {
    localStorage.setItem(STORAGE_KEYS.logs, JSON.stringify(state.logs));
  } catch {
    // Ignore quota errors if localStorage is full
  }
  updateLogBadge();
}

function updateLogBadge() {
  dom.logsNavBtn.textContent = `Activity Log (${state.logs.length})`;
}

async function requestJSON(url, body = null) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const options = body === null
      ? { method: 'GET', signal: controller.signal }
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal,
        };
    const response = await fetch(url, options);
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      if ((response.status === 429 || response.status === 503) && state.autoScanId) {
        toggleAutoScan();
      }
      const detail = payload?.error || payload?.detail || `HTTP ${response.status}`;
      throw new Error(typeof detail === 'string' ? detail : `HTTP ${response.status}`);
    }
    return payload;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function setStatus(message, tone = 'info') {
  dom.liveStatus.textContent = message;
  dom.liveStatus.className = `status-pill ${tone}`;
}

function setBusy(isBusy) {
  state.busy = isBusy;
  dom.analyzeBtn.disabled = isBusy;
  dom.analyzeBtn.textContent = isBusy ? 'Analyzing…' : 'Analyze Frame';
}

function setResult(message, tone = 'success', audioBase64 = null, detections = null) {
  state.lastText = message;
  state.lastAudio = audioBase64;
  dom.resultBox.textContent = message;
  dom.resultBox.className = `result-box ${tone}`;
  dom.replayBtn.disabled = !message;
  dom.copyBtn.disabled = !message;

  renderDetections(detections);
  drawOverlay(detections);
  playFeedback(audioBase64, message);
}

function playFeedback(audioBase64, fallbackText = '') {
  if (!state.audioEnabled) return;

  if (audioBase64) {
    dom.audioPlayer.src = `data:audio/mp3;base64,${audioBase64}`;
    dom.audioPlayer.hidden = false;
    dom.audioPlayer.play().catch(() => {});
    return;
  }

  if (fallbackText && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(fallbackText));
  }
}

function clearOverlay() {
  overlayCtx.clearRect(0, 0, dom.overlayCanvas.width, dom.overlayCanvas.height);
}

function drawOverlay(detections) {
  dom.overlayCanvas.width = 640;
  dom.overlayCanvas.height = 480;
  clearOverlay();

  if (!Array.isArray(detections) || !detections.length) return;

  overlayCtx.lineWidth = 3;
  overlayCtx.font = 'bold 14px system-ui, sans-serif';

  detections.forEach((item) => {
    if (!Array.isArray(item.bbox) || item.bbox.length !== 4) return;
    const [x, y, w, h] = item.bbox;
    overlayCtx.strokeStyle = '#ffd60a';
    overlayCtx.strokeRect(x, y, w, h);

    const caption = `${item.label || 'Object'} (${item.zone || ''}, ${item.distance_cm ?? '?'} cm)`;
    const textWidth = overlayCtx.measureText(caption).width;
    const labelY = Math.max(20, y);
    overlayCtx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    overlayCtx.fillRect(x, labelY - 20, textWidth + 12, 22);
    overlayCtx.fillStyle = '#ffd60a';
    overlayCtx.fillText(caption, x + 6, labelY - 5);
  });
}

function renderDetections(detections) {
  dom.detectionsList.replaceChildren();
  if (!Array.isArray(detections) || !detections.length) {
    dom.detectionsList.hidden = true;
    return;
  }

  detections.forEach((item) => {
    const chip = document.createElement('span');
    chip.className = 'detection-chip';
    const parts = [item.label || 'Item'];
    if (item.zone) parts.push(item.zone);
    if (item.distance_cm !== undefined) parts.push(`${item.distance_cm} cm`);
    else if (item.distance) parts.push(item.distance);
    if (item.position) parts.push(item.position);
    if (item.meaning) parts.push(item.meaning);
    chip.textContent = parts.join(' • ');
    dom.detectionsList.appendChild(chip);
  });
  dom.detectionsList.hidden = false;
}

function recordActivity(mode, text, detections) {
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    mode,
    source: state.source,
    text,
    detectionsCount: Array.isArray(detections) ? detections.length : 0,
    timestamp: new Date().toISOString(),
  };
  state.logs.unshift(entry);
  state.logs = state.logs.slice(0, MAX_LOG_ENTRIES);
  saveLogs();
  if (state.view === 'logs') renderLogPage();
}

function formatModeLabel(mode) {
  return String(mode || '').replace('_', ' ');
}

function renderLogPage() {
  const query = (dom.logSearch.value || '').trim().toLowerCase();
  const modeFilter = dom.logModeFilter.value;

  const filtered = state.logs.filter((entry) => {
    const matchesMode = modeFilter === 'all' || entry.mode === modeFilter;
    const matchesQuery = !query
      || entry.text.toLowerCase().includes(query)
      || entry.mode.toLowerCase().includes(query);
    return matchesMode && matchesQuery;
  });

  dom.logSummary.textContent = `${filtered.length} of ${state.logs.length} recorded analyses`;
  dom.logList.replaceChildren();

  if (!filtered.length) {
    const empty = document.createElement('li');
    empty.className = 'log-empty muted';
    empty.textContent = state.logs.length
      ? 'No matching log entries found.'
      : 'No activity recorded yet. Run an analysis in the workspace to populate this log.';
    dom.logList.appendChild(empty);
    return;
  }

  filtered.forEach((entry) => {
    const li = document.createElement('li');
    li.className = 'log-entry';

    const main = document.createElement('div');
    main.className = 'log-entry-main';

    const meta = document.createElement('div');
    meta.className = 'log-entry-meta';

    const modeBadge = document.createElement('span');
    modeBadge.className = 'badge badge-accent';
    modeBadge.textContent = formatModeLabel(entry.mode);

    const sourceBadge = document.createElement('span');
    sourceBadge.className = 'badge';
    sourceBadge.textContent = entry.source || 'workspace';

    const timeEl = document.createElement('small');
    timeEl.className = 'muted';
    timeEl.textContent = new Date(entry.timestamp).toLocaleString();

    meta.append(modeBadge, sourceBadge, timeEl);

    if (entry.detectionsCount > 0) {
      const detBadge = document.createElement('span');
      detBadge.className = 'badge';
      detBadge.textContent = `${entry.detectionsCount} detection(s)`;
      meta.appendChild(detBadge);
    }

    const textEl = document.createElement('div');
    textEl.className = 'log-entry-text';
    textEl.textContent = entry.text;

    main.append(meta, textEl);

    const actions = document.createElement('div');
    actions.className = 'log-entry-actions';

    const replay = document.createElement('button');
    replay.type = 'button';
    replay.className = 'chip-btn';
    replay.textContent = 'Speak';
    replay.addEventListener('click', () => speakEntryText(entry.text));

    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'chip-btn';
    copy.textContent = 'Copy';
    copy.addEventListener('click', () => copyToClipboard(entry.text));

    actions.append(replay, copy);
    li.append(main, actions);
    dom.logList.appendChild(li);
  });
}

function switchView(viewName) {
  const showLogs = viewName === 'logs';
  state.view = showLogs ? 'logs' : 'workspace';
  dom.workspace.hidden = showLogs;
  dom.logPage.hidden = !showLogs;

  if (showLogs) {
    if (state.autoScanId) toggleAutoScan();
    renderLogPage();
    if (window.location.hash !== '#logs') {
      window.location.hash = '#logs';
    }
  } else if (window.location.hash === '#logs') {
    history.replaceState(null, '', window.location.pathname);
  }
}

function setPreviewSource(sourceLabel, showCanvas) {
  state.source = sourceLabel;
  dom.video.hidden = showCanvas;
  dom.previewCanvas.hidden = !showCanvas;
  dom.viewportEmpty.hidden = showCanvas || Boolean(state.stream);

  const labelMap = { webcam: 'Live Webcam', upload: 'Uploaded Image', demo: 'Demo Scene' };
  dom.sourceBadge.textContent = `Source: ${labelMap[sourceLabel] || sourceLabel}`;
  clearOverlay();
}

async function initWebcam() {
  if (!navigator.mediaDevices?.getUserMedia) {
    setPreviewSource('webcam', false);
    dom.viewportEmpty.hidden = false;
    setStatus('Webcam unsupported — use Upload or Demo', 'error');
    return;
  }

  try {
    state.stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
    dom.video.srcObject = state.stream;
    setPreviewSource('webcam', false);
    setStatus('Webcam ready', 'success');
  } catch {
    state.stream = null;
    setPreviewSource('webcam', false);
    dom.viewportEmpty.hidden = false;
    setStatus('No webcam — try Upload or Quick Demo', 'info');
  }
}

function captureFrameDataUrl() {
  if (state.source === 'webcam') {
    if (!dom.video.videoWidth || !dom.video.videoHeight) return null;
    dom.captureCanvas.width = 640;
    dom.captureCanvas.height = 480;
    captureCtx.drawImage(dom.video, 0, 0, 640, 480);
    return dom.captureCanvas.toDataURL('image/jpeg', 0.9);
  }
  return dom.previewCanvas.toDataURL('image/jpeg', 0.92);
}

function loadImageFile(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    setResult('Unsupported file type. Please choose a valid image (PNG, JPG, WebP).', 'error');
    setStatus('Invalid file', 'error');
    return;
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    setResult('Image is larger than 5 MB. Please choose a smaller image.', 'error');
    setStatus('File too large', 'error');
    return;
  }

  const reader = new FileReader();
  reader.onerror = () => {
    setResult('Could not read the selected image file.', 'error');
    setStatus('Read error', 'error');
  };
  reader.onload = () => {
    const img = new Image();
    img.onerror = () => {
      setResult('Selected file could not be decoded as an image.', 'error');
      setStatus('Decode error', 'error');
    };
    img.onload = () => {
      dom.previewCanvas.width = 640;
      dom.previewCanvas.height = 480;
      previewCtx.fillStyle = '#0c1017';
      previewCtx.fillRect(0, 0, 640, 480);
      const scale = Math.min(640 / img.width, 480 / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      previewCtx.drawImage(img, (640 - w) / 2, (480 - h) / 2, w, h);
      setPreviewSource('upload', true);
      analyzeCurrentFrame();
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function renderDemoScene(mode) {
  dom.previewCanvas.width = 640;
  dom.previewCanvas.height = 480;
  const c = previewCtx;

  c.fillStyle = '#e9eef6';
  c.fillRect(0, 0, 640, 480);

  if (mode === 'navigation') {
    c.fillStyle = '#182230';
    c.fillRect(0, 0, 640, 480);
    c.fillStyle = '#f97316';
    c.fillRect(245, 135, 150, 220);
    c.fillStyle = '#ffffff';
    c.fillRect(265, 195, 110, 26);
    c.fillRect(265, 255, 110, 26);
  } else if (mode === 'road_sign') {
    c.fillStyle = '#87ceeb';
    c.fillRect(0, 0, 640, 320);
    c.fillStyle = '#4b5563';
    c.fillRect(0, 320, 640, 160);
    c.fillStyle = '#6b7280';
    c.fillRect(312, 270, 16, 160);
    c.fillStyle = '#dc2626';
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + Math.PI / 8;
      const px = 320 + 95 * Math.cos(a);
      const py = 190 + 95 * Math.sin(a);
      i === 0 ? c.moveTo(px, py) : c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
    c.strokeStyle = '#ffffff';
    c.lineWidth = 6;
    c.stroke();
    c.fillStyle = '#ffffff';
    c.font = 'bold 46px system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillText('STOP', 320, 206);
  } else if (mode === 'object') {
    c.fillStyle = '#d6c3a5';
    c.fillRect(0, 300, 640, 180);
    c.fillStyle = '#1e293b';
    c.fillRect(110, 180, 190, 125);
    c.fillStyle = '#38bdf8';
    c.fillRect(122, 192, 166, 95);
    c.fillStyle = '#e11d48';
    c.fillRect(400, 210, 75, 95);
    c.fillStyle = '#111827';
    c.fillRect(495, 240, 60, 65);
  } else if (mode === 'environment') {
    c.fillStyle = '#93c5fd';
    c.fillRect(0, 0, 640, 260);
    c.fillStyle = '#16a34a';
    c.fillRect(0, 260, 640, 80);
    c.fillStyle = '#374151';
    c.fillRect(0, 340, 640, 140);
    c.fillStyle = '#fde047';
    c.fillRect(280, 405, 80, 12);
    c.fillStyle = '#b45309';
    c.fillRect(60, 150, 140, 150);
    c.fillStyle = '#fef08a';
    c.fillRect(90, 185, 34, 34);
    c.fillRect(140, 185, 34, 34);
  } else {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, 640, 480);
    c.strokeStyle = '#111827';
    c.lineWidth = 8;
    c.strokeRect(48, 60, 544, 360);
    c.fillStyle = '#111827';
    c.textAlign = 'center';
    c.font = 'bold 48px system-ui, sans-serif';
    c.fillText('EMERGENCY EXIT', 320, 185);
    c.font = '600 32px system-ui, sans-serif';
    c.fillText('KEEP DOOR CLEAR', 320, 260);
    c.fillText('FLOOR 2 - WING B', 320, 330);
  }

  c.textAlign = 'start';
  setPreviewSource('demo', true);
}

function preflightModeWarning() {
  if (state.mode === 'ocr' && !state.capabilities.ocr_available) {
    return 'OCR Engine (Tesseract) is not installed on the server. Install Tesseract OCR or switch to Navigation/AI modes.';
  }
  if (['object', 'environment', 'road_sign'].includes(state.mode) && !state.capabilities.gemini_available) {
    return 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in .env to enable AI modes.';
  }
  return null;
}

async function analyzeCurrentFrame() {
  if (state.busy) return;

  const warning = preflightModeWarning();
  if (warning) {
    setResult(warning, 'error');
    setStatus('Unavailable', 'error');
    return;
  }

  const imageData = captureFrameDataUrl();
  if (!imageData) {
    setResult('No image source active. Allow webcam, upload a file, or click a Quick Demo.', 'error');
    return;
  }

  setBusy(true);
  setStatus(`Analyzing (${formatModeLabel(state.mode)})…`, 'info');

  try {
    const data = await requestJSON('/api/process_image', {
      image: imageData,
      mode: state.mode,
    });

    if (data.status === 'success') {
      const output = state.mode === 'ocr'
        ? `Text: ${data.text || data.result}`
        : data.result;
      setResult(output, 'success', data.audio, data.detections);
      recordActivity(state.mode, output, data.detections);
      setStatus('Complete', 'success');
    } else {
      setResult(data.error || 'Analysis failed', 'error');
      setStatus('Error', 'error');
    }
  } catch (err) {
    setResult(`Request error: ${err.message}`, 'error');
    setStatus('Error', 'error');
  } finally {
    setBusy(false);
  }
}

async function switchMode(mode, silent = false) {
  if (!MODES.includes(mode)) return;
  state.mode = mode;

  dom.modeButtons.forEach((btn) => {
    const active = btn.dataset.mode === mode;
    btn.classList.toggle('active', active);
    if (active) dom.modeHint.textContent = btn.dataset.hint || '';
  });
  dom.modeBadge.textContent = `Mode: ${formatModeLabel(mode)}`;
  clearOverlay();

  try {
    const data = await requestJSON('/api/change_mode', { mode });
    if (!silent) {
      setStatus(`${formatModeLabel(mode)} active`, 'info');
      playFeedback(data.audio, `${formatModeLabel(mode)} mode activated`);
    }
    refreshHealth();
  } catch {
    setStatus('Mode updated locally', 'info');
  }
}

async function speakEntryText(text) {
  try {
    const data = await requestJSON('/api/speak', { text });
    playFeedback(data.audio, text);
  } catch {
    playFeedback(null, text);
  }
}

async function handleAssistantCommand(rawText) {
  const text = (rawText || '').trim();
  if (!text) {
    setStatus('Enter a command or text first', 'info');
    dom.assistantInput.focus();
    return;
  }

  const lower = text.toLowerCase();
  const matched = COMMAND_KEYWORDS.find(([keyword]) => lower.includes(keyword));
  if (matched) {
    await switchMode(matched[1]);
    setResult(`Switched to ${formatModeLabel(matched[1])} mode from command "${text}".`, 'success');
    return;
  }

  setStatus('Speaking…', 'info');
  try {
    const data = await requestJSON('/api/speak', { text });
    if (data.status === 'success') {
      setResult(`Spoken: ${text}`, 'success', data.audio);
      setStatus('Ready', 'success');
    } else {
      setResult(`Spoken locally: ${text}`, 'success');
    }
  } catch {
    setResult(`Spoken locally: ${text}`, 'success');
  }
}

function listenVoice() {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRec) {
    const recognition = new SpeechRec();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    setStatus('Listening (browser mic)…', 'info');

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      dom.assistantInput.value = transcript;
      handleAssistantCommand(transcript);
    };
    recognition.onerror = () => listenServerMic();
    recognition.start();
    return;
  }
  listenServerMic();
}

async function listenServerMic() {
  setStatus('Listening (server mic)…', 'info');
  try {
    const data = await requestJSON('/api/listen', {});
    if (data.command) {
      dom.assistantInput.value = data.command;
      if (data.mode) await switchMode(data.mode, true);
      setResult(`Voice command: "${data.command}"`, 'success', data.audio);
      setStatus('Command heard', 'success');
    } else {
      setStatus('No speech detected', 'info');
    }
  } catch {
    setStatus('Voice capture unavailable', 'error');
  }
}

function toggleAutoScan() {
  if (state.autoScanId) {
    clearInterval(state.autoScanId);
    state.autoScanId = null;
    dom.autoscanBtn.setAttribute('aria-pressed', 'false');
    dom.autoscanBtn.textContent = 'Auto-Scan: Off';
    setStatus('Auto-scan paused', 'info');
  } else {
    state.autoScanId = setInterval(analyzeCurrentFrame, 3000);
    dom.autoscanBtn.setAttribute('aria-pressed', 'true');
    dom.autoscanBtn.textContent = 'Auto-Scan: On';
    analyzeCurrentFrame();
  }
}

function applyTheme(index) {
  state.themeIndex = index % THEMES.length;
  const theme = THEMES[state.themeIndex];
  if (theme === 'light') {
    document.body.removeAttribute('data-theme');
  } else {
    document.body.setAttribute('data-theme', theme);
  }
  const labels = { light: 'Light', dark: 'Dark', contrast: 'High Contrast' };
  dom.themeToggle.textContent = `Theme: ${labels[theme]}`;
  localStorage.setItem(STORAGE_KEYS.theme, String(state.themeIndex));
}

async function refreshHealth() {
  const pills = dom.healthStrip.querySelectorAll('[data-health]');
  const setPill = (key, text, cls) => {
    const el = [...pills].find((p) => p.dataset.health === key);
    if (!el) return;
    el.textContent = text;
    el.className = `pill ${cls}`;
  };

  try {
    const payload = await requestJSON('/api/status');
    const info = payload.data;
    state.capabilities = info;
    setPill('server', 'Server: Online', 'ok');
    setPill('mic', `Mic: ${info.microphone_available ? 'Ready' : 'Off'}`, info.microphone_available ? 'ok' : 'warn');
    setPill('ai', `AI: ${info.gemini_available ? 'Ready' : 'No Key'}`, info.gemini_available ? 'ok' : 'warn');
    setPill('ocr', `OCR: ${info.ocr_available ? 'Ready' : 'No Binary'}`, info.ocr_available ? 'ok' : 'warn');
  } catch {
    setPill('server', 'Server: Offline', 'off');
  }
}

function copyToClipboard(text) {
  if (text && navigator.clipboard) {
    navigator.clipboard.writeText(text).then(() => setStatus('Copied to clipboard', 'success')).catch(() => {});
  }
}

function exportLogsJson() {
  if (!state.logs.length) return;
  const blob = new Blob([JSON.stringify(state.logs, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'sensory-steps-logs.json';
  link.click();
  URL.revokeObjectURL(url);
}

function handleClearLogsClick() {
  if (!state.logs.length) return;
  if (dom.clearLogsBtn.dataset.armed === 'true') {
    clearTimeout(state.clearConfirmTimer);
    dom.clearLogsBtn.dataset.armed = 'false';
    dom.clearLogsBtn.textContent = 'Clear All';
    state.logs = [];
    saveLogs();
    renderLogPage();
    return;
  }

  dom.clearLogsBtn.dataset.armed = 'true';
  dom.clearLogsBtn.textContent = 'Confirm Clear?';
  state.clearConfirmTimer = setTimeout(() => {
    dom.clearLogsBtn.dataset.armed = 'false';
    dom.clearLogsBtn.textContent = 'Clear All';
  }, 4000);
}

async function dispatchAction(action, sourceEl) {
  const actions = {
    analyze: () => analyzeCurrentFrame(),
    'toggle-autoscan': () => toggleAutoScan(),
    'use-webcam': () => initWebcam(),
    upload: () => dom.fileInput.click(),
    voice: () => listenVoice(),
    replay: () => playFeedback(state.lastAudio, state.lastText),
    copy: () => copyToClipboard(state.lastText),
    'open-logs': () => switchView('logs'),
    'open-workspace': () => switchView('workspace'),
    'export-logs': () => exportLogsJson(),
    'clear-logs': () => handleClearLogsClick(),
  };

  if (actions[action]) {
    await actions[action](sourceEl);
  }
}

function registerEvents() {
  document.addEventListener('click', (event) => {
    const modeBtn = event.target.closest('[data-mode]');
    if (modeBtn) return switchMode(modeBtn.dataset.mode);

    const demoBtn = event.target.closest('[data-demo]');
    if (demoBtn) {
      const mode = demoBtn.dataset.demo;
      switchMode(mode, true).then(() => {
        renderDemoScene(mode);
        analyzeCurrentFrame();
      });
      return;
    }

    const actionBtn = event.target.closest('[data-action]');
    if (actionBtn) dispatchAction(actionBtn.dataset.action, actionBtn);
  });

  dom.assistantForm.addEventListener('submit', (event) => {
    event.preventDefault();
    handleAssistantCommand(dom.assistantInput.value);
  });

  dom.fileInput.addEventListener('change', (event) => {
    if (event.target.files?.[0]) {
      loadImageFile(event.target.files[0]);
      event.target.value = '';
    }
  });

  ['dragenter', 'dragover'].forEach((evt) => {
    dom.viewport.addEventListener(evt, (e) => {
      e.preventDefault();
      dom.viewport.classList.add('drag-over');
    });
  });

  ['dragleave', 'drop'].forEach((evt) => {
    dom.viewport.addEventListener(evt, (e) => {
      e.preventDefault();
      dom.viewport.classList.remove('drag-over');
      if (evt === 'drop' && e.dataTransfer?.files?.[0]) {
        loadImageFile(e.dataTransfer.files[0]);
      }
    });
  });

  dom.logSearch.addEventListener('input', renderLogPage);
  dom.logModeFilter.addEventListener('change', renderLogPage);

  dom.audioToggle.addEventListener('click', () => {
    state.audioEnabled = !state.audioEnabled;
    dom.audioToggle.setAttribute('aria-pressed', String(state.audioEnabled));
    dom.audioToggle.textContent = `Audio: ${state.audioEnabled ? 'On' : 'Muted'}`;
  });

  dom.themeToggle.addEventListener('click', () => applyTheme(state.themeIndex + 1));

  dom.guideToggle.addEventListener('click', () => {
    const expanded = dom.guideToggle.getAttribute('aria-expanded') === 'true';
    dom.guideToggle.setAttribute('aria-expanded', String(!expanded));
    dom.guidePanel.hidden = expanded;
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.autoScanId) {
      toggleAutoScan();
    }
  });

  window.addEventListener('hashchange', () => {
    switchView(window.location.hash === '#logs' ? 'logs' : 'workspace');
  });

  document.addEventListener('keydown', (event) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    if (event.key === 'Escape' && state.view === 'logs') {
      switchView('workspace');
    } else if (event.key.toLowerCase() === 'l') {
      switchView(state.view === 'logs' ? 'workspace' : 'logs');
    } else if (state.view !== 'workspace') {
      return;
    } else if (event.key >= '1' && event.key <= '5') {
      switchMode(MODES[Number(event.key) - 1]);
    } else if (event.code === 'Space') {
      event.preventDefault();
      analyzeCurrentFrame();
    } else if (event.key.toLowerCase() === 'a') {
      toggleAutoScan();
    } else if (event.key.toLowerCase() === 't') {
      applyTheme(state.themeIndex + 1);
    }
  });
}

function init() {
  const savedTheme = Number(localStorage.getItem(STORAGE_KEYS.theme) || 0);
  applyTheme(Number.isNaN(savedTheme) ? 0 : savedTheme);
  updateLogBadge();
  registerEvents();
  initWebcam();
  refreshHealth();
  setInterval(refreshHealth, 8000);
  if (window.location.hash === '#logs') {
    switchView('logs');
  }
}

init();
