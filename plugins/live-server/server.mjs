#!/usr/bin/env node
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const args = process.argv.slice(2);
const opts = {
  root: process.cwd(),
  openFile: '',
  port: 4200,
  host: 'localhost',
  open: true,
  reload: true,
};

for (let i = 0; i < args.length; i++) {
  const key = args[i];
  const val = args[i + 1];
  if (key === '--root' && val) opts.root = path.resolve(val), i++;
  else if (key === '--open-file' && val) opts.openFile = val, i++;
  else if (key === '--port' && val) opts.port = Number(val) || 4200, i++;
  else if (key === '--host' && val) opts.host = val, i++;
  else if (key === '--open' && val) opts.open = val !== 'false', i++;
  else if (key === '--reload' && val) opts.reload = val !== 'false', i++;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.cjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wasm': 'application/wasm',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

const RELOAD_SNIPPET = `<script>
(() => {
  const es = new EventSource('/__live_reload');
  es.onmessage = (e) => { if (e.data === 'reload') location.reload(); };
  es.onerror = () => setTimeout(() => location.reload(), 1500);
})();
</script>`;

const clients = new Set();

function injectReload(html) {
  if (!opts.reload) return html;
  const idx = html.lastIndexOf('</body>');
  if (idx !== -1) return html.slice(0, idx) + RELOAD_SNIPPET + html.slice(idx);
  return html + RELOAD_SNIPPET;
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function renderDirectory(urlPath, dirPath) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith('.'))
    .sort((a, b) => (b.isDirectory() - a.isDirectory()) || a.name.localeCompare(b.name));
  const base = urlPath.endsWith('/') ? urlPath : urlPath + '/';
  const items = [];
  if (base !== '/') {
    items.push(`<li><a href="${encodeURI(path.posix.dirname(base.slice(0, -1)))}/">../</a></li>`);
  }
  for (const entry of entries) {
    const slash = entry.isDirectory() ? '/' : '';
    const href = encodeURI(base + entry.name + slash);
    items.push(`<li><a href="${href}">${escapeHtml(entry.name + slash)}</a></li>`);
  }
  return injectReload(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Index of ${escapeHtml(base)}</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 780px; margin: 2rem auto; padding: 0 1rem; color: #222; }
    h1 { font-size: 1.25rem; border-bottom: 1px solid #e5e7eb; padding-bottom: 0.5rem; }
    ul { list-style: none; padding: 0; line-height: 1.9; }
    a { color: #2563eb; text-decoration: none; }
    a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <h1>Index of ${escapeHtml(base)}</h1>
  <ul>${items.join('\n')}</ul>
</body>
</html>`);
}

function openBrowser(url) {
  if (process.platform === 'win32') {
    spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
  } else if (process.platform === 'darwin') {
    spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
  } else {
    spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
  }
}

let allowedHosts = new Set();

function buildAllowedHosts(port, boundAddress) {
  const hosts = new Set();
  const add = (h) => {
    const formatted = h.includes(':') && !h.startsWith('[') ? `[${h}]` : h;
    const lower = formatted.toLowerCase();
    hosts.add(`${lower}:${port}`);
    if (port === 80) hosts.add(lower);
  };
  const h = opts.host.toLowerCase();
  if (h === '0.0.0.0' || h === '::') {
    add('localhost');
    add('127.0.0.1');
    add('::1');
    for (const infos of Object.values(os.networkInterfaces())) {
      for (const info of infos || []) {
        if (info.address) add(info.address);
      }
    }
  } else {
    add(opts.host);
    if (boundAddress) add(boundAddress);
    if (h === 'localhost') {
      add('127.0.0.1');
      add('::1');
    }
  }
  return hosts;
}

const server = http.createServer((req, res) => {
  const hostHeader = (req.headers.host || '').toLowerCase();
  if (!allowedHosts.has(hostHeader)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  const rawUrl = (req.url || '/').split('?')[0];

  if (opts.reload && rawUrl === '/__live_reload') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-store',
      'Connection': 'keep-alive',
    });
    res.write(': connected\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(rawUrl);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  const targetPath = path.resolve(opts.root, '.' + pathname);
  const rel = path.relative(opts.root, targetPath);
  const segments = rel ? rel.split(/[\\/]+/) : [];
  if (rel.startsWith('..') || path.isAbsolute(rel) || segments.some((seg) => seg.startsWith('.'))) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  let stat;
  try {
    stat = fs.statSync(targetPath);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found: ' + pathname);
    return;
  }

  let filePath = targetPath;
  if (stat.isDirectory()) {
    const indexHtml = path.join(targetPath, 'index.html');
    let hasIndex = false;
    try {
      hasIndex = fs.statSync(indexHtml).isFile();
    } catch {}
    if (hasIndex) {
      filePath = indexHtml;
    } else {
      let body;
      try {
        body = renderDirectory(pathname, targetPath);
      } catch (err) {
        const code = err && (err.code === 'EACCES' || err.code === 'EPERM') ? 403 : 500;
        res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(code === 403 ? 'Forbidden' : 'Internal Server Error');
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(body);
      return;
    }
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME[ext] || 'application/octet-stream';

  if (ext === '.html' || ext === '.htm') {
    fs.readFile(filePath, 'utf8', (err, data) => {
      if (err) {
        const code = err.code === 'EACCES' || err.code === 'EPERM' ? 403 : 500;
        res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(code === 403 ? 'Forbidden' : 'Internal Server Error');
        return;
      }
      res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': 'no-store',
      });
      res.end(injectReload(data));
    });
    return;
  }

  const stream = fs.createReadStream(filePath);
  stream.on('open', () => {
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-store',
    });
    stream.pipe(res);
  });
  stream.on('error', (err) => {
    if (!res.headersSent) {
      const code = err && (err.code === 'EACCES' || err.code === 'EPERM') ? 403 : 500;
      res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(code === 403 ? 'Forbidden' : 'Internal Server Error');
    } else {
      res.end();
    }
  });
});

let watcher = null;
let reloadTimer = null;

function startWatcher() {
  if (!opts.reload) return;
  try {
    watcher = fs.watch(opts.root, { recursive: true }, (_event, filename) => {
      if (!filename) return;
      const normalized = filename.replace(/\\/g, '/');
      if (normalized.startsWith('.git/') || normalized.includes('/.git/') || normalized.includes('node_modules/')) {
        return;
      }
      clearTimeout(reloadTimer);
      reloadTimer = setTimeout(() => {
        console.log(`[live-server] changed: ${filename} -> reloading ${clients.size} client(s)`);
        for (const client of clients) {
          client.write('data: reload\n\n');
        }
      }, 120);
    });
    watcher.on('error', (err) => {
      console.warn(`[live-server] file watch error: ${err.message}`);
      try { watcher.close(); } catch {}
      watcher = null;
    });
  } catch (err) {
    console.warn(`[live-server] file watch disabled: ${err.message}`);
  }
}

server.once('listening', () => {
  const addr = server.address();
  const activePort = typeof addr === 'object' && addr ? addr.port : opts.port;
  const boundAddress = typeof addr === 'object' && addr ? addr.address : '';
  allowedHosts = buildAllowedHosts(activePort, boundAddress);

  const displayHost = opts.host === '0.0.0.0' || opts.host === '::' ? 'localhost' : opts.host;
  const formattedHost = displayHost.includes(':') && !displayHost.startsWith('[') ? `[${displayHost}]` : displayHost;
  const suffix = opts.openFile ? '/' + encodeURIComponent(opts.openFile) : '/';
  const url = `http://${formattedHost}:${activePort}${suffix}`;
  if (activePort !== opts.port) {
    console.log(`[live-server] Port ${opts.port} is in use, switched to ${activePort}`);
  }
  console.log(`[live-server] Serving: ${opts.root}`);
  console.log(`[live-server] Local:   ${url}`);
  console.log(`[live-server] Reload:  ${opts.reload ? 'ON' : 'OFF'} (Ctrl+C to stop)`);
  startWatcher();
  if (opts.open) openBrowser(url);
});

function probePort(port, host) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host });
    const done = (inUse) => {
      socket.setTimeout(0);
      socket.destroy();
      resolve(inUse);
    };
    socket.setTimeout(300, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });
}

async function isPortInUse(port) {
  const h = opts.host.toLowerCase();
  const hosts = h === 'localhost' || h === '0.0.0.0' || h === '::'
    ? ['127.0.0.1', '::1']
    : [opts.host];
  const results = await Promise.all(hosts.map((host) => probePort(port, host)));
  return results.some(Boolean);
}

async function listenWithFallback(port, attemptsLeft = 50) {
  const nextPort = () => (port > 0 && port < 65535 && attemptsLeft > 0 ? port + 1 : 0);

  if (port > 0 && await isPortInUse(port)) {
    listenWithFallback(nextPort(), attemptsLeft - 1);
    return;
  }

  const onError = (err) => {
    server.off('listening', onListening);
    const retryable = err.code === 'EADDRINUSE' || (err.code === 'EACCES' && port >= 1024);
    if (retryable && port > 0) {
      listenWithFallback(nextPort(), attemptsLeft - 1);
    } else {
      console.error(`[live-server] failed to start: ${err.message}`);
      process.exit(1);
    }
  };

  const onListening = () => {
    server.off('error', onError);
  };

  server.once('error', onError);
  server.once('listening', onListening);
  server.listen(port, opts.host);
}

function shutdown() {
  clearTimeout(reloadTimer);
  if (watcher) watcher.close();
  for (const client of clients) client.end();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 300).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

listenWithFallback(opts.port);
