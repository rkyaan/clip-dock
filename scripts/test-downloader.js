'use strict';

// Headless test for the download engine. Run it with:
//   node scripts/test-downloader.js [url]
// With no URL it only checks the output parser.

const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');
const { download, parseLine } = require('../downloader');

const samples = [
  '[download]  62.1% of   45.67MiB at    4.21MiB/s ETA 00:12',
  '[download] 100% of 45.67MiB in 00:10',
  '[download]   3.4% of ~ 1.2GiB at 3.4MiB/s ETA 01:02 (frag 12/34)',
  '[Merger] Merging formats into "C:\\x\\video.mp4"',
  '[ExtractAudio] Destination: C:\\x\\song.mp3',
  '[download] Destination: C:\\x\\video.f137.mp4',
  'ERROR: [youtube] abc: Video unavailable',
];

console.log('--- parser ---');
for (const line of samples) {
  console.log(JSON.stringify(parseLine(line)));
}

const url = process.argv[2];
if (!url) {
  console.log('\n(no URL supplied, parser checks only)');
  process.exit(0);
}

const folder = path.join(os.tmpdir(), 'ytdlp-gui-test');
fs.mkdirSync(folder, { recursive: true });

console.log('\n--- download ---');
console.log('folder:', folder);

const job = download({ url, folder, quality: 'best' });
let lastReported = -100;

job.on('progress', (p) => {
  if (p.type === 'progress') {
    if (p.percent - lastReported >= 20 || p.percent >= 100) {
      lastReported = p.percent;
      console.log(
        `progress ${p.percent.toFixed(1)}% ${p.speed || ''} ${p.eta ? `ETA ${p.eta}` : ''}`.trim()
      );
    }
  } else {
    console.log(`status: ${p.message}${p.file ? ` -> ${p.file}` : ''}`);
  }
});

job.on('log', (line) => console.log(`log: ${line}`));

job.done.then((result) => {
  console.log('\nresult:', JSON.stringify(result));
  process.exit(result.ok ? 0 : 1);
});
