'use strict';

const $ = (id) => document.getElementById(id);

const urlInput = $('url');
const folderInput = $('folder');
const qualitySelect = $('quality');
const downloadBtn = $('download');
const cancelBtn = $('cancel');
const progressSection = $('progressSection');
const barFill = $('barFill');
const statusEl = $('status');
const logSection = $('logSection');
const logEl = $('log');
const toggleLogBtn = $('toggleLog');
const openFolderBtn = $('openFolder');
const browseBtn = $('browse');

let running = false;

function setRunning(value) {
  running = value;
  downloadBtn.disabled = value;
  downloadBtn.textContent = value ? 'Downloading\u2026' : 'Download';
  cancelBtn.hidden = !value;
  urlInput.disabled = value;
  qualitySelect.disabled = value;
  browseBtn.disabled = value;
}

function setProgress(percent) {
  const safe = Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0;
  barFill.style.width = `${safe}%`;
}

function setStatus(text, tone) {
  statusEl.textContent = text;
  statusEl.className = tone ? `status status--${tone}` : 'status';
}

function appendLog(line) {
  logEl.textContent += `${line}\n`;
  logEl.scrollTop = logEl.scrollHeight;
}

window.api.onProgress((data) => {
  progressSection.hidden = false;

  if (data.type === 'progress') {
    setProgress(data.percent);
    const parts = [`${data.percent.toFixed(1)}%`];
    if (data.speed) parts.push(data.speed);
    if (data.eta) parts.push(`ETA ${data.eta}`);
    setStatus(parts.join(' \u00b7 '));
    return;
  }

  if (data.type === 'status' && data.message) {
    if (data.stage === 'done') setProgress(100);
    setStatus(data.message);
  }
});

window.api.onLog(appendLog);

browseBtn.addEventListener('click', async () => {
  const picked = await window.api.pickFolder();
  if (picked) folderInput.value = picked;
});

toggleLogBtn.addEventListener('click', () => {
  logSection.hidden = !logSection.hidden;
  toggleLogBtn.textContent = logSection.hidden ? 'Show log' : 'Hide log';
});

openFolderBtn.addEventListener('click', () => {
  if (folderInput.value) window.api.openFolder(folderInput.value);
});

downloadBtn.addEventListener('click', async () => {
  const url = urlInput.value.trim();
  if (!url) {
    urlInput.focus();
    return;
  }

  setRunning(true);
  progressSection.hidden = false;
  logEl.textContent = '';
  setProgress(0);
  setStatus('Starting\u2026');

  let result;
  try {
    result = await window.api.start({
      url,
      folder: folderInput.value,
      quality: qualitySelect.value,
    });
  } catch (err) {
    result = { ok: false, error: err.message };
  }

  setRunning(false);

  if (result.ok) {
    setProgress(100);
    setStatus(result.file ? `Done \u2014 ${result.file}` : 'Done', 'ok');
  } else {
    setStatus(result.error || 'Download failed. Open the log for details.', 'error');
    logSection.hidden = false;
    toggleLogBtn.textContent = 'Hide log';
  }
});

cancelBtn.addEventListener('click', () => {
  window.api.cancel();
  setStatus('Cancelling\u2026');
});

urlInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !running) downloadBtn.click();
});

(async () => {
  folderInput.value = await window.api.defaultFolder();
})();
