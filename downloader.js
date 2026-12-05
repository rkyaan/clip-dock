'use strict';

const { spawn } = require('node:child_process');
const { EventEmitter } = require('node:events');

const YTDLP_BIN = process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp';

const QUALITIES = {
  best: {
    label: 'Best (mp4)',
    args: ['-f', 'bv*+ba/b', '--merge-output-format', 'mp4'],
  },
  '1080': {
    label: '1080p max',
    args: ['-f', 'bv*[height<=1080]+ba/b[height<=1080]', '--merge-output-format', 'mp4'],
  },
  '720': {
    label: '720p max',
    args: ['-f', 'bv*[height<=720]+ba/b[height<=720]', '--merge-output-format', 'mp4'],
  },
  audio: {
    label: 'Audio only (mp3)',
    args: ['-x', '--audio-format', 'mp3', '--audio-quality', '0'],
  },
};

// Matches lines like:
//   [download]  62.1% of   45.67MiB at    4.21MiB/s ETA 00:12
//   [download] 100% of 45.67MiB in 00:10
//   [download]   3.4% of ~ 1.2GiB at 3.4MiB/s ETA 01:02 (frag 12/34)
const PROGRESS_RE =
  /^\[download\]\s+([\d.]+)%(?:\s+of\s+~?\s*([\d.]+\s*[KMGTP]?i?B))?(?:\s+at\s+([\d.]+\s*[KMGTP]?i?B\/s))?(?:\s+ETA\s+([\d:]+))?/i;

function stripAnsi(text) {
  return text.replace(/\x1b\[[0-9;]*m/g, '');
}

/**
 * Turn one line of yt-dlp output into a structured event, or null if it
 * carries nothing useful.
 */
function parseLine(rawLine) {
  const text = stripAnsi(rawLine).trim();
  if (!text) return null;

  const progress = text.match(PROGRESS_RE);
  if (progress) {
    return {
      type: 'progress',
      percent: Math.min(100, parseFloat(progress[1])),
      size: progress[2] || null,
      speed: progress[3] || null,
      eta: progress[4] || null,
    };
  }

  const merger = text.match(/^\[Merger\]\s+Merging formats into "(.+)"$/);
  if (merger) {
    return { type: 'status', stage: 'merging', file: merger[1], message: 'Merging with ffmpeg\u2026' };
  }

  const audio = text.match(/^\[ExtractAudio\]\s+Destination:\s+(.+)$/);
  if (audio) {
    return { type: 'status', stage: 'converting', file: audio[1], message: 'Converting to mp3\u2026' };
  }

  const dest = text.match(/^\[download\]\s+Destination:\s+(.+)$/);
  if (dest) {
    return { type: 'status', stage: 'downloading', file: dest[1], message: 'Downloading\u2026' };
  }

  if (/^\[download\]\s+.*has already been downloaded/i.test(text)) {
    return { type: 'status', stage: 'done', message: 'Already downloaded' };
  }

  if (/^ERROR:/i.test(text)) {
    return { type: 'error', message: text.replace(/^ERROR:\s*/i, '') };
  }

  if (/^WARNING:/i.test(text)) {
    return { type: 'warning', message: text.replace(/^WARNING:\s*/i, '') };
  }

  return { type: 'log', message: text };
}

/**
 * Start a download. Returns a handle with:
 *   handle.on('progress' | 'log', cb)
 *   handle.done        -> Promise<{ ok, file, code, error }>
 *   handle.cancel()
 */
function download({ url, folder, quality = 'best' }) {
  const chosen = QUALITIES[quality] || QUALITIES.best;

  const args = [
    '--newline',
    '--progress',
    '--no-color',
    '--no-playlist',
    '--no-mtime',
    '-P',
    folder,
    '-o',
    '%(title)s [%(id)s].%(ext)s',
    ...chosen.args,
    url,
  ];

  const emitter = new EventEmitter();
  const child = spawn(YTDLP_BIN, args, { windowsHide: true });

  let buffer = '';
  let lastFile = null;
  let settled = false;

  const handle = {
    on: (event, cb) => emitter.on(event, cb),
    cancel() {
      if (settled || !child.pid) return;
      if (process.platform === 'win32') {
        // Killing the parent alone leaves ffmpeg running as an orphan.
        spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
      } else {
        child.kill('SIGKILL');
      }
    },
  };

  handle.done = new Promise((resolve) => {
    const finish = (result) => {
      if (settled) return;
      settled = true;
      emitter.emit('exit', result);
      resolve(result);
    };

    const consume = (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const event = parseLine(line);
        if (!event) continue;

        if (event.file) lastFile = event.file;

        if (event.type === 'progress' || event.type === 'status') {
          emitter.emit('progress', { ...event, file: event.file || lastFile });
        } else if (event.type === 'error' || event.type === 'warning') {
          emitter.emit('log', `${event.type.toUpperCase()}: ${event.message}`);
        } else {
          emitter.emit('log', event.message);
        }
      }
    };

    child.stdout.on('data', consume);
    child.stderr.on('data', consume);

    child.on('error', (err) => {
      const message =
        err.code === 'ENOENT'
          ? 'yt-dlp was not found on your PATH. Install it with: winget install yt-dlp.yt-dlp'
          : err.message;
      emitter.emit('log', `ERROR: ${message}`);
      finish({ ok: false, error: message });
    });

    child.on('close', (code) => {
      finish({ ok: code === 0, code, file: lastFile });
    });
  });

  return handle;
}

module.exports = { download, parseLine, QUALITIES };
