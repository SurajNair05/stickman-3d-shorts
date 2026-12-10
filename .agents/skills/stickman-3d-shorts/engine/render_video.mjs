#!/usr/bin/env node
/**
 * Deterministic frame-by-frame Three.js + 2D Canvas renderer -> FFmpeg MP4 muxer.
 * Usage:
 *   node render_video.mjs --storyboard sb.json --captions audio.json --audio-wav mix.wav --out final.mp4 [--max-seconds 6]
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (k.startsWith('--')) {
      const key = k.slice(2);
      const val = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
      args[key] = val;
    }
  }
  return args;
}

function findBrowserExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Could not find Chrome or Edge executable. Set CHROME_PATH env var.');
}

function startStaticServer(rootDir) {
  const mime = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
  };
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const parsed = new URL(req.url || '/', `http://127.0.0.1`);
      const urlPath = parsed.pathname;
      if (urlPath === '/asset') {
        const assetPath = parsed.searchParams.get('path') || '';
        const resolved = path.resolve(assetPath);
        if (!assetPath || !fs.existsSync(resolved)) {
          res.writeHead(404);
          res.end('Asset not found');
          return;
        }
        const ext = path.extname(resolved).toLowerCase();
        const imgMime = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
        res.writeHead(200, { 'Content-Type': imgMime[ext] || 'application/octet-stream' });
        fs.createReadStream(resolved).pipe(res);
        return;
      }
      if (urlPath.startsWith('/assets/')) {
        const assetFile = path.resolve(__dirname, '..', urlPath.replace(/^\/+/, ''));
        if (!assetFile.startsWith(path.resolve(__dirname, '..', 'assets')) || !fs.existsSync(assetFile)) {
          res.writeHead(404);
          res.end('Asset not found');
          return;
        }
        const ext = path.extname(assetFile).toLowerCase();
        const aMime = { '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.wav': 'audio/wav', '.png': 'image/png', '.jpg': 'image/jpeg' };
        res.writeHead(200, { 'Content-Type': aMime[ext] || 'application/octet-stream' });
        fs.createReadStream(assetFile).pipe(res);
        return;
      }
      const rel = urlPath === '/' ? 'renderer.html' : urlPath.replace(/^\/+/, '');
      const fullPath = path.resolve(rootDir, rel);
      if (!fullPath.startsWith(path.resolve(rootDir)) || !fs.existsSync(fullPath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function main() {
  const args = parseArgs(process.argv);
  if (!args.storyboard || !args['audio-wav'] || !args.out) {
    console.error('Usage: node render_video.mjs --storyboard <sb.json> [--captions <audio.json>] --audio-wav <mix.wav> --out <out.mp4> [--fps 30]');
    process.exit(1);
  }

  const fps = Number(args.fps || 30);
  const maxSeconds = Number(args['max-seconds'] || 0);
  const skipAudit = args['skip-audit'] === 'true';
  const storyboard = JSON.parse(fs.readFileSync(args.storyboard, 'utf-8'));
  const captionsData = args.captions ? JSON.parse(fs.readFileSync(args.captions, 'utf-8')) : { captions: [] };
  const captions = captionsData.captions || storyboard.captions || [];

  // Always enforce zero banned non-diegetic HUD/crutch overlays & removed generic metaphor templates
  const BANNED_FX = new Set(['badge_tag', 'top_banner', 'hud_banner', 'hud_pill', 'text_pill', 'stamp_overlay', 'speed_lines', 'shockwave_shatter']);
  const BANNED_PROPS = new Set(['balance_scale', 'gear_cluster', 'domino_row', 'lever_fulcrum', 'signal_wave_display']);
  for (const s of (storyboard.shots || [])) {
    for (const fx of (s.fx || [])) {
      const k = String(typeof fx === 'string' ? fx : (fx.kind || '')).toLowerCase();
      if (BANNED_FX.has(k)) {
        console.error(`PRE-RENDER QA REJECTED: Banned non-diegetic fx '${k}' in ${s.id || '?'}.`);
        process.exit(1);
      }
    }
    for (const pr of (s.props || [])) {
      const pk = String(pr.kind || '').toLowerCase();
      if (BANNED_PROPS.has(pk)) {
        console.error(`PRE-RENDER QA REJECTED: Banned generic metaphor prop '${pk}' in ${s.id || '?'}. Build a bespoke 'analogy_object' or domain prop matching the script.`);
        process.exit(1);
      }
    }
  }

  // Enforce full pre-render audit via audit_storyboard.py before full renders
  if (!skipAudit && maxSeconds <= 0) {
    const auditScript = path.resolve(__dirname, '..', 'scripts', 'audit_storyboard.py');
    if (fs.existsSync(auditScript)) {
      const auditArgs = [auditScript, '--storyboard', path.resolve(args.storyboard)];
      if (args.captions) auditArgs.push('--audio-analysis', path.resolve(args.captions));
      const res = spawnSync('python', auditArgs, { encoding: 'utf-8' });
      if (res.stdout) process.stdout.write(res.stdout);
      if (res.stderr) process.stderr.write(res.stderr);
      if (res.status !== 0) {
        console.error('Aborting render due to Storyboard Pre-Render QA failure (fix violations or use --max-seconds for partial smoke test).');
        process.exit(res.status || 1);
      }
    }
  }

  const voDur = Number(captionsData.vo_duration || 0);
  const lastWordEnd = Number(captionsData.last_word_end_time || 0);
  const lastShotEnd = Math.max(...(storyboard.shots || []).map((s) => Number(s.end || 0)), 0);
  const duration = Math.max(
    voDur > 0 ? voDur + 0.6 : 0,
    lastWordEnd > 0 ? lastWordEnd + 0.6 : 0,
    lastShotEnd,
    Number(storyboard.duration || captionsData.duration || 10)
  );
  const renderDuration = maxSeconds > 0 ? Math.min(duration, maxSeconds) : duration;
  const totalFrames = Math.max(1, Math.ceil(renderDuration * fps));

  const outPath = path.resolve(args.out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const { server, port } = await startStaticServer(__dirname);
  const browserPath = findBrowserExecutable();
  const browser = await chromium.launch({
    executablePath: browserPath,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--disable-gpu-vsync',
      '--use-gl=angle',
      '--use-angle=d3d11',
    ],
  });

  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920, deviceScaleFactor: 1 } });
    page.on('pageerror', (err) => console.error('[Renderer pageerror]', err));
    await page.goto(`http://127.0.0.1:${port}/renderer.html`, { waitUntil: 'networkidle' });

    await page.evaluate(async ({ sb, caps }) => await window.initStoryboard(sb, caps), {
      sb: storyboard,
      caps: captions,
    });

    const ffmpegArgs = [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-r', String(fps),
      '-i', 'pipe:0',
      '-i', path.resolve(args['audio-wav']),
      '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p',
      '-preset', 'medium',
      '-crf', '18',
      '-c:a', 'aac',
      '-b:a', '192k',
      ...(maxSeconds > 0 ? ['-t', renderDuration.toFixed(3)] : []),
      '-shortest',
      '-movflags', '+faststart',
      outPath,
    ];

    const ff = spawn('ffmpeg', ffmpegArgs, { stdio: ['pipe', 'inherit', 'pipe'] });
    let ffStderr = '';
    ff.stderr.on('data', (d) => { ffStderr += d.toString(); });

    const stage = page.locator('#stage');
    const t0 = Date.now();
    for (let f = 0; f < totalFrames; f++) {
      const t = f / fps;
      await page.evaluate((timeSec) => window.renderAtTime(timeSec), t);
      const buf = await stage.screenshot({ type: 'jpeg', quality: 94 });
      if (!ff.stdin.write(buf)) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
      if (f % (fps * 5) === 0 || f === totalFrames - 1) {
        const pct = (((f + 1) / totalFrames) * 100).toFixed(0);
        const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
        console.log(`Rendered frame ${f + 1}/${totalFrames} (${pct}%) in ${elapsed}s`);
      }
    }

    ff.stdin.end();
    const exitCode = await new Promise((resolve) => ff.on('close', resolve));
    if (exitCode !== 0) {
      throw new Error(`ffmpeg exited with code ${exitCode}:\n${ffStderr}`);
    }
    console.log(`Done -> ${outPath}`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
