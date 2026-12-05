# Clip Dock

A small desktop front-end for [yt-dlp](https://github.com/yt-dlp/yt-dlp).

Unofficial project. Not affiliated with the yt-dlp or FFmpeg projects.

Paste a link, choose a quality, click Download.

## Requirements

`yt-dlp` and `ffmpeg` must be on your PATH. If you installed them with winget:

```powershell
winget install --id yt-dlp.yt-dlp -e
winget install --id Gyan.FFmpeg -e
```

ffmpeg is what merges high-quality video and audio into one file, so without it
many downloads will be limited to lower-quality formats.

yt-dlp also needs a JavaScript runtime for full YouTube support. If you use
Node.js, enable it once in `%APPDATA%\yt-dlp\config`:

```
--js-runtimes node
```

## Run from source

```powershell
npm install
npm start
```

## Build a standalone .exe

```powershell
npm run build
```

The result is `dist\clip-dock.exe` — a single portable file.

## How it is put together

| File | Role |
| --- | --- |
| `main.js` | Creates the window, wires up IPC, starts downloads |
| `preload.js` | The only bridge between the window and Node |
| `downloader.js` | Spawns yt-dlp and parses its progress output |
| `renderer/` | The actual UI — plain HTML, CSS and JS |

The window has no direct access to Node or the filesystem. Everything it can do
is listed explicitly in `preload.js` (`contextIsolation` is on, `nodeIntegration`
is off).

`downloader.js` is deliberately separate from the UI so it can be tested without
opening a window:

```powershell
node scripts/test-downloader.js
node scripts/test-downloader.js "https://example.com/video.mp4"
```

## Regenerating the icon

```powershell
python scripts/make-icon.py
```

Requires Pillow (`pip install pillow`).

## Credits

This app doesn't bundle yt-dlp or ffmpeg — it calls the copies you install.

- [yt-dlp](https://github.com/yt-dlp/yt-dlp) — downloads the media (Unlicense)
- [FFmpeg](https://ffmpeg.org) — merges video and audio (LGPL/GPL)
