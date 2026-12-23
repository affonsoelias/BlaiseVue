// BlaiseVue HMR & Development Server (zero-dependency Node.js native WebSocket + Backend Dev Proxy)
import http from 'http';
import net from 'net';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const PORT = parseInt(process.env.PORT || '8080', 10);
const WS_PORT = parseInt(process.env.WS_PORT || '8081', 10);
const ROOT_DIR = process.cwd();
let DIST_DIR = path.resolve(ROOT_DIR, 'dist');
let SRC_DIR = path.resolve(ROOT_DIR, 'src');

process.on('SIGINT', () => {
  process.exit(0);
});
process.on('SIGTERM', () => {
  process.exit(0);
});

if (!fs.existsSync(DIST_DIR) && fs.existsSync(path.resolve(ROOT_DIR, 'demo-app', 'dist'))) {
  DIST_DIR = path.resolve(ROOT_DIR, 'demo-app', 'dist');
  SRC_DIR = path.resolve(ROOT_DIR, 'demo-app', 'src');
}

const APP_BASE_DIR = path.dirname(DIST_DIR);

function readEnvPort(envPath, fallbackPort) {
  try {
    if (fs.existsSync(envPath)) {
      const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
      for (const line of lines) {
        const t = line.trim();
        if (!t || t.startsWith('#')) continue;
        const m = /^PORT\s*=\s*(\d+)/i.exec(t);
        if (m) return parseInt(m[1], 10);
      }
    }
  } catch { }
  return fallbackPort;
}

function resolveBackendProxyTarget() {
  const explicit = (process.env.BV_API_PROXY || '').trim();
  if (explicit) {
    try {
      const u = new URL(explicit);
      return {
        label: 'BV_API_PROXY',
        host: u.hostname || '127.0.0.1',
        port: parseInt(u.port || (u.protocol === 'https:' ? '443' : '80'), 10)
      };
    } catch { }
  }
  const zephyrDir = path.join(APP_BASE_DIR, 'server-zephyr');
  if (fs.existsSync(zephyrDir)) {
    return {
      label: 'Zephyr',
      host: '127.0.0.1',
      port: readEnvPort(path.join(zephyrDir, '.env'), 8091)
    };
  }
  const mormotDir = fs.existsSync(path.join(APP_BASE_DIR, 'server-mormot'))
    ? path.join(APP_BASE_DIR, 'server-mormot')
    : path.join(APP_BASE_DIR, 'server');
  if (fs.existsSync(mormotDir)) {
    return {
      label: 'mORMot',
      host: '127.0.0.1',
      port: readEnvPort(path.join(mormotDir, '.env'), 8090)
    };
  }
  return null;
}

const BACKEND_PROXY = resolveBackendProxyTarget();

function shouldProxyHttpPath(reqPath) {
  if (!BACKEND_PROXY) return false;
  if (
    reqPath === '/api' || reqPath.startsWith('/api/') ||
    reqPath === '/health' || reqPath.startsWith('/health/') ||
    reqPath === '/metrics' || reqPath === '/rpc' || reqPath.startsWith('/rpc/') ||
    reqPath === '/openapi.json' || reqPath === '/swagger' || reqPath.startsWith('/swagger/')
  ) {
    return true;
  }
  if ((reqPath === '/docs' || reqPath.startsWith('/docs/')) && !fs.existsSync(path.join(DIST_DIR, 'docs', 'index.html'))) {
    return true;
  }
  return false;
}

function forwardHttpToBackend(req, res) {
  const fwdHeaders = { ...req.headers };
  fwdHeaders['x-forwarded-host'] = req.headers.host || `127.0.0.1:${currentHttpPort}`;
  fwdHeaders['x-forwarded-proto'] = 'http';
  fwdHeaders['x-forwarded-for'] = req.socket?.remoteAddress || '127.0.0.1';

  const proxyReq = http.request({
    hostname: BACKEND_PROXY.host,
    port: BACKEND_PROXY.port,
    path: req.url,
    method: req.method,
    headers: fwdHeaders
  }, (proxyRes) => {
    res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
    proxyRes.pipe(res, { end: true });
  });

  proxyReq.on('error', (err) => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
    }
    res.end(JSON.stringify({
      error: `${BACKEND_PROXY.label} dev backend unreachable`,
      target: `http://${BACKEND_PROXY.host}:${BACKEND_PROXY.port}`,
      detail: err.message,
      hint: BACKEND_PROXY.label === 'Zephyr' ? 'Start backend in another terminal: bv zephyr run' : 'Start backend server'
    }));
  });

  req.pipe(proxyReq, { end: true });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm'
};

// 1. Static HTTP Server (+ Transparent Backend Dev Proxy for Zephyr / mORMot)
const server = http.createServer((req, res) => {
  const reqPath = (req.url || '/').split('?')[0];
  if (shouldProxyHttpPath(reqPath)) {
    forwardHttpToBackend(req, res);
    return;
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
      'Access-Control-Allow-Headers': '*'
    });
    res.end();
    return;
  }

  let decodedPath = reqPath;
  try {
    decodedPath = decodeURIComponent(reqPath);
  } catch {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }

  const lowerRaw = reqPath.toLowerCase();
  if (
    decodedPath.includes('\0') ||
    decodedPath.includes('\\') ||
    lowerRaw.includes('%2e%2e') ||
    lowerRaw.includes('%2e.') ||
    lowerRaw.includes('.%2e') ||
    lowerRaw.includes('%5c') ||
    lowerRaw.includes('%00')
  ) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  let safePath = decodedPath;
  if (safePath === '/' || safePath === '') safePath = '/index.html';
  const resolvedDist = path.resolve(DIST_DIR);
  const relPath = safePath.replace(/^\/+/, '');
  let filePath = path.resolve(resolvedDist, relPath);

  // Security check: enforce directory boundary with separator to prevent sibling-prefix bypasses
  if (filePath !== resolvedDist && !filePath.startsWith(resolvedDist + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  // If path is a directory, check for index.html inside it (e.g. /docs -> /docs/index.html)
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }

  // Fallback for SPA routing (only for path requests without file extensions)
  if (!fs.existsSync(filePath) && !path.extname(decodedPath)) {
    filePath = path.join(resolvedDist, 'index.html');
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    try {
      const realDist = fs.realpathSync(resolvedDist);
      const realFile = fs.realpathSync(filePath);
      if (realFile !== realDist && !realFile.startsWith(realDist + path.sep)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
    } catch {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    let content = fs.readFileSync(filePath);

    // Auto-inject HMR script in index.html during development
    if (ext === '.html') {
      let htmlStr = content.toString('utf8');
      if (!htmlStr.includes('__BV_HMR_CLIENT__')) {
        const hmrScript = `
        <script id="__BV_HMR_CLIENT__">
          (function() {
            if (window.__BV_CORE__ && window.__BV_CORE__.initHMR) {
              window.__BV_CORE__.initHMR(${currentWsPort});
            } else {
              try {
                let ws = new WebSocket('ws://' + window.location.hostname + ':${currentWsPort}');
                ws.onmessage = function(e) {
                  let d = JSON.parse(e.data);
                  if (d.type === 'reload') window.location.reload();
                  else if (d.type === 'patch' && window.__BV_CORE__ && window.__BV_CORE__.patchComponent) {
                    window.__BV_CORE__.patchComponent(d.component, d.options);
                  }
                };
              } catch(err) {}
            }
          })();
        </script>
        `;
        htmlStr = htmlStr.replace('</body>', hmrScript + '</body>');
        content = Buffer.from(htmlStr, 'utf8');
      }
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Access-Control-Allow-Origin': '*'
    });
    res.end(content);
  } else {
    // If a source map file was requested by browser devtools but is not present, return empty map instead of 404
    if (filePath.endsWith('.map')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ version: 3, sources: [], mappings: "" }));
      return;
    }
    res.writeHead(404);
    res.end('Not Found');
  }
});

server.on('upgrade', (req, clientSocket, head) => {
  if (!BACKEND_PROXY) {
    clientSocket.destroy();
    return;
  }
  const upSocket = net.connect(BACKEND_PROXY.port, BACKEND_PROXY.host, () => {
    let rawHdrs = `${req.method || 'GET'} ${req.url || '/'} HTTP/${req.httpVersion || '1.1'}\r\n`;
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      rawHdrs += `${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}\r\n`;
    }
    rawHdrs += '\r\n';
    upSocket.write(rawHdrs);
    if (head && head.length > 0) upSocket.write(head);
    clientSocket.pipe(upSocket);
    upSocket.pipe(clientSocket);
  });
  upSocket.on('error', () => { try { clientSocket.destroy(); } catch { } });
  clientSocket.on('error', () => { try { upSocket.destroy(); } catch { } });
});

let currentHttpPort = PORT;
let currentWsPort = WS_PORT;
let wss = null;

function startHttp(port) {
  server.removeAllListeners('error');
  server.removeAllListeners('listening');
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`\x1b[33m[!] HTTP Port ${port} is busy. Switching to port ${port + 1}...\x1b[0m`);
      startHttp(port + 1);
    } else {
      console.error(err);
      process.exit(1);
    }
  });
  server.listen(port, () => {
    currentHttpPort = port;
    console.log(`\x1b[32m🛡️  BlaiseVue Dev Server running at http://localhost:${port}/\x1b[0m`);
    if (BACKEND_PROXY) {
      console.log(`\x1b[35m🔗 ${BACKEND_PROXY.label} Dev Proxy active: /api/*, /health/*, /metrics, /ws -> http://${BACKEND_PROXY.host}:${BACKEND_PROXY.port}\x1b[0m`);
    }
    const nextWsPort = (port === PORT) ? WS_PORT : port + 1;
    startWs(nextWsPort);
  });
}

function encodeWsFrame(opcode, payloadBuf) {
  const len = payloadBuf.length;
  let header;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payloadBuf]);
}

function createNativeWsServer(port) {
  const clients = new Set();
  const wsHttp = http.createServer((req, res) => {
    res.writeHead(426, { 'Content-Type': 'text/plain' });
    res.end('Upgrade Required');
  });

  wsHttp.on('upgrade', (req, socket) => {
    const key = req.headers['sec-websocket-key'];
    if (!key) {
      socket.destroy();
      return;
    }
    const accept = crypto
      .createHash('sha1')
      .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
      .digest('base64');

    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
    );

    const client = {
      get readyState() { return (!socket.destroyed && socket.writable) ? 1 : 3; },
      send(data) {
        if (!socket.destroyed && socket.writable) {
          socket.write(encodeWsFrame(0x1, Buffer.from(String(data), 'utf8')));
        }
      },
      close() {
        try { socket.end(encodeWsFrame(0x8, Buffer.alloc(0))); } catch { }
      }
    };
    clients.add(client);

    socket.on('data', (buf) => {
      if (buf.length < 2) return;
      const opcode = buf[0] & 0x0f;
      if (opcode === 0x8) {
        clients.delete(client);
        try { socket.end(encodeWsFrame(0x8, Buffer.alloc(0))); } catch { }
      } else if (opcode === 0x9) {
        if (!socket.destroyed && socket.writable) {
          socket.write(encodeWsFrame(0xA, Buffer.alloc(0)));
        }
      }
    });
    socket.on('close', () => clients.delete(client));
    socket.on('error', () => {
      clients.delete(client);
      try { socket.destroy(); } catch { }
    });
  });

  wsHttp.clients = clients;
  wsHttp.listen(port);
  return wsHttp;
}

function startWs(port) {
  if (port === currentHttpPort) {
    startWs(port + 1);
    return;
  }
  try {
    const wsServer = createNativeWsServer(port);
    wsServer.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.log(`\x1b[33m[!] WebSocket Port ${port} is busy. Switching to port ${port + 1}...\x1b[0m`);
        try { wsServer.close(); } catch { }
        startWs(port + 1);
      } else {
        console.error(`[HMR WebSocket Error]`, err);
      }
    });
    wsServer.on('listening', () => {
      wss = wsServer;
      currentWsPort = port;
      console.log(`\x1b[36m⚡ HMR WebSocket service listening on port ${port}\x1b[0m`);
    });
  } catch (e) {
    startWs(port + 1);
  }
}

startHttp(PORT);

function broadcast(msg) {
  if (!wss) return;
  const data = JSON.stringify(msg);
  wss.clients.forEach(client => {
    if (client.readyState === 1) client.send(data);
  });
}

let isBuilding = false;
let debounceTimer = null;
function watchDir(dir) {
  if (!fs.existsSync(dir)) return;
  const onWatchEvent = (eventType, filename) => {
    if (!filename || filename.includes('node_modules') || filename.includes('dist') || filename.includes('generated')) return;

    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      console.log(`\x1b[33m[Watcher] File modified: ${filename}\x1b[0m`);
      const ext = path.extname(filename).toLowerCase();

      if (ext === '.bv') {
        const basename = path.basename(filename, '.bv');
        const tag = basename.toLowerCase();
        console.log(`\x1b[36m[HMR] Triggering recompilation for <${tag}>...\x1b[0m`);
        if (isBuilding) {
          console.log(`[HMR] Build already in progress, skipping duplicate trigger.`);
          return;
        }
        isBuilding = true;
        try {
          const isWindows = process.platform === 'win32';
          const binName = isWindows ? 'bv.exe' : 'bv';
          const selfDir = path.dirname(path.resolve(process.argv[1] || ROOT_DIR));
          const candidateExes = [
            path.resolve(selfDir, binName),
            path.resolve(ROOT_DIR, 'bin', binName),
            path.resolve(ROOT_DIR, binName),
            path.resolve(ROOT_DIR, '..', 'bin', binName),
            path.resolve(ROOT_DIR, '..', binName),
            path.resolve(ROOT_DIR, 'bin', 'bv.exe'),
            path.resolve(ROOT_DIR, 'bin', 'bv')
          ];
          const bvExe = candidateExes.find(p => fs.existsSync(p));
          const appDir = fs.existsSync(path.resolve(ROOT_DIR, 'demo-app')) ? path.resolve(ROOT_DIR, 'demo-app') : ROOT_DIR;
          if (bvExe) {
            execSync(`"${bvExe}" build`, { cwd: appDir, stdio: 'pipe' });
            console.log(`\x1b[32m[HMR] Dev build refreshed. Broadcasting update...\x1b[0m`);
            broadcast({ type: 'reload' });
          } else {
            broadcast({ type: 'reload' });
          }
        } catch (e) {
          console.error(`[HMR] Build error:`, e.message);
        } finally {
          isBuilding = false;
        }
      } else {
        broadcast({ type: 'reload' });
      }
    }, 200);
  };
  try {
    fs.watch(dir, { recursive: true }, onWatchEvent);
  } catch {
    try { fs.watch(dir, onWatchEvent); } catch { }
  }
}

watchDir(SRC_DIR);
if (fs.existsSync(path.resolve(ROOT_DIR, 'lib'))) {
  watchDir(path.resolve(ROOT_DIR, 'lib'));
}
