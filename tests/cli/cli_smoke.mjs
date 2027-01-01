// Zero-dependency smoke & integration test for BlaiseVue CLI and native WebSocket servers.
// Run: node tests/cli/cli_smoke.mjs

import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');

const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
const EXPECTED_VER = String(pkg.version || '').replace(/^v/i, '');
assert.ok(EXPECTED_VER.length > 0, 'package.json must define version');

const BV_BIN = path.join(REPO_ROOT, 'bin', process.platform === 'win32' ? 'bv.exe' : 'bv');
assert.ok(fs.existsSync(BV_BIN), `CLI binary not found at ${BV_BIN}`);

function runBv(args, cwd = REPO_ROOT, extraEnv = {}) {
  return execFileSync(BV_BIN, args, {
    cwd,
    env: { ...process.env, ...extraEnv },
    encoding: 'utf8',
    timeout: 60000,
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

function httpGet(urlStr) {
  return new Promise((resolve, reject) => {
    const req = http.get(urlStr, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (d) => { body += d; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('error', reject);
    req.setTimeout(5000, () => req.destroy(new Error(`HTTP timeout for ${urlStr}`)));
  });
}

async function waitForHttp(urlStr, timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;
  let lastErr;
  while (Date.now() < deadline) {
    try {
      return await httpGet(urlStr);
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 120));
    }
  }
  throw lastErr || new Error(`Timed out waiting for ${urlStr}`);
}

function encodeMaskedWsFrame(opcode, payloadBuf = Buffer.alloc(0)) {
  const len = payloadBuf.length;
  assert.ok(len < 126, 'Helper supports small frames only');
  const mask = crypto.randomBytes(4);
  const frame = Buffer.allocUnsafe(2 + 4 + len);
  frame[0] = 0x80 | opcode;
  frame[1] = 0x80 | len;
  mask.copy(frame, 2);
  for (let i = 0; i < len; i++) {
    frame[6 + i] = payloadBuf[i] ^ mask[i % 4];
  }
  return frame;
}

function connectRawWs(port, reqPath = '/') {
  return new Promise((resolve, reject) => {
    const key = crypto.randomBytes(16).toString('base64');
    const expectedAccept = crypto
      .createHash('sha1')
      .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
      .digest('base64');

    const socket = net.createConnection({ host: '127.0.0.1', port }, () => {
      socket.write(
        `GET ${reqPath} HTTP/1.1\r\n` +
        `Host: 127.0.0.1:${port}\r\n` +
        'Upgrade: websocket\r\n' +
        'Connection: Upgrade\r\n' +
        `Sec-WebSocket-Key: ${key}\r\n` +
        'Sec-WebSocket-Version: 13\r\n\r\n'
      );
    });

    let buf = Buffer.alloc(0);
    let upgraded = false;
    const frames = [];

    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error(`WebSocket handshake timeout on port ${port}${reqPath}`));
    }, 5000);

    function parseFrames() {
      while (buf.length >= 2) {
        const opcode = buf[0] & 0x0f;
        const lenByte = buf[1] & 0x7f;
        let offset = 2;
        let len = lenByte;
        if (lenByte === 126) {
          if (buf.length < offset + 2) break;
          len = buf.readUInt16BE(offset);
          offset += 2;
        } else if (lenByte === 127) {
          if (buf.length < offset + 8) break;
          len = Number(buf.readBigUInt64BE(offset));
          offset += 8;
        }
        if (buf.length < offset + len) break;
        const payload = buf.subarray(offset, offset + len);
        buf = buf.subarray(offset + len);
        frames.push({ opcode, payload });
        socket.emit('ws-frame', { opcode, payload });
      }
    }

    socket.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      if (!upgraded) {
        const hdrEnd = buf.indexOf('\r\n\r\n');
        if (hdrEnd === -1) return;
        const hdr = buf.subarray(0, hdrEnd).toString('utf8');
        buf = buf.subarray(hdrEnd + 4);
        assert.match(hdr, /^HTTP\/1\.1 101 Switching Protocols/i, `Unexpected WS status:\n${hdr}`);
        assert.ok(hdr.includes(`Sec-WebSocket-Accept: ${expectedAccept}`), 'Invalid Sec-WebSocket-Accept');
        upgraded = true;
        clearTimeout(timer);
        parseFrames();
        resolve({
          socket,
          frames,
          waitForFrame(predicate, waitMs = 3000) {
            const hit = frames.find(predicate);
            if (hit) return Promise.resolve(hit);
            return new Promise((resF, rejF) => {
              const t = setTimeout(() => rejF(new Error('Timed out waiting for WS frame')), waitMs);
              const onFrame = (f) => {
                if (predicate(f)) {
                  clearTimeout(t);
                  socket.off('ws-frame', onFrame);
                  resF(f);
                }
              };
              socket.on('ws-frame', onFrame);
            });
          },
          sendPing() {
            socket.write(encodeMaskedWsFrame(0x9));
          },
          close() {
            try { socket.end(encodeMaskedWsFrame(0x8)); } catch {}
            socket.destroy();
          }
        });
      } else {
        parseFrames();
      }
    });

    socket.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

async function stopChild(child) {
  if (!child || child.killed || child.exitCode !== null) return;
  try { child.kill('SIGTERM'); } catch {}
  await new Promise((r) => setTimeout(r, 250));
  if (child.exitCode === null) {
    try { child.kill('SIGKILL'); } catch {}
  }
}

async function main() {
  const tmpBase = fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()), 'bv-cli-smoke-'));
  const appDir = path.join(tmpBase, 'smoke_app');
  const children = [];

  try {
    // 1. CLI --version
    const verOut = runBv(['--version']);
    assert.ok(
      verOut.includes(`BlaiseVue CLI v${EXPECTED_VER}`),
      `Expected CLI v${EXPECTED_VER}, got: ${verOut.trim()}`
    );
    console.log(`[PASS] 1/13 bv --version -> BlaiseVue CLI v${EXPECTED_VER}`);

    // 2. CLI channel
    const chOut = runBv(['channel']);
    assert.match(chOut, /(stable|nightly)/i, `Unexpected bv channel output: ${chOut}`);
    console.log('[PASS] 2/13 bv channel');

    // 3. Clean project scaffold + dev build + release build
    runBv(['create', 'smoke_app'], tmpBase);
    const appPkg = JSON.parse(fs.readFileSync(path.join(appDir, 'package.json'), 'utf8'));
    assert.equal(appPkg.version, '0.1.0', 'New clean project package.json version must default to 0.1.0');

    const aboutBv = fs.readFileSync(path.join(appDir, 'src', 'views', 'About.bv'), 'utf8');
    assert.ok(aboutBv.includes(`BlaiseVue v${EXPECTED_VER}.`), `About.bv missing v${EXPECTED_VER}: ${aboutBv}`);
    assert.ok(!aboutBv.includes('2.0 PRO'), 'About.bv still contains stale 2.0 PRO string');

    const appChangelog = fs.readFileSync(path.join(appDir, 'CHANGELOG.md'), 'utf8');
    assert.ok(appChangelog.includes('smoke_app'), 'Clean project CHANGELOG.md missing project name');
    assert.ok(appChangelog.includes('## [0.1.0]'), 'Clean project CHANGELOG.md missing [0.1.0] section');
    assert.ok(appChangelog.includes(`BlaiseVue v${EXPECTED_VER}`), 'Clean project CHANGELOG.md missing framework version');

    runBv(['build'], appDir);
    const devHtml = fs.readFileSync(path.join(appDir, 'dist', 'index.html'), 'utf8');
    assert.ok(
      devHtml.includes(`window.__BV_FRAMEWORK_VERSION__ = "${EXPECTED_VER}";`),
      'dist/index.html missing __BV_FRAMEWORK_VERSION__'
    );
    assert.ok(
      devHtml.includes('window.__BV_APP_VERSION__ = "0.1.0";'),
      'dist/index.html missing __BV_APP_VERSION__'
    );
    assert.ok(
      devHtml.indexOf('__BV_FRAMEWORK_VERSION__') < devHtml.indexOf('</head>'),
      'Version script must be injected inside <head> before rtl.run()'
    );
    const devMainJs = fs.readFileSync(path.join(appDir, 'dist', 'js', 'main.js'), 'utf8');
    assert.ok(devMainJs.includes('bv-app-version'), 'dist/js/main.js missing BVDevTools bv-app-version');
    assert.ok(devMainJs.includes('frameworkVersion'), 'dist/js/main.js missing frameworkVersion hook');
    assert.ok(fs.existsSync(path.join(appDir, 'dist', 'docs', 'index.html')), 'dist/docs/index.html not generated');

    runBv(['build', '--release'], appDir);
    const relHtml = fs.readFileSync(path.join(appDir, 'dist', 'index.html'), 'utf8');
    assert.ok(
      relHtml.includes(`window.__BV_FRAMEWORK_VERSION__ = "${EXPECTED_VER}";`) &&
      relHtml.includes('window.__BV_APP_VERSION__ = "0.1.0";'),
      'Release dist/index.html missing injected version globals'
    );
    assert.match(relHtml, /js\/main\.[a-f0-9]+\.js/i, 'Release dist/index.html missing hashed main.<hash>.js');
    // Rebuild dev mode so dev-server serves BVDevTools bundle cleanly
    runBv(['build'], appDir);
    console.log('[PASS] 3/13 Clean bv create + bv build + bv build --release');

    // 4. Native dev-server.js HTTP + RFC 6455 WebSocket
    const httpPort = await getFreePort();
    const wsPort = await getFreePort();
    const devSrv = spawn(process.execPath, [path.join(REPO_ROOT, 'bin', 'dev-server.js')], {
      cwd: appDir,
      env: { ...process.env, PORT: String(httpPort), WS_PORT: String(wsPort) },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    children.push(devSrv);

    const devRes = await waitForHttp(`http://127.0.0.1:${httpPort}/`);
    assert.equal(devRes.status, 200, 'dev-server GET / must return 200');
    assert.ok(devRes.body.includes('__BV_HMR_CLIENT__'), 'dev-server did not inject HMR script');
    assert.ok(devRes.body.includes('__BV_FRAMEWORK_VERSION__'), 'dev-server page missing framework version');

    const devWs = await connectRawWs(wsPort, '/');
    devWs.sendPing();
    const pong = await devWs.waitForFrame((f) => f.opcode === 0xA);
    assert.equal(pong.opcode, 0xA, 'dev-server WebSocket did not answer Ping with Pong');
    devWs.close();
    await stopChild(devSrv);
    console.log('[PASS] 4/13 bin/dev-server.js HTTP + native WebSocket');

    // 5. Native studio-server.js HTTP + RFC 6455 WebSocket welcome
    const studioPort = await getFreePort();
    const studioSrv = spawn(process.execPath, [path.join(REPO_ROOT, 'bin', 'studio-server.js'), '--port', String(studioPort)], {
      cwd: appDir,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    children.push(studioSrv);

    const routesRes = await waitForHttp(`http://127.0.0.1:${studioPort}/api/routes`);
    assert.equal(routesRes.status, 200, 'studio-server /api/routes must return 200');
    assert.ok(Array.isArray(JSON.parse(routesRes.body)), 'studio-server /api/routes must return JSON array');

    const studioWs = await connectRawWs(studioPort, '/ws');
    const welcomeFrame = await studioWs.waitForFrame((f) => f.opcode === 0x1);
    const welcomeJson = JSON.parse(welcomeFrame.payload.toString('utf8'));
    assert.equal(welcomeJson.type, 'studio:welcome');
    assert.ok(
      welcomeJson.payload.message.includes(`BlaiseVue Studio v${EXPECTED_VER}`),
      `Unexpected Studio welcome version: ${welcomeJson.payload.message}`
    );
    studioWs.close();
    await stopChild(studioSrv);
    console.log(`[PASS] 5/13 bin/studio-server.js HTTP + native WebSocket (v${EXPECTED_VER})`);

    // 6. PWA engine: bv pwa init + bv pwa status + stamped dist/sw.js + clean remove
    const cleanMainSize = fs.statSync(path.join(appDir, 'dist', 'js', 'main.js')).size;
    runBv(['pwa', 'init', 'SmokePWA'], appDir);

    const manifestPath = path.join(appDir, 'public', 'manifest.json');
    assert.ok(fs.existsSync(manifestPath), 'public/manifest.json missing after bv pwa init');
    const manifestJson = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    assert.equal(manifestJson.name, 'SmokePWA');
    assert.equal(manifestJson.start_url, './');
    assert.ok(Array.isArray(manifestJson.icons) && manifestJson.icons.length === 2, 'manifest.json must declare 192 & 512 icons');

    const icon192 = fs.readFileSync(path.join(appDir, 'public', 'icons', 'icon-192.png'));
    const icon512 = fs.readFileSync(path.join(appDir, 'public', 'icons', 'icon-512.png'));
    assert.equal(icon192.subarray(0, 4).toString('hex'), '89504e47', 'icon-192.png must have valid PNG signature');
    assert.equal(icon512.subarray(0, 4).toString('hex'), '89504e47', 'icon-512.png must have valid PNG signature');

    const pwaStatusOut = runBv(['pwa', 'status'], appDir);
    assert.ok(pwaStatusOut.includes('public/manifest.json') && pwaStatusOut.includes('OK'), 'bv pwa status failed');

    runBv(['build', '--release'], appDir);
    const stampedSw = fs.readFileSync(path.join(appDir, 'dist', 'sw.js'), 'utf8');
    assert.ok(!stampedSw.includes('__BV_PWA_CACHE_VERSION__'), 'dist/sw.js still contains unstamped __BV_PWA_CACHE_VERSION__');
    assert.ok(!stampedSw.includes('__BV_PWA_PRECACHE__'), 'dist/sw.js still contains unstamped __BV_PWA_PRECACHE__');
    assert.match(stampedSw, /js\/main\.[a-f0-9]+\.js/i, 'dist/sw.js precache list missing hashed main.<hash>.js');

    const pwaHtml = fs.readFileSync(path.join(appDir, 'dist', 'index.html'), 'utf8');
    assert.ok(pwaHtml.includes('rel="manifest"'), 'PWA dist/index.html missing manifest link');
    assert.ok(pwaHtml.includes('serviceWorker.register("./sw.js")'), 'PWA dist/index.html missing SW registration script');

    runBv(['pwa', 'remove', '-y'], appDir);
    assert.ok(!fs.existsSync(manifestPath), 'bv pwa remove did not delete public/manifest.json');
    assert.ok(cleanMainSize > 0, 'clean bundle baseline verified');
    console.log('[PASS] 6/13 bv pwa init / status / stamped release build / remove');

    // 7. Module Federation: bv create --mf-remote & --mf-host + live Shared-Kernel remoteEntry execution
    runBv(['create', 'billing_mf', '--mf-remote'], tmpBase);
    runBv(['create', 'shell_mf', '--mf-host'], tmpBase);
    const remoteDir = path.join(tmpBase, 'billing_mf');
    const hostDir = path.join(tmpBase, 'shell_mf');

    assert.ok(fs.existsSync(path.join(remoteDir, 'bv.mf.json')), 'billing_mf/bv.mf.json missing');
    assert.ok(fs.existsSync(path.join(hostDir, 'bv.mf.json')), 'shell_mf/bv.mf.json missing');

    runBv(['build', '--release'], remoteDir);
    runBv(['build', '--release'], hostDir);

    const remoteEntryPath = path.join(remoteDir, 'dist', 'remoteEntry.js');
    const mfManifestPath = path.join(remoteDir, 'dist', 'mf-manifest.json');
    assert.ok(fs.existsSync(remoteEntryPath), 'billing_mf/dist/remoteEntry.js not emitted');
    assert.ok(fs.existsSync(mfManifestPath), 'billing_mf/dist/mf-manifest.json not emitted');
    const mfStatusOut = runBv(['mf', 'status'], remoteDir);
    assert.ok(mfStatusOut.includes('dist/remoteEntry.js') && mfStatusOut.includes('Built'), 'bv mf status unexpected');

    const mfManifest = JSON.parse(fs.readFileSync(mfManifestPath, 'utf8'));
    assert.equal(mfManifest.name, 'billing_mf');
    assert.equal(mfManifest.exposes.BillingMfDashboard, 'billing-mf-dashboard');

    const hostMainFile = fs.readdirSync(path.join(hostDir, 'dist', 'js')).find((f) => /^main\.[a-f0-9]+\.js$/i.test(f));
    assert.ok(hostMainFile, 'shell_mf hashed main.<hash>.js missing');

    const makeEl = (tag) => {
      const el = {
        tagName: String(tag || 'DIV').toUpperCase(),
        nodeType: 1,
        children: [],
        childNodes: [],
        attrs: {},
        style: {},
        innerHTML: '',
        textContent: '',
        className: '',
        setAttribute(k, v) { this.attrs[k] = String(v); },
        getAttribute(k) { return this.attrs[k] !== undefined ? this.attrs[k] : null; },
        hasAttribute(k) { return this.attrs[k] !== undefined; },
        removeAttribute(k) { delete this.attrs[k]; },
        appendChild(c) { this.children.push(c); this.childNodes.push(c); c.parentNode = this; return c; },
        removeChild(c) { this.children = this.children.filter((x) => x !== c); return c; },
        querySelector() { return null; },
        querySelectorAll() { return []; },
        addEventListener() {},
        cloneNode() { return makeEl(this.tagName); }
      };
      return el;
    };
    const appMount = makeEl('div');
    appMount.attrs.id = 'app';
    const docStub = {
      head: makeEl('head'),
      body: makeEl('body'),
      createElement: makeEl,
      createComment: () => ({ nodeType: 8, nodeValue: '' }),
      createTextNode: (t) => ({ nodeType: 3, nodeValue: String(t || '') }),
      querySelector: (sel) => (sel === '#app' ? appMount : null),
      querySelectorAll: () => [],
      addEventListener() {}
    };
    const sandbox = {
      console: { log() {}, warn() {}, error() {} },
      setTimeout, clearTimeout, setInterval, clearInterval,
      Promise, Proxy, Object, Array, String, Number, Boolean, Date, Math, RegExp, JSON, Error,
      Map, Set, URL, URLSearchParams, encodeURIComponent, decodeURIComponent,
      Node: function Node() {},
      Element: function Element() {},
      HTMLElement: function HTMLElement() {},
      Event: function Event(t) { this.type = t; },
      CustomEvent: function CustomEvent(t, o) { this.type = t; this.detail = o && o.detail; },
      navigator: { userAgent: 'node-vm' },
      document: docStub,
      location: { hash: '#/', pathname: '/', search: '', href: 'http://localhost/' },
      history: { pushState() {}, replaceState() {}, back() {}, forward() {} },
      localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
      addEventListener() {},
      dispatchEvent() {},
      alert() {}
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    sandbox.self = sandbox;
    const ctx = vm.createContext(sandbox);

    vm.runInContext(fs.readFileSync(path.join(hostDir, 'dist', 'js', 'rtl.js'), 'utf8'), ctx);
    vm.runInContext(fs.readFileSync(path.join(hostDir, 'dist', 'js', hostMainFile), 'utf8'), ctx);
    vm.runInContext('rtl.run("program");', ctx);
    vm.runInContext(fs.readFileSync(remoteEntryPath, 'utf8'), ctx);

    const mfContainer = sandbox.__BV_MF_REMOTES__ && sandbox.__BV_MF_REMOTES__['billing_mf'];
    assert.ok(mfContainer, 'RemoteEntry did not register __BV_MF_REMOTES__["billing_mf"]');
    const exposedComp = mfContainer.get('BillingMfDashboard');
    assert.ok(exposedComp && typeof exposedComp.template === 'string' && exposedComp.template.includes('billing_mf'), 'Exposed BillingMfDashboard missing template');
    const sharedSlice = sandbox.__BLAISEX_STORE__ && sandbox.__BLAISEX_STORE__.Slice('billing_mf');
    assert.ok(sharedSlice && sharedSlice.FState && sharedSlice.FState.itemsCount === 3, 'Remote store slice billing_mf not registered onto Host __BLAISEX_STORE__');
    console.log('[PASS] 7/13 bv create --mf-remote / --mf-host + Shared-Kernel remoteEntry.js runtime');

    // 8. Serverless Edge (BlaiseEdge / WASI + native Pascal fallback)
    runBv(['edge', 'init', 'smoke-edge'], appDir);
    assert.ok(fs.existsSync(path.join(appDir, 'server-edge', 'uBVEdgeRuntime.pas')), 'uBVEdgeRuntime.pas missing');
    assert.ok(fs.existsSync(path.join(appDir, 'server-edge', 'server.pas')), 'server-edge/server.pas missing');
    assert.ok(fs.existsSync(path.join(appDir, 'server-edge', 'wrangler.toml')), 'wrangler.toml missing');
    assert.ok(fs.existsSync(path.join(appDir, 'server-edge', 'worker.mjs')), 'worker.mjs missing');
    assert.ok(fs.existsSync(path.join(appDir, 'server-edge', 'fastly.toml')), 'fastly.toml missing');

    runBv(['edge', 'build'], appDir);
    assert.ok(fs.existsSync(path.join(appDir, 'dist', 'edge', 'edge-manifest.json')), 'edge-manifest.json missing');
    const edgeStatus = runBv(['edge', 'status'], appDir);
    assert.ok(edgeStatus.includes('server.pas') && edgeStatus.includes('wrangler=OK'), 'bv edge status unexpected');
    const edgeDry = runBv(['edge', 'deploy', '--provider=cloudflare', '--dry-run'], appDir);
    assert.ok(edgeDry.includes('[DRY-RUN]'), 'bv edge deploy --dry-run failed');

    const edgePort = await getFreePort();
    const edgeSrv = spawn(
      process.execPath,
      [path.join(REPO_ROOT, 'bin', 'edge-server.js'), '--port', String(edgePort), '--dir', appDir],
      { cwd: appDir, stdio: ['ignore', 'pipe', 'pipe'] }
    );
    children.push(edgeSrv);

    const healthRes = await waitForHttp(`http://127.0.0.1:${edgePort}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.equal(JSON.parse(healthRes.body).status, 'ok');

    const itemRes = await fetch(`http://127.0.0.1:${edgePort}/api/items/42`);
    assert.equal(itemRes.status, 200);
    assert.equal((await itemRes.json()).id, '42');
    assert.ok(itemRes.headers.get('x-blaiseedge-time-ms') !== null, 'X-BlaiseEdge-Time-Ms header missing');

    const rpcRes = await fetch(`http://127.0.0.1:${edgePort}/api/rpc/EchoService.Ping`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'EchoService.Ping', params: { msg: 'hello-edge' } })
    });
    assert.equal(rpcRes.status, 200);
    const rpcJson = await rpcRes.json();
    assert.equal(rpcJson.result.echo, 'hello-edge');

    const missRes = await fetch(`http://127.0.0.1:${edgePort}/api/unknown`);
    assert.equal(missRes.status, 404);

    // Drop a valid minimal WASI preview1 module to exercise the live node:wasi path on port
    const payloadStr = JSON.stringify({
      status: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wasi: true, engine: 'BlaiseEdge' })
    });
    const payloadBytes = Buffer.from(payloadStr, 'utf8');
    const sec = (id, body) => [id, body.length, ...body];
    const str = (s) => { const b = Buffer.from(s, 'utf8'); return [b.length, ...b]; };
    const u32le = (n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) & 255];

    const typeSec = sec(1, [2, 0x60, 4, 0x7f, 0x7f, 0x7f, 0x7f, 1, 0x7f, 0x60, 0, 0]);
    const importSec = sec(2, [1, ...str('wasi_snapshot_preview1'), ...str('fd_write'), 0x00, 0x00]);
    const funcSec = sec(3, [1, 1]);
    const memSec = sec(5, [1, 0, 1]);
    const exportSec = sec(7, [2, ...str('memory'), 0x02, 0x00, ...str('_start'), 0x00, 0x01]);
    const codeBody = [0x00, 0x41, 0x01, 0x41, 0x00, 0x41, 0x01, 0x41, 0x08, 0x10, 0x00, 0x1a, 0x0b];
    const codeSec = sec(10, [1, codeBody.length, ...codeBody]);
    const dataPayload = [
      ...u32le(16), ...u32le(payloadBytes.length),
      0, 0, 0, 0, 0, 0, 0, 0,
      ...payloadBytes
    ];
    const encodeUleb = (v) => {
      const out = [];
      do {
        let b = v & 0x7f;
        v >>= 7;
        if (v !== 0) b |= 0x80;
        out.push(b);
      } while (v !== 0);
      return out;
    };
    const dataSeg = [1, 0, 0x41, 0x00, 0x0b, ...encodeUleb(dataPayload.length), ...dataPayload];
    const dataSec = [11, ...encodeUleb(dataSeg.length), ...dataSeg];

    const wasmBytes = Buffer.from([
      0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00,
      ...typeSec, ...importSec, ...funcSec, ...memSec, ...exportSec, ...codeSec, ...dataSec
    ]);
    fs.writeFileSync(path.join(appDir, 'dist', 'edge', 'server.wasm'), wasmBytes);

    const wasiRes = await fetch(`http://127.0.0.1:${edgePort}/api/wasi-probe`);
    assert.equal(wasiRes.status, 200);
    assert.equal(wasiRes.headers.get('x-blaiseedge-runtime'), 'wasm32-wasi');
    assert.equal((await wasiRes.json()).wasi, true);

    await stopChild(edgeSrv);
    runBv(['edge', 'remove', '-y'], appDir);
    assert.ok(!fs.existsSync(path.join(appDir, 'server-edge')), 'bv edge remove did not delete server-edge/');
    assert.ok(!fs.existsSync(path.join(appDir, 'dist', 'edge')), 'bv edge remove did not delete dist/edge/');
    console.log('[PASS] 8/13 bv edge <init|build|run|deploy|status|remove> + live WASI/native gateway');

    // 9. Pascal -> npm (`bv create --lib --npm`, `bv npm build`) with isolated RTL ESM & CJS runtime
    const npmPasDir = path.join(tmpBase, 'npm-pas-a');
    const npmPasDirB = path.join(tmpBase, 'npm-pas-b');
    runBv(['create', 'npm-pas-a', '--lib', '--npm', '--license', 'mit'], tmpBase);
    runBv(['create', 'npm-pas-b', '--lib', '--npm', '--license', 'mit'], tmpBase);
    // Add custom exported helper to pkg B to verify separate instances and args
    const unitB = path.join(npmPasDirB, 'src', 'NpmPasB.pas');
    fs.writeFileSync(
      unitB,
      fs.readFileSync(unitB, 'utf8')
        .replace(
          'function GetNpmPasBVersion: string;',
          'function GetNpmPasBVersion: string;\nfunction MultiplyInts(A, B: Integer): Integer;\nfunction yield(X: Integer): Integer;'
        )
        .replace(
          /Result\s*:=\s*'1\.0\.0';\s*\r?\nend;/,
          "Result := '1.0.0';\nend;\n\nfunction MultiplyInts(A, B: Integer): Integer;\nbegin\n  Result := A * B;\nend;\n\nfunction yield(X: Integer): Integer;\nbegin\n  Result := X + 1;\nend;"
        ),
      'utf8'
    );

    runBv(['npm', 'build'], npmPasDir);
    runBv(['npm', 'build'], npmPasDirB);
    for (const dir of [npmPasDir, npmPasDirB]) {
      assert.ok(fs.existsSync(path.join(dir, 'dist', 'index.mjs')), 'missing dist/index.mjs');
      assert.ok(fs.existsSync(path.join(dir, 'dist', 'index.cjs')), 'missing dist/index.cjs');
      assert.ok(fs.existsSync(path.join(dir, 'dist', 'index.d.ts')), 'missing dist/index.d.ts');
    }
    const pkgBMeta = JSON.parse(fs.readFileSync(path.join(npmPasDirB, 'package.json'), 'utf8'));
    assert.equal(pkgBMeta.types, './dist/index.d.ts');
    assert.ok(pkgBMeta.blaisevue && Array.isArray(pkgBMeta.blaisevue.languages), 'blaisevue metadata preserved');
    const dtsB = fs.readFileSync(path.join(npmPasDirB, 'dist', 'index.d.ts'), 'utf8');
    assert.ok(dtsB.includes('MultiplyInts(A: number, B: number): number'), 'dist/index.d.ts missing typed function');
    assert.ok(dtsB.includes('as yield };'), 'dist/index.d.ts missing reserved keyword alias export');

    // Execute BOTH packages simultaneously via ESM import() and CJS require() in a child Node process
    const esmCheckOut = execFileSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `
        import { createRequire } from 'node:module';
        import assert from 'node:assert/strict';
        const require = createRequire(import.meta.url);
        const modA = await import(${JSON.stringify(new URL('file://' + path.join(npmPasDir, 'dist', 'index.mjs').replace(/\\/g, '/')).href)});
        const modB = await import(${JSON.stringify(new URL('file://' + path.join(npmPasDirB, 'dist', 'index.mjs').replace(/\\/g, '/')).href)});
        assert.equal(modA.GetNpmPasAVersion(), '1.0.0');
        assert.equal(modB.GetNpmPasBVersion(), '1.0.0');
        assert.equal(modB.MultiplyInts(6, 7), 42);
        assert.equal(modB.yield(41), 42);
        const cjsA = require(${JSON.stringify(path.join(npmPasDir, 'dist', 'index.cjs'))});
        const cjsB = require(${JSON.stringify(path.join(npmPasDirB, 'dist', 'index.cjs'))});
        assert.equal(cjsA.GetNpmPasAVersion(), '1.0.0');
        assert.equal(cjsB.MultiplyInts(9, 5), 45);
        console.log('DUAL_OK');
        `
      ],
      { encoding: 'utf8' }
    );
    assert.ok(esmCheckOut.includes('DUAL_OK'), 'Simultaneous ESM/CJS isolated-RTL check failed');
    console.log('[PASS] 9/13 Pascal -> npm (`bv create --lib --npm`, `bv npm build`) isolated ESM/CJS & index.d.ts');

    // 10. npm -> Pascal + Hybrid Pascal npm + `bv install`
    const esmVendorSrc = path.join(tmpBase, 'esm-vendor-lib');
    fs.mkdirSync(path.join(esmVendorSrc, 'dist'), { recursive: true });
    fs.writeFileSync(
      path.join(esmVendorSrc, 'package.json'),
      JSON.stringify({
        name: 'esm-vendor-lib',
        version: '1.0.0',
        type: 'module',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.mjs' } },
        style: './dist/vendor.css'
      }, null, 2)
    );
    fs.writeFileSync(path.join(esmVendorSrc, 'dist', 'index.mjs'), 'export function shoutLabel(s) { return String(s).toUpperCase(); }\n');
    fs.writeFileSync(path.join(esmVendorSrc, 'dist', 'index.d.ts'), 'export declare function shoutLabel(s: string): string;\n');
    fs.writeFileSync(path.join(esmVendorSrc, 'dist', 'vendor.css'), '.esm-vendor { border-radius: 4px; }\n');

    const cjsVendorSrc = path.join(tmpBase, 'cjs-math-lib');
    fs.mkdirSync(cjsVendorSrc, { recursive: true });
    fs.writeFileSync(
      path.join(cjsVendorSrc, 'package.json'),
      JSON.stringify({ name: 'cjs-math-lib', version: '1.0.0', main: './index.js', types: './index.d.ts' }, null, 2)
    );
    fs.writeFileSync(path.join(cjsVendorSrc, 'index.js'), 'exports.square = function(n) { return n * n; };\n');
    fs.writeFileSync(path.join(cjsVendorSrc, 'index.d.ts'), 'export declare function square(n: number): number;\n');

    runBv(['create', 'npm-consumer', '--no-git'], tmpBase);
    const consumerDir = path.join(tmpBase, 'npm-consumer');
    const consumerPkg = JSON.parse(fs.readFileSync(path.join(consumerDir, 'package.json'), 'utf8'));
    consumerPkg.dependencies = {
      'esm-vendor-lib': 'file:../esm-vendor-lib',
      'cjs-math-lib': 'file:../cjs-math-lib',
      'npm-pas-b': 'file:../npm-pas-b'
    };
    fs.writeFileSync(path.join(consumerDir, 'package.json'), JSON.stringify(consumerPkg, null, 2));

    // Single reproducible `bv install` offline using file: dependencies
    runBv(['install'], consumerDir);

    const esmBindingPath = path.join(consumerDir, 'generated', 'npm', 'uNpm_EsmVendorLib.pas');
    const cjsBindingPath = path.join(consumerDir, 'generated', 'npm', 'uNpm_CjsMathLib.pas');
    assert.ok(fs.existsSync(esmBindingPath), 'missing generated/npm/uNpm_EsmVendorLib.pas');
    assert.ok(fs.existsSync(cjsBindingPath), 'missing generated/npm/uNpm_CjsMathLib.pas');
    assert.ok(fs.readFileSync(esmBindingPath, 'utf8').includes('function shoutLabel(s: string): string;'), 'missing typed shoutLabel binding');
    assert.ok(fs.readFileSync(cjsBindingPath, 'utf8').includes('function square(n: Double): Double;'), 'missing typed square binding');

    runBv(['npm', 'dts', 'esm-vendor-lib'], consumerDir);
    assert.ok(!fs.existsSync(path.join(consumerDir, 'src', 'bindings', 'uNpm_EsmVendorLib.pas')), 'bv npm dts without --eject must NOT write into src/bindings/');
    runBv(['npm', 'dts', 'esm-vendor-lib', '--eject'], consumerDir);
    assert.ok(fs.existsSync(path.join(consumerDir, 'src', 'bindings', 'uNpm_EsmVendorLib.pas')), 'missing ejected binding in src/bindings/');

    const consumerHomePath = path.join(consumerDir, 'src', 'views', 'Home.bv');
    fs.writeFileSync(
      consumerHomePath,
      fs.readFileSync(consumerHomePath, 'utf8').replace(
        'SysUtils, Classes, JS, Web;',
        'SysUtils, Classes, JS, Web, uNpm_EsmVendorLib, uNpm_CjsMathLib, NpmPasB;'
      ),
      'utf8'
    );

    runBv(['build'], consumerDir);
    execFileSync(process.execPath, ['--check', path.join(consumerDir, 'dist', 'js', 'main.js')]);
    runBv(['build', '--release'], consumerDir);
    const consumerHtml = fs.readFileSync(path.join(consumerDir, 'dist', 'index.html'), 'utf8');
    assert.ok(consumerHtml.includes('<script type="importmap">'), 'dist/index.html missing <script type="importmap">');
    assert.ok(consumerHtml.includes('esm-vendor-lib'), 'dist/index.html importmap missing esm-vendor-lib');
    assert.ok(consumerHtml.includes('cjs-math-lib'), 'dist/index.html importmap missing cjs-math-lib shim');
    assert.ok(consumerHtml.includes('css/vendor/esm-vendor-lib/vendor.css'), 'dist/index.html missing vendor css');
    assert.ok(consumerHtml.includes('window.__BV_NPM__'), 'dist/index.html missing window.__BV_NPM__ bootstrap');
    console.log('[PASS] 10/13 bv install + npm -> Pascal bindings (.d.ts) + CJS->ESM shim + hybrid npm discovery');

    // 11. Custom toolchain path management (`bv path toolchains|set|get|unset [--global]`)
    const fakeHome = path.join(tmpBase, 'fake-home');
    fs.mkdirSync(fakeHome, { recursive: true });
    const homeEnv = { USERPROFILE: fakeHome, HOME: fakeHome };

    const tcOut = runBv(['path', 'toolchains'], tmpBase, homeEnv);
    for (const key of ['fpc', 'lazarus', 'delsafec', 'wasm32']) {
      assert.ok(tcOut.includes(key), `bv path toolchains missing key "${key}"`);
    }
    assert.ok(!/^\s*\[[v!]\]\s+pas2js\b/m.test(tcOut), 'bv path toolchains must NOT list pas2js as a configurable toolchain');
    assert.ok(!/^\s*\[[v!]\]\s+mormot\b/m.test(tcOut), 'bv path toolchains must NOT list mormot as a configurable toolchain');
    assert.ok(tcOut.includes('bv pas2js') && tcOut.includes('bv mormot'), 'bv path toolchains should direct users to bv pas2js / bv mormot');

    // Invalid path & bundled SDK keys must fail non-zero without creating/corrupting blaisevue.json
    const bvJsonPath = path.join(appDir, 'blaisevue.json');
    const bvJsonBefore = fs.existsSync(bvJsonPath) ? fs.readFileSync(bvJsonPath, 'utf8') : null;
    assert.throws(() => runBv(['path', 'set', 'fpc', path.join(tmpBase, 'does-not-exist')], appDir, homeEnv));
    assert.throws(() => runBv(['path', 'set', 'pas2js', path.join(REPO_ROOT, 'vendor', 'pas2js')], appDir, homeEnv));
    assert.throws(() => runBv(['path', 'set', 'mormot', path.join(REPO_ROOT, 'vendor', 'mormot2')], appDir, homeEnv));
    assert.equal(fs.existsSync(bvJsonPath) ? fs.readFileSync(bvJsonPath, 'utf8') : null, bvJsonBefore);

    // Project-scoped delsafec override using a deterministic dummy binary inside tmpBase
    const fakeDelsafeRoot = path.join(tmpBase, 'fake-delsafe');
    const fakeDelsafeBinDir = path.join(fakeDelsafeRoot, 'bin');
    const fakeDelsafeExe = path.join(fakeDelsafeBinDir, process.platform === 'win32' ? 'delsafec.exe' : 'delsafec');
    fs.mkdirSync(fakeDelsafeBinDir, { recursive: true });
    fs.writeFileSync(fakeDelsafeExe, '');

    runBv(['path', 'set', 'delsafec', fakeDelsafeRoot], appDir, homeEnv);
    const bvJsonAfter = JSON.parse(fs.readFileSync(bvJsonPath, 'utf8'));
    assert.equal(bvJsonAfter.toolchains.delsafec, fakeDelsafeExe);
    const gotDelsafe = runBv(['path', 'get', 'delsafec'], appDir, homeEnv).trim();
    assert.equal(gotDelsafe, fakeDelsafeExe);

    const listWithTc = runBv(['path', 'list'], appDir, homeEnv);
    assert.ok(listWithTc.includes('[Configured Toolchain Overrides]') && listWithTc.includes('delsafec'), 'bv path list missing toolchain overrides section');

    // Global-scoped fpc override (when real fpc is installed on host)
    const detectedFpc = (() => {
      try { return runBv(['path', 'get', 'fpc'], tmpBase, homeEnv).trim(); } catch { return ''; }
    })();
    if (detectedFpc && fs.existsSync(detectedFpc)) {
      runBv(['path', 'set', 'fpc', detectedFpc, '--global'], tmpBase, homeEnv);
      const globalTcPath = path.join(fakeHome, '.blaisevue', 'toolchains.json');
      assert.ok(fs.existsSync(globalTcPath), 'Expected ~/.blaisevue/toolchains.json to be created');
      const globalTc = JSON.parse(fs.readFileSync(globalTcPath, 'utf8'));
      assert.equal(globalTc.toolchains.fpc, detectedFpc);
      const gotFpc = runBv(['path', 'get', 'fpc'], tmpBase, homeEnv).trim();
      assert.equal(gotFpc, detectedFpc);
      runBv(['path', 'unset', 'fpc', '--global'], tmpBase, homeEnv);
      const globalTcAfter = JSON.parse(fs.readFileSync(globalTcPath, 'utf8'));
      assert.equal(globalTcAfter.toolchains, undefined, 'Empty toolchains object should be removed on unset');
    }

    // Unset project-scoped delsafec override
    runBv(['path', 'unset', 'delsafec'], appDir, homeEnv);
    const bvJsonFinal = JSON.parse(fs.readFileSync(bvJsonPath, 'utf8'));
    assert.equal(bvJsonFinal.toolchains, undefined, 'Empty toolchains object should be removed from blaisevue.json');
    console.log('[PASS] 11/13 bv path toolchains / set / get / unset (--global & project-scoped)');

    // 12. BlaiseNotebook regressions: app.cfg -Fusrc, bv update --dry-run, server.lpi isolation, lib sync, capacitor remove, lifecycle hooks
    const regDir = path.join(tmpBase, 'nb_regress_app');
    runBv(['create', 'nb_regress_app', '--no-git'], tmpBase, homeEnv);

    // 12a. New projects include standalone -Fusrc immediately after -Fugenerated
    const createdCfgLines = fs.readFileSync(path.join(regDir, 'app.cfg'), 'utf8').split(/\r?\n/).map((l) => l.trim());
    const genIdx = createdCfgLines.indexOf('-Fugenerated');
    assert.ok(genIdx >= 0 && createdCfgLines[genIdx + 1] === '-Fusrc', `Expected -Fusrc right after -Fugenerated in app.cfg, got: ${createdCfgLines.join(', ')}`);

    // Strip -Fusrc to verify bv update detects and restores it
    fs.writeFileSync(path.join(regDir, 'app.cfg'), createdCfgLines.filter((l) => l !== '-Fusrc').join('\n') + '\n', 'utf8');

    // 12b. Simulate server/ with top-level unit + custom subfolder unit
    fs.mkdirSync(path.join(regDir, 'server', 'packages'), { recursive: true });
    fs.writeFileSync(path.join(regDir, 'server', 'server.lpr'), 'program server;\nbegin\nend.\n', 'utf8');
    fs.writeFileSync(path.join(regDir, 'server', 'ServerApp.pas'), 'unit ServerApp;\ninterface\nimplementation\nend.\n', 'utf8');
    fs.writeFileSync(path.join(regDir, 'server', 'packages', 'CustomUser.pas'), 'unit CustomUser;\ninterface\nimplementation\nend.\n', 'utf8');

    // 12c. Simulate legacy mobile/android/ Gradle & .gitignore without keystore entry
    const androidDir = path.join(regDir, 'mobile', 'android');
    const androidAppDir = path.join(androidDir, 'app');
    fs.mkdirSync(androidAppDir, { recursive: true });
    const buildGradleRaw = 'android { compileOptions { sourceCompatibility JavaVersion.VERSION_21 } }\n';
    const gitIgnoreRaw = '*.iml\n';
    fs.writeFileSync(path.join(androidDir, 'build.gradle'), buildGradleRaw, 'utf8');
    fs.writeFileSync(path.join(androidAppDir, 'capacitor.build.gradle'), buildGradleRaw, 'utf8');
    fs.writeFileSync(path.join(androidDir, '.gitignore'), gitIgnoreRaw, 'utf8');

    // 12d. Simulate outdated official core lib in lib/themes (missing package.json + outdated CSS)
    const libThemesDir = path.join(regDir, 'lib', 'themes');
    fs.mkdirSync(libThemesDir, { recursive: true });
    fs.writeFileSync(path.join(libThemesDir, 'BVThemeToggle.bv'), '<template></template>\n', 'utf8');

    // Run bv update --dry-run and confirm ZERO disk mutations
    const dryOut = runBv(['update', '--dry-run', '--libs'], regDir, homeEnv);
    assert.ok(dryOut.includes('[DRY-RUN] Would update app.cfg'), 'dry-run should report app.cfg -Fusrc update');
    assert.ok(dryOut.includes('[DRY-RUN] Would auto-repair Mobile Android Gradle'), 'dry-run should report Android Gradle repair');
    assert.ok(dryOut.includes('[DRY-RUN] Would synchronize core package lib/themes'), 'dry-run should report outdated core lib/themes');
    assert.equal(fs.readFileSync(path.join(androidDir, 'build.gradle'), 'utf8'), buildGradleRaw, 'dry-run MUST NOT mutate build.gradle');
    assert.equal(fs.readFileSync(path.join(androidAppDir, 'capacitor.build.gradle'), 'utf8'), buildGradleRaw, 'dry-run MUST NOT mutate capacitor.build.gradle');
    assert.equal(fs.readFileSync(path.join(androidDir, '.gitignore'), 'utf8'), gitIgnoreRaw, 'dry-run MUST NOT mutate .gitignore');
    assert.ok(!fs.existsSync(path.join(androidDir, 'keystore.properties.example')), 'dry-run MUST NOT create keystore.properties.example');
    assert.ok(!fs.existsSync(path.join(regDir, 'server', 'server.lpi')), 'dry-run MUST NOT create server/server.lpi');
    assert.ok(!fs.readFileSync(path.join(regDir, 'app.cfg'), 'utf8').includes('\n-Fusrc\n'), 'dry-run MUST NOT mutate app.cfg');

    // bv lib outdated must detect lib/themes as outdated (missing package.json / files)
    const outdatedBefore = runBv(['lib', 'outdated'], regDir, homeEnv);
    assert.ok(outdatedBefore.includes('themes') && outdatedBefore.includes('Outdated'), `Expected themes Outdated, got:\n${outdatedBefore}`);

    // Run live bv update --libs --no-backup
    runBv(['update', '--libs', '--no-backup'], regDir, homeEnv);
    const updatedCfgLines = fs.readFileSync(path.join(regDir, 'app.cfg'), 'utf8').split(/\r?\n/).map((l) => l.trim());
    const genIdx2 = updatedCfgLines.indexOf('-Fugenerated');
    assert.ok(genIdx2 >= 0 && updatedCfgLines[genIdx2 + 1] === '-Fusrc', 'bv update should insert -Fusrc right after -Fugenerated');
    const serverLpi = fs.readFileSync(path.join(regDir, 'server', 'server.lpi'), 'utf8');
    assert.ok(serverLpi.includes('ServerApp.pas'), 'server.lpi should index top-level ServerApp.pas');
    assert.ok(!serverLpi.includes('CustomUser.pas'), 'server.lpi MUST NOT index server/packages/CustomUser.pas');

    const outdatedAfter = runBv(['lib', 'outdated'], regDir, homeEnv);
    assert.ok(outdatedAfter.includes('themes') && outdatedAfter.includes('Up to date'), `Expected themes Up to date after bv update --libs, got:\n${outdatedAfter}`);

    // 12e. bv capacitor remove -y cleans read-only files + @capacitor/* from package.json without legacy demo auto-sync
    fs.writeFileSync(path.join(regDir, 'capacitor.config.json'), JSON.stringify({ appId: 'com.blaisevue.demoapp', appName: 'BlaiseVue Demo', webDir: 'dist' }, null, 2));
    const regPkg = JSON.parse(fs.readFileSync(path.join(regDir, 'package.json'), 'utf8'));
    regPkg.devDependencies = { ...(regPkg.devDependencies || {}), '@capacitor/core': '^8.5.3', '@capacitor/cli': '^8.5.3', '@capacitor/android': '^8.5.3' };
    regPkg.dependencies = { ...(regPkg.dependencies || {}), '@capacitor/filesystem': '^8.1.5' };
    fs.writeFileSync(path.join(regDir, 'package.json'), JSON.stringify(regPkg, null, 2));
    const deepDir = path.join(regDir, 'mobile', 'android', 'capacitor-cordova-android-plugins', 'build', 'intermediates', 'nested');
    fs.mkdirSync(deepDir, { recursive: true });
    const roFile = path.join(deepDir, 'readonly.tmp');
    fs.writeFileSync(roFile, 'locked');
    fs.chmodSync(roFile, 0o444);

    const rmOut = runBv(['capacitor', 'remove', '-y'], regDir, homeEnv);
    assert.ok(!rmOut.includes('Auto-synchronizing legacy demo configuration'), 'bv capacitor remove MUST NOT auto-sync legacy demo config');
    assert.ok(!fs.existsSync(path.join(regDir, 'mobile')), 'mobile/ must be completely deleted (including read-only files)');
    assert.ok(!fs.existsSync(path.join(regDir, 'capacitor.config.json')), 'capacitor.config.json must be deleted');
    const regPkgAfter = JSON.parse(fs.readFileSync(path.join(regDir, 'package.json'), 'utf8'));
    assert.equal(regPkgAfter.devDependencies?.['@capacitor/core'], undefined, '@capacitor/core must be removed from devDependencies');
    assert.equal(regPkgAfter.devDependencies?.['@capacitor/cli'], undefined, '@capacitor/cli must be removed from devDependencies');
    assert.equal(regPkgAfter.devDependencies?.['@capacitor/android'], undefined, '@capacitor/android must be removed from devDependencies');
    assert.equal(regPkgAfter.dependencies?.['@capacitor/filesystem'], '^8.1.5', 'non-core @capacitor plugins should be preserved');

    // 12f. beforeUnmount: and unmounted: compile from .bv component
    const hookBv = path.join(regDir, 'src', 'components', 'HookProbe.bv');
    fs.mkdirSync(path.dirname(hookBv), { recursive: true });
    fs.writeFileSync(
      hookBv,
      '<template><div>ok</div></template>\n<script>\n  data:\n    cleaned: boolean = false;\n  beforeUnmount:\n    begin\n      this.cleaned := true;\n    end;\n  unmounted:\n    begin\n      this[\'cleaned\'] := true;\n    end;\n</script>\n',
      'utf8'
    );
    runBv(['build'], regDir, homeEnv);
    const hookPas = fs.readFileSync(path.join(regDir, 'generated', 'uHookProbe.pas'), 'utf8');
    assert.ok(hookPas.includes("comp['beforeUnmount']") && hookPas.includes("comp['unmounted']"), 'Generated component unit missing beforeUnmount/unmounted hooks');

    // 12g. scripts/install.ps1 handles [byte[]] .sha256 responses safely and parses cleanly
    const installPs1Path = path.join(REPO_ROOT, 'scripts', 'install.ps1');
    const installPs1 = fs.readFileSync(installPs1Path, 'utf8');
    assert.ok(
      installPs1.includes('[System.Text.Encoding]::UTF8.GetString($raw)'),
      'scripts/install.ps1 must decode [byte[]] .sha256 content as UTF-8 before ToLowerInvariant()'
    );
    if (process.platform === 'win32') {
      const psScript = [
        "$errs = $null",
        `[System.Management.Automation.Language.Parser]::ParseFile('${installPs1Path.replace(/'/g, "''")}', [ref]$null, [ref]$errs) | Out-Null`,
        "if ($errs -and $errs.Count -gt 0) { throw ($errs | Out-String) }",
        "$hash = 'deadbeef0123456789abcdef'",
        "$line = \"$hash  blaisevue.zip`n\"",
        "foreach ($raw in @([System.Text.Encoding]::UTF8.GetBytes($line), $line)) {",
        "  $sumText = if ($raw -is [byte[]]) { [System.Text.Encoding]::UTF8.GetString($raw) } else { [string]$raw }",
        "  if ($sumText.ToLowerInvariant() -notmatch [regex]::Escape($hash)) { throw 'Checksum decode mismatch' }",
        "}",
      ].join('; ');
      execFileSync('pwsh', ['-NoProfile', '-Command', psScript], { encoding: 'utf8' });
    }

    // 12h. bin/bv.pas dynamically resolves Pas2JS platform/arch folders including macOS aarch64
    const bvPas = fs.readFileSync(path.join(REPO_ROOT, 'bin', 'bv.pas'), 'utf8');
    assert.ok(bvPas.includes('Function GetPas2JSPlatformFolder('), 'bin/bv.pas must define GetPas2JSPlatformFolder');
    assert.ok(bvPas.includes('CPUAARCH64') && bvPas.includes("OSPrefix := 'pas2js-darwin-'"), 'GetPas2JSPlatformFolder must support macOS aarch64');
    assert.ok(!bvPas.includes("'pas2js-darwin-x86_64-3.2.0'"), 'bin/bv.pas must not hardcode pas2js-darwin-x86_64-3.2.0');

    console.log('[PASS] 12/13 BlaiseNotebook regressions (-Fusrc, dry-run, server.lpi, lib sync, cap remove, unmount hooks, install.ps1, darwin-aarch64)');

    // 13/13 Self-contained Registry v1.0, canonical SHA-256, bv.lock & bv lib/tool audit
    const ecoDir = path.join(tmpBase, 'eco_fixture');
    const ecoPkgDir = path.join(ecoDir, 'packages', 'demo-eco-pkg');
    const ecoToolDir = path.join(ecoDir, 'tools', 'demo-eco-tool');
    const ecoAppDir = path.join(tmpBase, 'eco_consumer');
    const ecoHomeDir = path.join(tmpBase, 'eco_home');
    fs.mkdirSync(ecoPkgDir, { recursive: true });
    fs.mkdirSync(ecoToolDir, { recursive: true });
    fs.mkdirSync(ecoAppDir, { recursive: true });
    fs.mkdirSync(ecoHomeDir, { recursive: true });
    fs.mkdirSync(path.join(ecoDir, 'registry'), { recursive: true });
    fs.writeFileSync(
      path.join(ecoPkgDir, 'package.json'),
      JSON.stringify({ name: 'demo-eco-pkg', version: '1.0.0', description: 'Demo eco pkg', license: 'MIT', main: 'DemoEco.pas' }, null, 2) + '\n',
      'utf8'
    );
    fs.writeFileSync(path.join(ecoPkgDir, 'DemoEco.pas'), "unit DemoEco;\ninterface\nimplementation\nend.\n", 'utf8');
    fs.writeFileSync(
      path.join(ecoToolDir, 'tool.json'),
      JSON.stringify({ name: 'demo-eco-tool', version: '1.0.0', category: 'Test', description: 'Demo eco tool', license: 'MIT', type: 'community', bin: 'run.py' }, null, 2) + '\n',
      'utf8'
    );
    fs.writeFileSync(path.join(ecoToolDir, 'run.py'), "print('demo-eco-tool ok')\n", 'utf8');

    const skipDirs = new Set(['.git', 'bin', 'build', 'dist', 'generated', '__pycache__', '.delsafe', 'node_modules']);
    const skipExts = new Set(['.o', '.ppu', '.exe', '.pyc', '.pyo', '.pyd', '.zip', '.sha256']);
    const computeEcoChecksum = (dir) => {
      const files = [];
      const walk = (cur) => {
        for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
          const full = path.join(cur, ent.name);
          if (ent.isDirectory()) {
            if (!skipDirs.has(ent.name.toLowerCase())) walk(full);
          } else {
            const ext = path.extname(ent.name).toLowerCase();
            if (!skipExts.has(ext)) {
              files.push({ rel: path.relative(dir, full).split(path.sep).join('/'), full });
            }
          }
        }
      };
      walk(dir);
      files.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
      let combined = '';
      for (const f of files) {
        let buf = fs.readFileSync(f.full);
        if (!buf.includes(0)) buf = Buffer.from(buf.toString('binary').replace(/\r\n/g, '\n'), 'binary');
        const h = crypto.createHash('sha256').update(buf).digest('hex');
        combined += `${f.rel}:${h};`;
      }
      return crypto.createHash('sha256').update(combined, 'utf8').digest('hex');
    };

    const pkgHash = computeEcoChecksum(ecoPkgDir);
    const toolHash = computeEcoChecksum(ecoToolDir);
    fs.writeFileSync(
      path.join(ecoDir, 'registry', 'index.json'),
      JSON.stringify({
        schema_version: '1.0',
        updated_at: '2026-12-31T00:00:00Z',
        packages: [{
          name: 'demo-eco-pkg',
          version: '1.0.0',
          description: 'Demo eco pkg',
          author: 'Test',
          license: 'MIT',
          language: 'pascal',
          classification: 'community',
          entry: 'DemoEco.pas',
          subdir: 'packages/demo-eco-pkg',
          checksum: pkgHash,
        }],
        tools: [{
          name: 'demo-eco-tool',
          version: '1.0.0',
          category: 'Test',
          description: 'Demo eco tool',
          author: 'Test',
          license: 'MIT',
          language: 'python',
          classification: 'community',
          bin: 'run.py',
          subdir: 'tools/demo-eco-tool',
          checksum: toolHash,
        }],
      }, null, 2) + '\n',
      'utf8'
    );

    const ecoEnv = {
      BLAISEVUE_ECOSYSTEM_DIR: ecoDir,
      HOME: ecoHomeDir,
      USERPROFILE: ecoHomeDir,
    };

    const pkgSearchOut = runBv(['lib', 'search', 'demo-eco'], ecoAppDir, ecoEnv);
    assert.ok(pkgSearchOut.includes('demo-eco-pkg'), `Expected demo-eco-pkg in search output:\n${pkgSearchOut}`);

    runBv(['lib', 'install', 'demo-eco-pkg'], ecoAppDir, ecoEnv);
    const projLockPath = path.join(ecoAppDir, 'bv.lock');
    assert.ok(fs.existsSync(projLockPath), 'bv.lock must be created in project root after bv lib install');
    const projLock = JSON.parse(fs.readFileSync(projLockPath, 'utf8'));
    assert.equal(projLock.packages['demo-eco-pkg'].checksum, pkgHash, 'bv.lock package checksum must match canonical SHA-256');

    const libAuditOk = runBv(['lib', 'audit'], ecoAppDir, ecoEnv);
    assert.ok(libAuditOk.includes('[OK]') && libAuditOk.includes('demo-eco-pkg'), `Expected [OK] in bv lib audit:\n${libAuditOk}`);

    fs.appendFileSync(path.join(ecoAppDir, 'lib', 'demo-eco-pkg', 'DemoEco.pas'), '// tampered\n');
    let libAuditFailed = false;
    try {
      runBv(['lib', 'audit'], ecoAppDir, ecoEnv);
    } catch (err) {
      libAuditFailed = err.status !== 0 && String(err.stdout || '').includes('[TAMPERED]');
    }
    assert.ok(libAuditFailed, 'bv lib audit must exit non-zero and flag [TAMPERED] after modification');

    const toolSearchOut = runBv(['tool', 'search', 'demo-eco'], ecoAppDir, ecoEnv);
    assert.ok(toolSearchOut.includes('demo-eco-tool'), `Expected demo-eco-tool in search output:\n${toolSearchOut}`);

    runBv(['tool', 'install', 'demo-eco-tool'], ecoAppDir, ecoEnv);
    const globalLockPath = path.join(ecoHomeDir, '.blaisevue', 'bv.lock');
    assert.ok(fs.existsSync(globalLockPath), 'global bv.lock must be created after bv tool install');
    const globalLock = JSON.parse(fs.readFileSync(globalLockPath, 'utf8'));
    assert.equal(globalLock.tools['demo-eco-tool'].checksum, toolHash, 'global bv.lock tool checksum must match canonical SHA-256');

    const toolAuditOk = runBv(['tool', 'audit'], ecoAppDir, ecoEnv);
    assert.ok(toolAuditOk.includes('[OK]') && toolAuditOk.includes('demo-eco-tool'), `Expected [OK] in bv tool audit:\n${toolAuditOk}`);

    fs.appendFileSync(path.join(ecoHomeDir, '.blaisevue', 'tools', 'demo-eco-tool', 'run.py'), '# tampered\n');
    let toolAuditFailed = false;
    try {
      runBv(['tool', 'audit'], ecoAppDir, ecoEnv);
    } catch (err) {
      toolAuditFailed = err.status !== 0 && String(err.stdout || '').includes('[TAMPERED]');
    }
    assert.ok(toolAuditFailed, 'bv tool audit must exit non-zero and flag [TAMPERED] after modification');

    // 13b. ESM subpath importmap exports (e.g. three/addons/* -> examples/jsm/*) + peerDependencies notice
    const peerAppDir = path.join(tmpBase, 'eco_peer_app');
    runBv(['create', 'eco_peer_app'], tmpBase, ecoEnv);
    const mockThreeDir = path.join(peerAppDir, 'node_modules', 'mock-three');
    fs.mkdirSync(path.join(mockThreeDir, 'build'), { recursive: true });
    fs.mkdirSync(path.join(mockThreeDir, 'examples', 'jsm', 'controls'), { recursive: true });
    fs.writeFileSync(
      path.join(mockThreeDir, 'package.json'),
      JSON.stringify({
        name: 'mock-three',
        version: '0.170.0',
        type: 'module',
        exports: {
          '.': { import: './build/mock-three.module.js' },
          './addons/*': './examples/jsm/*',
        },
      }, null, 2) + '\n',
      'utf8'
    );
    fs.writeFileSync(path.join(mockThreeDir, 'build', 'mock-three.module.js'), 'export const REVISION = "170";\n', 'utf8');
    fs.writeFileSync(path.join(mockThreeDir, 'examples', 'jsm', 'controls', 'OrbitControls.js'), 'export class OrbitControls {}\n', 'utf8');
    const peerProjPkg = JSON.parse(fs.readFileSync(path.join(peerAppDir, 'package.json'), 'utf8'));
    peerProjPkg.dependencies = { ...(peerProjPkg.dependencies || {}), 'mock-three': '0.170.0' };
    fs.writeFileSync(path.join(peerAppDir, 'package.json'), JSON.stringify(peerProjPkg, null, 2) + '\n', 'utf8');
    runBv(['npm', 'sync'], peerAppDir, ecoEnv);
    runBv(['build'], peerAppDir, ecoEnv);
    const peerDistHtml = fs.readFileSync(path.join(peerAppDir, 'dist', 'index.html'), 'utf8');
    assert.ok(peerDistHtml.includes('"mock-three": "./js/vendor/mock-three/build/mock-three.module.js'), `Missing mock-three root importmap entry:\n${peerDistHtml}`);
    assert.ok(peerDistHtml.includes('"mock-three/addons/": "./js/vendor/mock-three/examples/jsm/"'), `Missing mock-three/addons/ subpath importmap entry:\n${peerDistHtml}`);
    assert.ok(fs.existsSync(path.join(peerAppDir, 'dist', 'js', 'vendor', 'mock-three', 'examples', 'jsm', 'controls', 'OrbitControls.js')), 'Missing copied OrbitControls.js addon asset');

    // Verify peerDependencies notice in bv lib install when BLAISEVUE_SKIP_PEER_NPM=1
    const peerPkgDir = path.join(ecoDir, 'packages', 'demo-peer-pkg');
    fs.mkdirSync(peerPkgDir, { recursive: true });
    fs.writeFileSync(
      path.join(peerPkgDir, 'package.json'),
      JSON.stringify({ name: 'demo-peer-pkg', version: '1.0.0', description: 'Peer dep test', license: 'MIT', peerDependencies: { 'fake-three': '>=1.0.0' } }, null, 2) + '\n',
      'utf8'
    );
    const peerPkgHash = computeEcoChecksum(peerPkgDir);
    const regIdxObj = JSON.parse(fs.readFileSync(path.join(ecoDir, 'registry', 'index.json'), 'utf8'));
    regIdxObj.packages.push({
      name: 'demo-peer-pkg',
      version: '1.0.0',
      description: 'Peer dep test',
      author: 'Test',
      license: 'MIT',
      language: 'pascal',
      classification: 'community',
      subdir: 'packages/demo-peer-pkg',
      checksum: peerPkgHash,
    });
    fs.writeFileSync(path.join(ecoDir, 'registry', 'index.json'), JSON.stringify(regIdxObj, null, 2) + '\n', 'utf8');
    const peerInstallOut = runBv(['lib', 'install', 'demo-peer-pkg'], peerAppDir, { ...ecoEnv, BLAISEVUE_SKIP_PEER_NPM: '1' });
    assert.ok(peerInstallOut.includes('requires npm package "fake-three"'), `Expected peerDependencies notice, got:\n${peerInstallOut}`);

    console.log('[PASS] 13/13 Registry v1.0, canonical SHA-256, bv.lock, audit, subpath importmap & peerDeps');
  } finally {
    await Promise.all(children.map(stopChild));
    fs.rmSync(tmpBase, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
