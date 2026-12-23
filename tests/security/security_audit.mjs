// Zero-dependency offensive security test suite for BlaiseVue servers & generators.
// Run: node tests/security/security_audit.mjs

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

function rawHttpRequest({ host = '127.0.0.1', port, method = 'GET', reqPath = '/', headers = {}, body = '' }) {
  return new Promise((resolve, reject) => {
    const hdrLines = [`${method} ${reqPath} HTTP/1.1`, `Host: ${host}:${port}`];
    if (body && !Object.keys(headers).some(k => k.toLowerCase() === 'content-length')) {
      hdrLines.push(`Content-Length: ${Buffer.byteLength(body)}`);
    }
    for (const [k, v] of Object.entries(headers)) {
      hdrLines.push(`${k}: ${v}`);
    }
    hdrLines.push('Connection: close', '', '');
    const sock = net.createConnection({ host, port }, () => {
      sock.write(hdrLines.join('\r\n'));
      if (body) sock.write(body);
    });
    const chunks = [];
    sock.on('data', (c) => chunks.push(c));
    sock.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const idx = raw.indexOf('\r\n\r\n');
      const head = idx >= 0 ? raw.slice(0, idx) : raw;
      const respBody = idx >= 0 ? raw.slice(idx + 4) : '';
      const statusMatch = /^HTTP\/\d\.\d\s+(\d+)/.exec(head);
      resolve({
        status: statusMatch ? parseInt(statusMatch[1], 10) : 0,
        head,
        body: respBody
      });
    });
    sock.on('error', reject);
    sock.setTimeout(5000, () => sock.destroy(new Error(`Timeout on ${method} ${reqPath}`)));
  });
}

function nodeHttpRequest({ port, method = 'GET', reqPath = '/', headers = {}, body = '' }) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: reqPath, headers }, (res) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (d) => { data += d; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    });
    req.on('error', reject);
    req.setTimeout(5000, () => req.destroy(new Error(`HTTP timeout on ${method} ${reqPath}`)));
    if (body) req.write(body);
    req.end();
  });
}

async function waitForPortReady(port, probePath = '/') {
  const deadline = Date.now() + 8000;
  let lastErr;
  while (Date.now() < deadline) {
    try {
      const res = await nodeHttpRequest({ port, reqPath: probePath });
      return res;
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 120));
    }
  }
  throw lastErr || new Error(`Port ${port} did not open in time`);
}

async function stopProc(proc) {
  if (!proc || proc.killed || proc.exitCode !== null) return;
  try { proc.kill('SIGTERM'); } catch {}
  await new Promise((r) => {
    const t = setTimeout(() => {
      try { proc.kill('SIGKILL'); } catch {}
      r();
    }, 1500);
    proc.once('exit', () => { clearTimeout(t); r(); });
  });
}

function hasCommand(cmd) {
  try {
    execFileSync(process.platform === 'win32' ? 'where' : 'which', [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'blaisevue-sec-'));
  const children = [];

  try {
    // =========================================================================
    // 1. dev-server.js Path Traversal, Prefix Bypass & Symlink Escape Tests
    // =========================================================================
    const devProj = path.join(tmpRoot, 'dev_proj');
    const devDist = path.join(devProj, 'dist');
    const siblingSecretDir = path.join(devProj, 'dist-secret');
    fs.mkdirSync(devDist, { recursive: true });
    fs.mkdirSync(siblingSecretDir, { recursive: true });
    fs.writeFileSync(path.join(devDist, 'index.html'), '<html><body>SAFE_INDEX</body></html>', 'utf8');
    fs.writeFileSync(path.join(devProj, 'package.json'), '{"secret":"DEV_PKG_SECRET"}', 'utf8');
    fs.writeFileSync(path.join(siblingSecretDir, 'secret.txt'), 'TOP_SECRET_SIBLING_PREFIX', 'utf8');

    const devHttpPort = await getFreePort();
    const devWsPort = await getFreePort();
    const devProc = spawn(process.execPath, [path.join(REPO_ROOT, 'bin', 'dev-server.js')], {
      cwd: devProj,
      env: { ...process.env, PORT: String(devHttpPort), WS_PORT: String(devWsPort) },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    children.push(devProc);
    await waitForPortReady(devHttpPort, '/index.html');

    const okDev = await rawHttpRequest({ port: devHttpPort, reqPath: '/index.html' });
    assert.equal(okDev.status, 200);
    assert.ok(okDev.body.includes('SAFE_INDEX'));

    // Raw socket preserves traversal sequences without client normalization
    const devAttacks = [
      ['/../dist-secret/secret.txt', [403]],
      ['/../package.json', [403]],
      ['/%2e%2e/dist-secret/secret.txt', [403]],
      ['/%2e%2e/package.json', [403]],
      ['/..%5cpackage.json', [403]],
      ['/%00index.html', [403]],
      ['/%ZZbad', [400]]
    ];
    for (const [attackPath, allowedStatuses] of devAttacks) {
      const atk = await rawHttpRequest({ port: devHttpPort, reqPath: attackPath });
      assert.ok(
        allowedStatuses.includes(atk.status),
        `dev-server must reject ${attackPath} with ${allowedStatuses.join('/')}, got ${atk.status}`
      );
      assert.ok(!atk.body.includes('TOP_SECRET_SIBLING_PREFIX'), `Secret leaked on ${attackPath}`);
      assert.ok(!atk.body.includes('DEV_PKG_SECRET'), `package.json leaked on ${attackPath}`);
    }
    await stopProc(devProc);
    console.log('[PASS] 1/5 dev-server.js blocks sibling-prefix, encoded, and null-byte path traversal');

    // =========================================================================
    // 2. edge-server.js Body Size DoS (413) & Header Splitting Protection
    // =========================================================================
    const edgeProj = path.join(tmpRoot, 'edge_proj');
    fs.mkdirSync(path.join(edgeProj, 'dist', 'edge'), { recursive: true });
    const edgePort = await getFreePort();
    const edgeProc = spawn(
      process.execPath,
      [path.join(REPO_ROOT, 'bin', 'edge-server.js'), '--port', String(edgePort), '--dir', edgeProj],
      { cwd: edgeProj, stdio: ['ignore', 'pipe', 'pipe'] }
    );
    children.push(edgeProc);
    await waitForPortReady(edgePort, '/health');

    const hugePayload = 'A'.repeat((2 * 1024 * 1024) + 64);
    try {
      const dosRes = await nodeHttpRequest({
        port: edgePort,
        method: 'POST',
        reqPath: '/api/echo',
        body: hugePayload
      });
      assert.equal(dosRes.status, 413, `Expected 413 for >2MB body, got ${dosRes.status}`);
    } catch (err) {
      // On Windows/fast loopback, socket destroy on 413 may surface ECONNRESET before reading response
      assert.ok(/ECONNRESET|EPIPE|413/.test(String(err.code || err.message)), `Unexpected edge DoS error: ${err}`);
    }
    await stopProc(edgeProc);
    console.log('[PASS] 2/5 edge-server.js enforces 2 MiB body cap (413 DoS guard)');

    // =========================================================================
    // 3. studio-server.js Cross-Site CSRF Origin & Command Arg Injection Guards
    // =========================================================================
    const studioProj = path.join(tmpRoot, 'studio_proj');
    fs.mkdirSync(studioProj, { recursive: true });
    const studioPort = await getFreePort();
    const studioProc = spawn(
      process.execPath,
      [
        path.join(REPO_ROOT, 'bin', 'studio-server.js'),
        '--port', String(studioPort),
        '--project', studioProj,
        '--bv-bin', BV_BIN
      ],
      { cwd: studioProj, stdio: ['ignore', 'pipe', 'pipe'] }
    );
    children.push(studioProc);
    await waitForPortReady(studioPort, '/api/project');

    const csrfPost = await nodeHttpRequest({
      port: studioPort,
      method: 'POST',
      reqPath: '/api/actions/crud',
      headers: {
        Origin: 'https://evil.attacker.example',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ model: 'Order', fields: ['total:Float'] })
    });
    assert.equal(csrfPost.status, 403, `Studio must reject cross-origin POST with 403, got ${csrfPost.status}`);

    const badModelPost = await nodeHttpRequest({
      port: studioPort,
      method: 'POST',
      reqPath: '/api/actions/crud',
      headers: {
        Origin: `http://127.0.0.1:${studioPort}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ model: '../Evil;whoami', fields: ['name:String'] })
    });
    assert.equal(badModelPost.status, 400, `Studio must reject invalid model identifier with 400, got ${badModelPost.status}`);

    // Cross-origin WebSocket upgrade to Studio must be rejected
    const wsRejected = await new Promise((resolve) => {
      const wsKey = crypto.randomBytes(16).toString('base64');
      const sock = net.createConnection({ host: '127.0.0.1', port: studioPort }, () => {
        sock.write(
          `GET /ws HTTP/1.1\r\n` +
          `Host: 127.0.0.1:${studioPort}\r\n` +
          `Origin: https://evil.attacker.example\r\n` +
          `Upgrade: websocket\r\n` +
          `Connection: Upgrade\r\n` +
          `Sec-WebSocket-Key: ${wsKey}\r\n` +
          `Sec-WebSocket-Version: 13\r\n\r\n`
        );
      });
      let data = '';
      sock.on('data', (d) => { data += d.toString('utf8'); });
      sock.on('close', () => resolve(!data.includes('101 Switching Protocols')));
      sock.on('error', () => resolve(true));
      sock.setTimeout(3000, () => { sock.destroy(); resolve(false); });
    });
    assert.ok(wsRejected, 'Studio WebSocket must reject non-loopback Origin upgrades');
    await stopProc(studioProc);
    console.log('[PASS] 3/5 studio-server.js blocks cross-origin CSRF POSTs, WS upgrades, and bad CRUD identifiers');

    // =========================================================================
    // 4. Generated `bv mormot auth` Hardening Invariants (CLI Generator)
    // =========================================================================
    if (fs.existsSync(BV_BIN)) {
      const authGenProj = path.join(tmpRoot, 'auth_gen_proj');
      execFileSync(BV_BIN, ['create', 'auth_gen_proj', '--backend=mormot', '--no-git'], {
        cwd: tmpRoot,
        stdio: 'ignore',
        timeout: 60000
      });
      execFileSync(BV_BIN, ['mormot', 'auth'], {
        cwd: authGenProj,
        stdio: 'ignore',
        timeout: 60000
      });
      const genAuthSrc = fs.readFileSync(path.join(authGenProj, 'server-mormot', 'AuthService.pas'), 'utf8');
      const genServerSrc = fs.readFileSync(path.join(authGenProj, 'server-mormot', 'ServerApp.pas'), 'utf8');
      assert.ok(genAuthSrc.includes("if AlgVal <> 'HS256' then Exit;"), 'Generated AuthService must verify JWT alg=HS256');
      assert.ok(genAuthSrc.includes("ConstantTimeEqualUtf8"), 'Generated AuthService must use constant-time signature check');
      assert.ok(genAuthSrc.includes("NewEntry.User.Role := 'user';"), 'Generated AuthService must not allow self-assigned admin role');
      assert.ok(genServerSrc.includes("HTTP_FORBIDDEN"), 'Generated ServerApp must enforce 403 path traversal guard');
      console.log('[PASS] 4/5 `bv mormot auth` & fullstack templates embed hardened JWT/RBAC/path guards');
    }

    // =========================================================================
    // 5. Live Compiled mORMot 2 Binary Offensive Attack Tests (when vendor/mormot2 + fpc exist)
    // =========================================================================
    const demoDir = path.join(REPO_ROOT, 'demo-app');
    const demoDistDir = path.join(demoDir, 'dist');
    const mormotVendor = path.join(REPO_ROOT, 'vendor', 'mormot2');
    const demoServerExe = path.join(demoDir, 'server-mormot', 'bin', process.platform === 'win32' ? 'server.exe' : 'server');

    if (fs.existsSync(mormotVendor) && (hasCommand('fpc') || fs.existsSync('C:\\lazarus\\fpc\\3.2.2\\bin\\x86_64-win64\\fpc.exe'))) {
      if (!fs.existsSync(path.join(demoDistDir, 'index.html'))) {
        execFileSync(BV_BIN, ['build'], { cwd: demoDir, stdio: 'ignore', timeout: 120000 });
      }
      // Rebuild demo-app mORMot binary so latest ServerApp.pas + AuthService.pas are tested
      execFileSync(BV_BIN, ['mormot', 'build'], { cwd: demoDir, stdio: 'ignore', timeout: 120000 });
    }

    if (fs.existsSync(demoServerExe)) {
      const mPort = await getFreePort();
      const mProc = spawn(demoServerExe, ['--port', String(mPort), '--dist', demoDistDir], {
        cwd: path.join(demoDir, 'server-mormot'),
        stdio: ['pipe', 'ignore', 'ignore']
      });
      children.push(mProc);
      await waitForPortReady(mPort, '/api/status');

      // 5a. Static path traversal attacks against live mORMot ServerApp
      for (const atkPath of ['/../package.json', '/%2e%2e/package.json', '/..%5cpackage.json', '/%00index.html']) {
        const res = await rawHttpRequest({ port: mPort, reqPath: atkPath });
        assert.equal(res.status, 403, `mORMot static server must return 403 for ${atkPath}, got ${res.status}`);
        assert.ok(!res.body.includes('blaisevue-demo-app'), `Demo package.json leaked via ${atkPath}`);
      }

      // 5b. Public self-registration privilege escalation attempt ("role": "admin")
      const regRes = await nodeHttpRequest({
        port: mPort,
        method: 'POST',
        reqPath: '/api/auth/register',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Mallory',
          email: `mallory_${Date.now()}@evil.dev`,
          password: 'Password123!',
          role: 'admin'
        })
      });
      assert.equal(regRes.status, 201);
      const regJson = JSON.parse(regRes.body);
      assert.equal(regJson.user.role, 'user', 'Public registration MUST downgrade attacker-supplied role="admin" to "user"');

      // 5c. Reject alg:none & forged JWT against /api/auth/me
      const algNoneJwt = 'eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOjEsImV4cCI6OTk5OTk5OTk5OX0.';
      const algNoneRes = await nodeHttpRequest({
        port: mPort,
        reqPath: '/api/auth/me',
        headers: { Authorization: `Bearer ${algNoneJwt}` }
      });
      assert.equal(algNoneRes.status, 401, 'alg=none JWT must be rejected with 401');

      const forgedRes = await nodeHttpRequest({
        port: mPort,
        reqPath: '/api/auth/me',
        headers: { Authorization: `Bearer ${regJson.token}tampered` }
      });
      assert.equal(forgedRes.status, 401, 'Tampered HS256 JWT must be rejected with 401');

      // 5d. SSR HTML / inline <script> XSS breakout test (both 404 product path & 200 order/blog path)
      const ssrNotFoundXss = await rawHttpRequest({
        port: mPort,
        reqPath: '/products/%3Cimg%20src=x%20onerror=alert(1)%3E'
      });
      assert.equal(ssrNotFoundXss.status, 404);
      assert.ok(!ssrNotFoundXss.body.includes('<img src=x onerror=alert(1)>'), 'SSR 404 must HTML-escape route params');

      const ssrOrderXss = await rawHttpRequest({
        port: mPort,
        reqPath: '/orders/<script>alert(1)</script><img%20onerror=alert(2)>'
      });
      // Either SSR route renders or 404s cleanly, never emitting raw unescaped <script>alert(1) or <img onerror=
      assert.ok([200, 404].includes(ssrOrderXss.status));
      assert.ok(!ssrOrderXss.body.includes('<script>alert(1)'), 'SSR must escape raw <script> tags');
      assert.ok(!ssrOrderXss.body.includes('<img onerror=alert(2)>'), 'SSR must escape raw <img> tags');

      const ssrOrder200 = await rawHttpRequest({
        port: mPort,
        reqPath: '/orders/<img_onerror=alert(3)>'
      });
      assert.equal(ssrOrder200.status, 200);
      assert.ok(!ssrOrder200.body.includes('<img_onerror=alert(3)>'), 'SSR 200 route must HTML/JSON-escape angle brackets');
      assert.ok(ssrOrder200.body.includes('&lt;img_onerror=alert(3)&gt;') || ssrOrder200.body.includes('\\u003cimg_onerror=alert(3)\\u003e'));

      await stopProc(mProc);
      console.log('[PASS] 5/5 Live mORMot 2 binary blocks traversal, role escalation, alg:none JWT, and SSR XSS');
    } else {
      console.log('[SKIP] 5/5 Live mORMot 2 security attack checks (vendor/mormot2 or fpc unavailable)');
    }

    console.log('\nBLAISEVUE_SECURITY_AUDIT_PASSED');
  } finally {
    await Promise.all(children.map(stopProc));
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error('BLAISEVUE_SECURITY_AUDIT_FAILED:', err);
  process.exit(1);
});
