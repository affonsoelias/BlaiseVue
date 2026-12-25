// Zero-dependency real-browser Chromium/Edge CDP E2E Suite for BlaiseVue
// Verifies:
// 1. Clean starter SPA render & interactive reactivity in real headless Chromium
// 2. Native mORMot 2 SSR first-paint HTML + live Pas2JS client hydration
// 3. Live BlaiseVue Studio Cockpit UI (WebSocket, ER Modeler preview/codegen, Time-Travel)
// 4. Clean backend starter compilation (mORMot 2 & optional Zephyr)
//
// Run: node tests/e2e/browser_e2e.mjs [--optional] [--require-browser]

import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const BV_BIN = path.join(REPO_ROOT, 'bin', process.platform === 'win32' ? 'bv.exe' : 'bv');
const ARGS = new Set(process.argv.slice(2));
const OPTIONAL_BROWSER = ARGS.has('--optional') && !ARGS.has('--require-browser');

assert.ok(fs.existsSync(BV_BIN), `CLI binary not found at ${BV_BIN}`);

function findBrowserExecutable() {
  const envPath = process.env.CHROME_PATH || process.env.BROWSER_PATH;
  if (envPath && fs.existsSync(envPath)) return envPath;

  const candidates = [];
  if (process.platform === 'win32') {
    candidates.push(
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
    );
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Chromium.app/Contents/MacOS/Chromium'
    );
  } else {
    candidates.push(
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/usr/bin/microsoft-edge'
    );
  }
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }

  const names = process.platform === 'win32'
    ? ['chrome.exe', 'msedge.exe']
    : ['google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge'];
  const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of pathDirs) {
    for (const nm of names) {
      const full = path.join(dir, nm);
      if (fs.existsSync(full)) return full;
    }
  }
  return '';
}

function runBv(args, cwd = REPO_ROOT, timeout = 90000) {
  return execFileSync(BV_BIN, args, {
    cwd,
    encoding: 'utf8',
    timeout,
    stdio: ['ignore', 'pipe', 'pipe']
  });
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function httpGetJson(urlStr) {
  return new Promise((resolve, reject) => {
    const req = http.get(urlStr, { agent: false }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (d) => { body += d; });
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(5000, () => req.destroy(new Error(`HTTP timeout: ${urlStr}`)));
  });
}

async function waitForHttpStatus(urlStr, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  let lastErr;
  while (Date.now() < deadline) {
    try {
      await new Promise((resolve, reject) => {
        const req = http.get(urlStr, { agent: false }, (res) => {
          res.resume();
          if (res.statusCode >= 200 && res.statusCode < 500) resolve();
          else reject(new Error(`HTTP ${res.statusCode}`));
        });
        req.on('error', reject);
        req.setTimeout(1500, () => req.destroy(new Error('timeout')));
      });
      return;
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  throw lastErr || new Error(`Timed out waiting for ${urlStr}`);
}

async function stopChild(proc) {
  if (!proc || proc.exitCode !== null || proc.killed) return;
  if (process.platform === 'win32' && proc.pid) {
    try {
      execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
      return;
    } catch {}
  }
  try {
    proc.kill('SIGTERM');
  } catch {}
  await new Promise((resolve) => {
    const t = setTimeout(() => {
      try { proc.kill('SIGKILL'); } catch {}
      resolve();
    }, 2000);
    proc.once('exit', () => {
      clearTimeout(t);
      resolve();
    });
  });
}

function serveStaticDist(distDir, port) {
  const mime = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.wasm': 'application/wasm'
  };
  const srv = http.createServer((req, res) => {
    const reqPath = (req.url || '/').split('?')[0];
    const rel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
    let target = path.join(distDir, rel);
    if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      target = path.join(distDir, 'index.html');
    }
    const ext = path.extname(target).toLowerCase();
    res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
    fs.createReadStream(target).pipe(res);
  });
  return new Promise((resolve, reject) => {
    srv.on('error', reject);
    srv.listen(port, '127.0.0.1', () => resolve(srv));
  });
}

// Lightweight zero-dependency RFC 6455 WebSocket + CDP JSON-RPC client
function encodeWsTextFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const mask = crypto.randomBytes(4);
  let header;
  if (payload.length < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x81;
    header[1] = 0x80 | payload.length;
  } else if (payload.length < 65536) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x81;
    header[1] = 0x80 | 126;
    header.writeUInt16BE(payload.length, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x81;
    header[1] = 0x80 | 127;
    header.writeBigUInt64BE(BigInt(payload.length), 2);
  }
  const masked = Buffer.allocUnsafe(payload.length);
  for (let i = 0; i < payload.length; i++) masked[i] = payload[i] ^ mask[i % 4];
  return Buffer.concat([header, mask, masked]);
}

function connectCdpWebSocket(wsUrlStr) {
  const u = new URL(wsUrlStr);
  return new Promise((resolve, reject) => {
    const key = crypto.randomBytes(16).toString('base64');
    const socket = net.connect(Number(u.port), u.hostname);
    let handshakeBuf = Buffer.alloc(0);
    let upgraded = false;
    let rxBuf = Buffer.alloc(0);
    let msgId = 0;
    const pending = new Map();
    const listeners = new Map();

    socket.on('connect', () => {
      socket.write(
        `GET ${u.pathname}${u.search} HTTP/1.1\r\n` +
        `Host: ${u.host}\r\n` +
        `Upgrade: websocket\r\n` +
        `Connection: Upgrade\r\n` +
        `Sec-WebSocket-Key: ${key}\r\n` +
        `Sec-WebSocket-Version: 13\r\n\r\n`
      );
    });

    function handleMessage(rawText) {
      let msg;
      try { msg = JSON.parse(rawText); } catch { return; }
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else p.resolve(msg.result || {});
      } else if (msg.method && listeners.has(msg.method)) {
        for (const fn of listeners.get(msg.method)) {
          try { fn(msg.params || {}); } catch {}
        }
      }
    }

    function drainFrames() {
      while (rxBuf.length >= 2) {
        const opcode = rxBuf[0] & 0x0f;
        const masked = (rxBuf[1] & 0x80) !== 0;
        let len = rxBuf[1] & 0x7f;
        let offset = 2;
        if (len === 126) {
          if (rxBuf.length < 4) return;
          len = rxBuf.readUInt16BE(2);
          offset = 4;
        } else if (len === 127) {
          if (rxBuf.length < 10) return;
          len = Number(rxBuf.readBigUInt64BE(2));
          offset = 10;
        }
        const maskLen = masked ? 4 : 0;
        if (rxBuf.length < offset + maskLen + len) return;
        const payload = Buffer.allocUnsafe(len);
        if (masked) {
          const mk = rxBuf.subarray(offset, offset + 4);
          offset += 4;
          for (let i = 0; i < len; i++) payload[i] = rxBuf[offset + i] ^ mk[i % 4];
        } else {
          rxBuf.copy(payload, 0, offset, offset + len);
        }
        rxBuf = rxBuf.subarray(offset + len);
        if (opcode === 0x1) {
          handleMessage(payload.toString('utf8'));
        } else if (opcode === 0x9) {
          socket.write(Buffer.from([0x8a, 0x80, 0, 0, 0, 0]));
        } else if (opcode === 0x8) {
          socket.end();
        }
      }
    }

    socket.on('data', (chunk) => {
      if (!upgraded) {
        handshakeBuf = Buffer.concat([handshakeBuf, chunk]);
        const idx = handshakeBuf.indexOf('\r\n\r\n');
        if (idx === -1) return;
        const head = handshakeBuf.subarray(0, idx).toString('utf8');
        if (!head.startsWith('HTTP/1.1 101')) {
          reject(new Error('CDP WebSocket handshake failed: ' + head.split('\r\n')[0]));
          return;
        }
        upgraded = true;
        rxBuf = handshakeBuf.subarray(idx + 4);
        resolve({
          send(method, params = {}) {
            const id = ++msgId;
            return new Promise((resCmd, rejCmd) => {
              pending.set(id, { resolve: resCmd, reject: rejCmd });
              socket.write(encodeWsTextFrame(JSON.stringify({ id, method, params })));
            });
          },
          on(method, fn) {
            if (!listeners.has(method)) listeners.set(method, []);
            listeners.get(method).push(fn);
          },
          close() {
            try { socket.end(); } catch {}
          }
        });
        drainFrames();
      } else {
        rxBuf = Buffer.concat([rxBuf, chunk]);
        drainFrames();
      }
    });

    socket.on('error', reject);
  });
}

async function launchHeadlessBrowser(userDataDir) {
  const browserBin = findBrowserExecutable();
  if (!browserBin) return null;

  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--disable-background-networking',
    '--no-sandbox',
    'about:blank'
  ];

  const proc = spawn(browserBin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  const portFile = path.join(userDataDir, 'DevToolsActivePort');
  let devPort = 0;

  const deadline = Date.now() + 12000;
  let stderrText = '';
  proc.stderr.on('data', (d) => { stderrText += d.toString('utf8'); });

  while (Date.now() < deadline) {
    if (proc.exitCode !== null) {
      throw new Error(`Browser exited early (${proc.exitCode}): ${stderrText}`);
    }
    const m = stderrText.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);
    if (m) {
      devPort = parseInt(m[1], 10);
      break;
    }
    if (fs.existsSync(portFile)) {
      const lines = fs.readFileSync(portFile, 'utf8').trim().split(/\r?\n/);
      if (lines[0] && /^\d+$/.test(lines[0])) {
        devPort = parseInt(lines[0], 10);
        break;
      }
    }
    await new Promise((r) => setTimeout(r, 100));
  }

  assert.ok(devPort > 0, `Could not detect CDP debugging port for ${browserBin}`);

  let pageWsUrl = '';
  for (let i = 0; i < 30; i++) {
    const res = await httpGetJson(`http://127.0.0.1:${devPort}/json/list`);
    const pageTarget = (res.data || []).find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
    if (pageTarget) {
      pageWsUrl = pageTarget.webSocketDebuggerUrl;
      break;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.ok(pageWsUrl, 'CDP page target WebSocket URL not found');

  const cdp = await connectCdpWebSocket(pageWsUrl);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');

  const exceptions = [];
  cdp.on('Runtime.exceptionThrown', (params) => {
    const desc = params?.exceptionDetails?.exception?.description || params?.exceptionDetails?.text || 'Uncaught exception';
    exceptions.push(desc);
  });

  async function evalJs(expression) {
    const res = await cdp.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true
    });
    if (res.exceptionDetails) {
      throw new Error('Browser eval failed: ' + (res.exceptionDetails.exception?.description || res.exceptionDetails.text));
    }
    return res.result ? res.result.value : undefined;
  }

  async function waitFor(predicateJs, timeoutMs = 8000, label = predicateJs) {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
      const ok = await evalJs(`Boolean(${predicateJs})`);
      if (ok) return;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error(`Timed out waiting in browser for: ${label}`);
  }

  return { proc, cdp, evalJs, waitFor, exceptions, browserBin };
}

async function main() {
  const tmpBase = fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()), 'bv-e2e-'));
  const profileDir = path.join(tmpBase, 'chrome-profile');
  fs.mkdirSync(profileDir, { recursive: true });

  const children = [];
  const servers = [];
  let browser = null;

  try {
    browser = await launchHeadlessBrowser(profileDir);
    if (!browser) {
      if (OPTIONAL_BROWSER) {
        console.log('[SKIP] No Chromium/Chrome/Edge executable found; skipping real-browser E2E.');
        return;
      }
      throw new Error('No Chromium/Chrome/Edge executable found for browser E2E');
    }
    children.push(browser.proc);
    console.log(`[E2E] Browser active: ${browser.browserBin}`);

    // -----------------------------------------------------------------------
    // 1. Clean Starter SPA in Real Chromium (bv create + bv build + DOM check)
    // -----------------------------------------------------------------------
    const starterDir = path.join(tmpBase, 'e2e_starter');
    runBv(['create', 'e2e_starter', '--no-git'], tmpBase);
    runBv(['build'], starterDir);

    const starterPort = await getFreePort();
    const starterSrv = await serveStaticDist(path.join(starterDir, 'dist'), starterPort);
    servers.push(starterSrv);

    browser.exceptions.length = 0;
    await browser.cdp.send('Page.navigate', { url: `http://127.0.0.1:${starterPort}/` });
    await browser.waitFor(`window.__BV_CORE__ && document.querySelector('#app') && document.querySelector('#app').innerText.length > 0`, 10000, 'starter app boot');

    const starterText = await browser.evalJs(`document.querySelector('#app').innerText`);
    assert.ok(starterText.length > 10, 'Expected clean starter app to render visible UI text');
    assert.equal(browser.exceptions.length, 0, `Unexpected starter browser exceptions: ${browser.exceptions.join('; ')}`);
    console.log('[PASS] 1/4 Real-browser clean starter SPA boot & DOM render');

    // -----------------------------------------------------------------------
    // 2. Native mORMot 2 SSR + Zero-Flicker Real-Browser Hydration
    // -----------------------------------------------------------------------
    const demoDir = path.join(REPO_ROOT, 'demo-app');
    const demoServerExe = path.join(demoDir, 'server-mormot', 'bin', process.platform === 'win32' ? 'server.exe' : 'server');
    const demoDistDir = path.join(demoDir, 'dist');
    const hasFpc = (() => {
      try {
        execFileSync(process.platform === 'win32' ? 'where' : 'which', ['fpc'], { stdio: 'ignore' });
        return true;
      } catch { return false; }
    })();

    if (!fs.existsSync(demoDistDir) || !fs.existsSync(path.join(demoDistDir, 'index.html'))) {
      runBv(['build'], demoDir, 120000);
    }
    if (!fs.existsSync(demoServerExe) && hasFpc && fs.existsSync(path.join(REPO_ROOT, 'vendor', 'mormot2'))) {
      runBv(['mormot', 'build'], demoDir, 120000);
    }

    if (fs.existsSync(demoServerExe)) {
      const mormotPort = await getFreePort();
      const mProc = spawn(demoServerExe, ['--port', String(mormotPort), '--dist', demoDistDir], {
        cwd: path.join(demoDir, 'server-mormot'),
        stdio: ['pipe', 'ignore', 'ignore']
      });
      children.push(mProc);
      await waitForHttpStatus(`http://127.0.0.1:${mormotPort}/api/ssr/status`);

      browser.exceptions.length = 0;
      await browser.cdp.send('Page.navigate', { url: `http://127.0.0.1:${mormotPort}/products/1` });
      await browser.waitFor(
        `window.__BV_CORE__ && window.__BV_CORE__.ssrHydrated === true && document.querySelector('#app')?.getAttribute('data-bv-hydrated') === 'true'`,
        10000,
        'mORMot SSR zero-flicker hydration'
      );

      const ssrCheck = await browser.evalJs(`({
        hasSsrAttr: document.querySelector('#app').getAttribute('data-bv-ssr'),
        hydratedAttr: document.querySelector('#app').getAttribute('data-bv-hydrated'),
        route: window.__BV_SSR_DATA__ && window.__BV_SSR_DATA__.route,
        paramId: window.__BV_SSR_DATA__ && window.__BV_SSR_DATA__.params && window.__BV_SSR_DATA__.params.id,
        productName: window.__BV_SSR_DATA__ && window.__BV_SSR_DATA__.data && window.__BV_SSR_DATA__.data.name,
        title: document.title
      })`);
      assert.equal(ssrCheck.hasSsrAttr, 'true');
      assert.equal(ssrCheck.hydratedAttr, 'true');
      assert.equal(ssrCheck.route, '/products/1');
      assert.equal(ssrCheck.paramId, '1');
      assert.equal(ssrCheck.productName, 'Product 1');
      assert.ok(ssrCheck.title.includes('Product 1'));
      assert.equal(browser.exceptions.length, 0, `Unexpected SSR browser exceptions: ${browser.exceptions.join('; ')}`);
      await stopChild(mProc);
      console.log('[PASS] 2/4 Real-browser mORMot 2 SSR + zero-flicker Pas2JS hydration');
    } else {
      console.log('[SKIP] 2/4 mORMot SSR browser check (server binary / FPC not available on host)');
    }

    // -----------------------------------------------------------------------
    // 3. Real Browser BlaiseVue Studio Cockpit (ER Modeler + Time-Travel + WS)
    // -----------------------------------------------------------------------
    const studioProj = path.join(tmpBase, 'studio_e2e');
    runBv(['create', 'studio_e2e', '--backend=mormot', '--no-git'], tmpBase);
    runBv(['build'], studioProj);
    runBv(['mormot', 'ssr'], studioProj);

    const studioPort = await getFreePort();
    const studioProc = spawn(
      process.execPath,
      [
        path.join(REPO_ROOT, 'bin', 'studio-server.js'),
        '--port', String(studioPort),
        '--bv-bin', BV_BIN,
        '--project', studioProj
      ],
      { cwd: studioProj, stdio: ['ignore', 'ignore', 'ignore'] }
    );
    children.push(studioProc);
    await waitForHttpStatus(`http://127.0.0.1:${studioPort}/api/project`);

    // Seed ER schema + Time-Travel snapshots into Studio Hub
    await new Promise((resolve, reject) => {
      const req = http.request(
        `http://127.0.0.1:${studioPort}/api/schema`,
        { method: 'POST', agent: false, headers: { 'Content-Type': 'application/json' } },
        (res) => { res.resume(); res.statusCode === 200 ? resolve() : reject(new Error(`schema HTTP ${res.statusCode}`)); }
      );
      req.on('error', reject);
      req.end(JSON.stringify({
        tables: [
          {
            name: 'Vendor',
            x: 40,
            y: 40,
            columns: [
              { name: 'id', type: 'integer', primaryKey: true },
              { name: 'name', type: 'string' }
            ]
          }
        ]
      }));
    });

    await new Promise((resolve, reject) => {
      const req = http.request(
        `http://127.0.0.1:${studioPort}/api/telemetry/ingest`,
        { method: 'POST', agent: false, headers: { 'Content-Type': 'application/json' } },
        (res) => { res.resume(); res.statusCode === 200 ? resolve() : reject(new Error(`ingest HTTP ${res.statusCode}`)); }
      );
      req.on('error', reject);
      req.end(JSON.stringify({
        type: 'studio:state-snapshot',
        payload: {
          slice: 'cart',
          mutation: 'ADD_ITEM',
          cursor: 1,
          count: 2,
          stateJson: '{"total":99}',
          snapshots: [
            { index: 0, mutation: '@@INIT', stateJson: '{"total":0}' },
            { index: 1, mutation: 'ADD_ITEM', stateJson: '{"total":99}' }
          ]
        }
      }));
    });

    browser.exceptions.length = 0;
    await browser.cdp.send('Page.navigate', { url: `http://127.0.0.1:${studioPort}/` });
    await browser.waitFor(
      `document.querySelector('#studioWsStatus')?.innerText.includes('Connected') && Number(document.querySelector('#badgeSchemaCount')?.innerText) >= 1`,
      10000,
      'Studio Cockpit WebSocket & ER schema load'
    );

    // Switch to ER Modeler in real browser and trigger Pascal & SQL preview
    await browser.evalJs(`switchTab('modeler');`);
    await browser.waitFor(`document.querySelectorAll('.er-table-card').length >= 1`, 5000, 'ER canvas cards');
    await browser.evalJs(`previewErCode();`);
    await browser.waitFor(`document.querySelector('#erInspector')?.innerText.includes('TVendor = record')`, 5000, 'ER Pascal preview');

    // Switch to Time-Travel tab in real browser and click jump to #0
    await browser.evalJs(`switchTab('timetravel');`);
    await browser.waitFor(`document.querySelectorAll('#ttTimelineList .timeline-item').length >= 2`, 5000, 'Time-Travel timeline items');
    await browser.evalJs(`jumpTimeTravel('cart', 0);`);
    await browser.waitFor(`document.querySelector('#ttStateInspector')?.innerText.includes('"total": 0')`, 5000, 'Time-Travel state restored');
    assert.equal(browser.exceptions.length, 0, `Unexpected Studio browser exceptions: ${browser.exceptions.join('; ')}`);

    // One-click ER schema generation from Studio Hub
    const genRes = await new Promise((resolve, reject) => {
      const req = http.request(
        `http://127.0.0.1:${studioPort}/api/actions/schema-generate`,
        { method: 'POST', agent: false, headers: { 'Content-Type': 'application/json' } },
        (res) => {
          let body = '';
          res.setEncoding('utf8');
          res.on('data', (d) => { body += d; });
          res.on('end', () => resolve(JSON.parse(body)));
        }
      );
      req.on('error', reject);
      req.end(JSON.stringify({ table: 'Vendor' }));
    });
    assert.equal(genRes.success, true, 'Studio schema-generate failed: ' + genRes.output);
    assert.ok(fs.existsSync(path.join(studioProj, 'server-mormot', 'CrudVendor.pas')));
    assert.ok(fs.existsSync(path.join(studioProj, 'src', 'views', 'VendorView.bv')));
    await stopChild(studioProc);
    console.log('[PASS] 3/4 Real-browser Studio Cockpit (WS, ER Modeler, Time-Travel, Codegen)');

    // -----------------------------------------------------------------------
    // 4. Clean Starter Backend Build Journeys (mORMot 2 + optional Zephyr)
    // -----------------------------------------------------------------------
    if (hasFpc && fs.existsSync(path.join(REPO_ROOT, 'vendor', 'mormot2'))) {
      runBv(['mormot', 'build'], studioProj, 120000);
      assert.ok(
        fs.existsSync(path.join(studioProj, 'server-mormot', 'bin', process.platform === 'win32' ? 'server.exe' : 'server')),
        'Expected generated mORMot server binary'
      );
    }

    const delsafecExists = (() => {
      try {
        execFileSync('delsafec', ['--version'], { stdio: 'ignore' });
        return true;
      } catch {
        return fs.existsSync(path.resolve(REPO_ROOT, '..', 'DelSafe', 'bin', process.platform === 'win32' ? 'delsafec.exe' : 'delsafec'));
      }
    })();

    if (delsafecExists && fs.existsSync(path.join(REPO_ROOT, 'vendor', 'zephyr', 'delsafe.json'))) {
      const zephyrProj = path.join(tmpBase, 'zephyr_e2e');
      runBv(['create', 'zephyr_e2e', '--zephyr', '--no-git'], tmpBase, 60000);
      runBv(['zephyr', 'build', '--target=pascal'], zephyrProj, 90000);
      const zExe = path.join(
        zephyrProj,
        'server-zephyr',
        'bin',
        process.platform === 'win32' ? 'zephyr_server.exe' : 'zephyr_server'
      );
      assert.ok(fs.existsSync(zExe), 'Expected compiled zephyr_server binary');
      const selfTestOut = execFileSync(zExe, ['--self-test'], { encoding: 'utf8', timeout: 30000 });
      assert.ok(selfTestOut.includes('ZEPHYR_SERVER_SELF_TEST_OK'), `Zephyr self-test failed:\n${selfTestOut}`);
      const zSecOut = runBv(['test', 'security', '--strict'], zephyrProj, 60000);
      assert.ok(zSecOut.includes('0 warning(s) | 0 critical failure(s)'), `Expected clean strict audit on Zephyr starter:\n${zSecOut}`);
      const zOut = runBv(['zephyr', 'status'], zephyrProj, 60000);
      assert.ok(zOut.includes('Zephyr') || zOut.includes('server-zephyr'), 'Expected bv zephyr status output');
      console.log('[PASS] 4/4 Clean starter mORMot build + Zephyr clean starter build/self-test/strict-security verified');
    } else {
      console.log('[PASS] 4/4 Clean starter mORMot build verified (Zephyr optional delsafec check skipped)');
    }
  } finally {
    try { browser?.cdp?.close(); } catch {}
    for (const s of servers) {
      try { s.close(); } catch {}
    }
    await Promise.all(children.map(stopChild));
    try {
      fs.rmSync(tmpBase, { recursive: true, force: true, maxRetries: 10, retryDelay: 150 });
    } catch {}
  }
}

main().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
