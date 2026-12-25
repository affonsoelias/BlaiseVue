// BlaiseVue Project Security Auditor (zero-dependency Node.js CLI helper for `bv test security`)
// Audits any BlaiseVue application's frontend, backend (mORMot 2 / Zephyr), static dist/,
// environment hygiene, npm dependencies, and live built server endpoints.

import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseArgs(argv) {
  let projectDir = process.cwd();
  let sdkDir = path.resolve(__dirname, '..');
  let strict = false;
  for (const arg of argv) {
    if (arg === '--strict') strict = true;
    else if (arg.startsWith('--project=')) projectDir = path.resolve(arg.slice('--project='.length));
    else if (arg.startsWith('--sdk=')) sdkDir = path.resolve(arg.slice('--sdk='.length));
  }
  return { projectDir, sdkDir, strict };
}

function collectFiles(dir, exts, ignoreDirs = new Set(['node_modules', 'dist', 'generated', '.bv-cache', '.git', 'bin', 'lib'])) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const ent of entries) {
    if (ignoreDirs.has(ent.name)) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      out.push(...collectFiles(full, exts, ignoreDirs));
    } else if (ent.isFile()) {
      const low = ent.name.toLowerCase();
      if (exts.some((e) => low.endsWith(e))) out.push(full);
    }
  }
  return out;
}

function stripSingleLineComments(line) {
  let inSq = false;
  let inDq = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "'" && !inDq) inSq = !inSq;
    else if (ch === '"' && !inSq && line[i - 1] !== '\\') inDq = !inDq;
    else if (!inSq && !inDq && ch === '/' && line[i + 1] === '/') {
      return line.slice(0, i);
    }
  }
  return line;
}

function stripBraceAndBlockComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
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

function rawHttpGet(port, reqPath, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const hdrs = [
      `GET ${reqPath} HTTP/1.1`,
      `Host: 127.0.0.1:${port}`,
      ...Object.entries(extraHeaders).map(([k, v]) => `${k}: ${v}`),
      'Connection: close',
      '',
      ''
    ];
    const sock = net.createConnection({ host: '127.0.0.1', port }, () => {
      sock.write(hdrs.join('\r\n'));
    });
    const chunks = [];
    sock.on('data', (c) => chunks.push(c));
    sock.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const idx = raw.indexOf('\r\n\r\n');
      const head = idx >= 0 ? raw.slice(0, idx) : raw;
      const body = idx >= 0 ? raw.slice(idx + 4) : '';
      const m = /^HTTP\/\d\.\d\s+(\d+)/.exec(head);
      resolve({ status: m ? parseInt(m[1], 10) : 0, head, body });
    });
    sock.on('error', reject);
    sock.setTimeout(5000, () => sock.destroy(new Error(`Timeout on GET ${reqPath}`)));
  });
}

async function waitForPort(port, probePath = '/') {
  const deadline = Date.now() + 8000;
  let lastErr;
  while (Date.now() < deadline) {
    try {
      await new Promise((resolve, reject) => {
        const req = http.request({ host: '127.0.0.1', port, path: probePath, method: 'GET' }, (res) => {
          res.resume();
          res.on('end', resolve);
        });
        req.on('error', reject);
        req.setTimeout(1500, () => req.destroy(new Error('probe timeout')));
        req.end();
      });
      return;
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 120));
    }
  }
  throw lastErr || new Error(`Server did not listen on port ${port}`);
}

async function stopProc(proc) {
  if (!proc || proc.exitCode !== null) return;
  try {
    if (proc.stdin && !proc.stdin.destroyed) {
      proc.stdin.write('\n');
      proc.stdin.end();
    }
  } catch { }
  try { proc.kill('SIGTERM'); } catch { }
  await new Promise((resolve) => {
    const t = setTimeout(() => {
      try { proc.kill('SIGKILL'); } catch { }
      resolve();
    }, 1500);
    proc.once('exit', () => { clearTimeout(t); resolve(); });
  });
}

function createReporter(projectDir, strict) {
  const passes = [];
  const warnings = [];
  const failures = [];
  const infos = [];
  const rel = (p) => path.relative(projectDir, p) || '.';
  return {
    rel,
    pass(msg) {
      passes.push(msg);
      console.log(`[PASS] ${msg}`);
    },
    info(msg) {
      infos.push(msg);
      console.log(`[INFO] ${msg}`);
    },
    warn(msg, fix = '') {
      warnings.push({ msg, fix });
      console.log(`[${strict ? 'FAIL' : 'WARN'}] ${msg}`);
      if (fix) console.log(`       Fix: ${fix}`);
    },
    fail(msg, fix = '') {
      failures.push({ msg, fix });
      console.log(`[FAIL] ${msg}`);
      if (fix) console.log(`       Fix: ${fix}`);
    },
    summarize() {
      console.log('');
      console.log(
        `Security Audit Summary: ${passes.length} passed | ${warnings.length} warning(s) | ${failures.length} critical failure(s)` +
        (strict ? ' [strict]' : '')
      );
      if (failures.length > 0) return 1;
      if (strict && warnings.length > 0) return 1;
      return 0;
    }
  };
}

function scanFrontend(projectDir, rep) {
  const srcDir = path.join(projectDir, 'src');
  const files = collectFiles(srcDir, ['.bv', '.pas']);
  if (files.length === 0) {
    rep.info('Frontend SAST: no .bv/.pas files found under src/');
    return;
  }

  let issueCount = 0;
  for (const file of files) {
    const raw = fs.readFileSync(file, 'utf8');
    const clean = stripBraceAndBlockComments(raw);
    const lines = clean.split(/\r?\n/);
    const relPath = rep.rel(file);

    for (let idx = 0; idx < lines.length; idx++) {
      const code = stripSingleLineComments(lines[idx]);
      if (!code.trim()) continue;
      const loc = `${relPath}:${idx + 1}`;

      if (/\ballowEval\s*:=\s*true\b/i.test(code)) {
        issueCount++;
        rep.fail(
          `Frontend SAST (${loc}): Studio bridge allowEval := True enables remote code execution`,
          'Remove allowEval := True (BlaiseStudio keeps it disabled by default).'
        );
      }
      if (/\b(?:innerHTML|outerHTML)\s*=/.test(code)) {
        issueCount++;
        rep.fail(
          `Frontend SAST (${loc}): Direct DOM HTML assignment (.innerHTML / .outerHTML) risks XSS`,
          'Use declarative {{ expr }} / v-text bindings instead of raw HTML injection.'
        );
      }
      if (/\bdocument\.write\s*\(/i.test(code)) {
        issueCount++;
        rep.fail(
          `Frontend SAST (${loc}): document.write() detected (DOM XSS sink)`,
          'Render state through BlaiseVue reactive templates instead.'
        );
      }
      if (/(?:href|src|action|formaction)\s*=\s*["']\s*javascript:/i.test(code)) {
        issueCount++;
        rep.fail(
          `Frontend SAST (${loc}): Hardcoded javascript: URL in template attribute`,
          'Use an @click handler method instead of a javascript: URI.'
        );
      }
      if (/(?:^|[^\w.])(?:eval\s*\(|new\s+Function\s*\()/i.test(code)) {
        issueCount++;
        rep.fail(
          `Frontend SAST (${loc}): Dynamic eval() / new Function() call inside component code`,
          'Replace dynamic code evaluation with static Pascal/TS logic.'
        );
      }
      if (/\b(?:b-html|v-html)\s*=/.test(code)) {
        rep.warn(
          `Frontend SAST (${loc}): Raw HTML directive (b-html/v-html) detected`,
          'Ensure only strictly trusted/sanitized HTML is rendered, or use {{ text }} interpolation.'
        );
      }
    }
  }

  if (issueCount === 0) {
    rep.pass(`Frontend SAST (${files.length} file(s) scanned): no XSS/RCE sinks detected`);
  }
}

function scanMormotBackend(projectDir, rep) {
  const candidates = [path.join(projectDir, 'server-mormot'), path.join(projectDir, 'server')];
  const mormotDir = candidates.find((d) => fs.existsSync(d));
  if (!mormotDir) return;

  const files = collectFiles(mormotDir, ['.pas', '.lpr', '.dpr']);
  if (files.length === 0) return;

  let bad = 0;
  const serverAppPath = files.find((f) => path.basename(f).toLowerCase() === 'serverapp.pas');
  if (serverAppPath) {
    const src = fs.readFileSync(serverAppPath, 'utf8');
    const servesStatic = /FDistPath|Static/i.test(src) && /FileExists|FileFromString|TFileStream/i.test(src);
    if (servesStatic) {
      const hasTraversalCheck = /HTTP_FORBIDDEN/.test(src) && /Pos\('\.\.'/.test(src);
      if (!hasTraversalCheck) {
        bad++;
        rep.fail(
          `mORMot SAST (${rep.rel(serverAppPath)}): Static file handler lacks path traversal guard (Pos('..') + HTTP_FORBIDDEN)`,
          'Reject CleanUrl containing "..", "%2e%2e", "\\", or null bytes with HTTP_FORBIDDEN before reading files.'
        );
      }
    }
    if (/Access-Control-Allow-Origin:\s*\*/i.test(src)) {
      rep.warn(
        `mORMot SAST (${rep.rel(serverAppPath)}): Wildcard CORS header "Access-Control-Allow-Origin: *" detected`,
        'Restrict CORS origin to your production domain via BLAISE_CORS_ORIGIN or explicit origin checks before deploy.'
      );
    }
  }

  const authPath = files.find((f) => path.basename(f).toLowerCase() === 'authservice.pas');
  if (authPath) {
    const src = fs.readFileSync(authPath, 'utf8');
    if (src.includes('bv_salt_2026_') && !src.includes('Pbkdf2HmacSha256')) {
      bad++;
      rep.fail(
        `mORMot SAST (${rep.rel(authPath)}): Legacy fixed-salt SHA-256 password hash detected`,
        'Upgrade AuthService.pas with `bv mormot auth --force` (uses per-user 16-byte CSPRNG salt + 10,000-iter PBKDF2).'
      );
    }
    if (/ARole\s*=\s*'admin'/i.test(src) && /RegisterUser/i.test(src) && !/Self-registration/i.test(src) && !/LowRole\s*:=\s*'user'/i.test(src)) {
      bad++;
      rep.fail(
        `mORMot SAST (${rep.rel(authPath)}): Potential unguarded privilege escalation in RegisterUser`,
        'Force self-registered users to role "user" and reserve elevated roles for server-side admin endpoints.'
      );
    }
  }

  const rpcPath = files.find((f) => path.basename(f).toLowerCase() === 'rpcservice.pas');
  if (rpcPath && authPath) {
    const rpcSrc = fs.readFileSync(rpcPath, 'utf8');
    if (/RegisterMethod\s*\(/i.test(rpcSrc) && !/RequireAuth\s*\(/i.test(rpcSrc)) {
      rep.warn(
        `mORMot SAST (${rep.rel(rpcPath)}): AuthService is present but RpcService has no RequireAuth() checks`,
        'Call FAuthService.RequireAuth(Ctxt, HttpResult) before handling sensitive RPC procedures.'
      );
    }
  }

  if (bad === 0) {
    rep.pass(`mORMot Backend SAST (${files.length} file(s) under ${rep.rel(mormotDir)}): traversal & auth guards verified`);
  }
}

function scanZephyrBackend(projectDir, rep) {
  const zDir = fs.existsSync(path.join(projectDir, 'server-zephyr'))
    ? path.join(projectDir, 'server-zephyr')
    : (fs.existsSync(path.join(projectDir, 'zephyr.toml')) ? projectDir : null);
  if (!zDir) return;

  const files = collectFiles(zDir, ['.dels']);
  if (files.length === 0) return;

  let bad = 0;
  for (const file of files) {
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    const relPath = rep.rel(file);
    for (let idx = 0; idx < lines.length; idx++) {
      const code = stripSingleLineComments(lines[idx]);
      if (!code.trim()) continue;
      const loc = `${relPath}:${idx + 1}`;

      if (/\bRedirect\s*\(/.test(code) && !/\bSafeRedirect\s*\(/.test(code) && /\breq\.(?:Query|Param|Header)\b/.test(code)) {
        bad++;
        rep.fail(
          `Zephyr SAST (${loc}): Tainted Redirect(...) using user input`,
          'Use SafeRedirect(ctx, target, fallback) to block Open Redirects.'
        );
      }
      if (/\bClient(?:Get|Post|RequestRaw)\s*\(/.test(code) && !/\bClientSafe/.test(code) && /\breq\./.test(code)) {
        bad++;
        rep.fail(
          `Zephyr SAST (${loc}): Outbound HTTP call using user-controlled URL without SSRF guard`,
          'Use ClientSafeGet / ClientSafeRequestRaw / IsSafeOutboundUrl before calling external hosts.'
        );
      }
      if (/\b(?:DbQuery|DbExec|SqlQuery|SqlExec)\s*\(/.test(code) && /\+/.test(code) && /\breq\./.test(code)) {
        bad++;
        rep.fail(
          `Zephyr SAST (${loc}): Potential SQL injection from concatenating request data`,
          'Use parameterized $1, $2 placeholders instead of string concatenation.'
        );
      }
      if (/\bMiddlewareCors\s*\(\s*["']\*["']/.test(code)) {
        rep.warn(
          `Zephyr SAST (${loc}): Hardcoded wildcard MiddlewareCors("*") detected`,
          'Read BLAISE_CORS_ORIGIN via Env.GetOr("BLAISE_CORS_ORIGIN", "*") or set an explicit origin in production.'
        );
      }
    }
  }

  const tomlPath = path.join(zDir, 'zephyr.toml');
  if (fs.existsSync(tomlPath)) {
    const toml = fs.readFileSync(tomlPath, 'utf8');
    if (/cors_origin\s*=\s*["']\*["']/.test(toml)) {
      rep.warn(
        `Zephyr Config (${rep.rel(tomlPath)}): Wildcard cors_origin = "*" configured`,
        'Set an explicit frontend origin before production deployment.'
      );
    }
  }

  if (bad === 0) {
    rep.pass(`Zephyr Backend SAST (${files.length} .dels file(s)): SSRF, Open Redirect & SQLi guards clean`);
  }
}

function scanSecretsAndArtifacts(projectDir, rep) {
  let bad = 0;
  const envPath = path.join(projectDir, '.env');
  const gitignorePath = path.join(projectDir, '.gitignore');
  if (fs.existsSync(envPath) && fs.existsSync(gitignorePath)) {
    const gi = fs.readFileSync(gitignorePath, 'utf8');
    const ignoresEnv = /^\s*\.env(?:\s|$|\*)/m.test(gi);
    if (!ignoresEnv) {
      bad++;
      rep.fail(
        '.env file exists in project root but is NOT listed in .gitignore',
        'Add `.env` to .gitignore immediately so secrets are never committed.'
      );
    }
  }

  const dockerfilePath = path.join(projectDir, 'Dockerfile');
  if (fs.existsSync(dockerfilePath)) {
    const dockerSrc = fs.readFileSync(dockerfilePath, 'utf8');
    if (!/^\s*USER\s+(?!root\b)\S+/m.test(dockerSrc)) {
      rep.warn(
        'Container SAST (Dockerfile): No non-root USER instruction found',
        'Add a non-root user (e.g. `USER blaise` or `USER 65532:65532`) before ENTRYPOINT.'
      );
    }
    const dockerIgnorePath = path.join(projectDir, '.dockerignore');
    if (!fs.existsSync(dockerIgnorePath) || !/^\s*\.env(?:\s|$|\*)/m.test(fs.readFileSync(dockerIgnorePath, 'utf8'))) {
      rep.warn(
        'Container SAST (Dockerfile): .dockerignore is missing `.env` exclusion',
        'Add `.env`, `.env.*`, `*.key`, `*.pem`, `*.sqlite`, and `*.db` to .dockerignore (or re-run `bv mormot docker`).'
      );
    }
  }

  const distDir = path.join(projectDir, 'dist');
  if (fs.existsSync(distDir)) {
    const dangerousDist = [];
    const stack = [distDir];
    while (stack.length > 0) {
      const cur = stack.pop();
      for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
        const full = path.join(cur, ent.name);
        if (ent.isDirectory()) {
          stack.push(full);
        } else if (ent.isFile()) {
          const low = ent.name.toLowerCase();
          if (
            low === '.env' ||
            low.startsWith('.env.') ||
            low.endsWith('.pem') ||
            low.endsWith('.key') ||
            low.endsWith('.pfx') ||
            low.endsWith('.p12') ||
            low.endsWith('.sqlite') ||
            low.endsWith('.db')
          ) {
            dangerousDist.push(rep.rel(full));
          }
        }
      }
    }
    if (dangerousDist.length > 0) {
      bad++;
      rep.fail(
        `Sensitive file(s) exposed inside static dist/ output: ${dangerousDist.join(', ')}`,
        'Remove secrets/databases from dist/ so static hosting never serves them publicly.'
      );
    }
  }

  if (bad === 0) {
    rep.pass('Secrets & Output Hygiene: no .env/key/db files exposed in dist/ or unignored .env');
  }
}

function auditDependencies(projectDir, rep) {
  const lockPath = path.join(projectDir, 'package-lock.json');
  const pkgPath = path.join(projectDir, 'package.json');
  if (!fs.existsSync(lockPath)) {
    if (fs.existsSync(pkgPath)) {
      rep.info('Dependency Audit: package.json found without package-lock.json (run `npm i --package-lock-only` to enable npm audit)');
    }
    return;
  }

  try {
    if (process.platform === 'win32') {
      execFileSync(
        process.env.ComSpec || 'cmd.exe',
        ['/d', '/s', '/c', 'npm audit --omit=dev --audit-level=high --json'],
        {
          cwd: projectDir,
          stdio: ['ignore', 'pipe', 'pipe'],
          timeout: 20000
        }
      );
    } else {
      execFileSync('npm', ['audit', '--omit=dev', '--audit-level=high', '--json'], {
        cwd: projectDir,
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 20000
      });
    }
    rep.pass('Dependency Audit (`npm audit --omit=dev --audit-level=high`): 0 high/critical vulnerabilities');
  } catch (err) {
    const out = String(err.stdout || '') + String(err.stderr || '') + String(err.message || '');
    if (err.code === 'ENOENT' || /ENOTFOUND|EAI_AGAIN|ETIMEDOUT|network|audit endpoint/i.test(out)) {
      rep.warn('Dependency Audit: npm audit unavailable or could not reach registry');
      return;
    }
    let vulnCount = 0;
    try {
      const parsed = JSON.parse(String(err.stdout || '{}'));
      const v = parsed?.metadata?.vulnerabilities || {};
      vulnCount = (v.high || 0) + (v.critical || 0);
    } catch { }
    rep.fail(
      `Dependency Audit: ${vulnCount > 0 ? vulnCount + ' high/critical' : 'high/critical'} npm vulnerability(ies) found`,
      'Run `npm audit --omit=dev` and `npm audit fix` in the project directory.'
    );
  }
}

async function probeLiveServers(projectDir, sdkDir, rep) {
  const distIndex = path.join(projectDir, 'dist', 'index.html');
  const devServerJs = path.join(sdkDir, 'bin', 'dev-server.js');
  if (fs.existsSync(distIndex) && fs.existsSync(devServerJs)) {
    const port = await getFreePort();
    const wsPort = await getFreePort();
    const proc = spawn(process.execPath, [devServerJs], {
      cwd: projectDir,
      env: { ...process.env, PORT: String(port), WS_PORT: String(wsPort) },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    try {
      await waitForPort(port, '/');
      const probes = ['/../package.json', '/%2e%2e/package.json', '/assets/..%2f..%2fpackage.json'];
      let leaked = false;
      for (const p of probes) {
        const res = await rawHttpGet(port, p);
        if (res.status === 200 && res.body.includes('"name"')) {
          leaked = true;
          rep.fail(`Live Static Probe: ${p} leaked package.json with HTTP 200`);
        }
      }
      if (!leaked) {
        rep.pass('Live Static Server Probe (dist/): blocked path traversal probes (../, %2e%2e, ..%2f)');
      }
    } finally {
      await stopProc(proc);
    }
  } else {
    rep.info('Live Static Server Probe skipped (run `bv build` first to test built dist/ HTTP serving)');
  }

  const mormotBinCandidates = [
    path.join(projectDir, 'server-mormot', 'bin', process.platform === 'win32' ? 'server.exe' : 'server'),
    path.join(projectDir, 'server', 'bin', process.platform === 'win32' ? 'server.exe' : 'server')
  ];
  const mormotBin = mormotBinCandidates.find((p) => fs.existsSync(p));
  if (mormotBin) {
    const port = await getFreePort();
    const distDir = path.join(projectDir, 'dist');
    const proc = spawn(mormotBin, ['--port', String(port), '--dist', distDir], {
      cwd: path.dirname(mormotBin),
      env: { ...process.env, PORT: String(port), BLAISE_JWT_SECRET: 'bv_audit_ephemeral_secret_2026_x9!' },
      stdio: ['pipe', 'pipe', 'pipe']
    });
    try {
      await waitForPort(port, '/api/status');
      const trav = await rawHttpGet(port, '/%2e%2e/package.json');
      if (trav.status === 200 && trav.body.includes('"name"')) {
        rep.fail(`Live mORMot Probe (${rep.rel(mormotBin)}): path traversal returned HTTP 200`);
      } else {
        const fakeHdr = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
        const fakePay = Buffer.from(JSON.stringify({ sub: '1', role: 'admin', exp: 2524608000 })).toString('base64url');
        const meRes = await rawHttpGet(port, '/api/auth/me', { Authorization: `Bearer ${fakeHdr}.${fakePay}.` });
        if (meRes.status === 200) {
          rep.fail(`Live mORMot Probe (${rep.rel(mormotBin)}): forged alg:none JWT accepted on /api/auth/me`);
        } else {
          rep.pass(`Live mORMot Binary Probe (${rep.rel(mormotBin)}): blocks traversal & rejects forged alg:none JWT`);
        }
      }
    } catch (err) {
      rep.warn(`Live mORMot Probe (${rep.rel(mormotBin)}): could not start probe (${err.message})`);
    } finally {
      await stopProc(proc);
    }
  }
}

async function main() {
  const { projectDir, sdkDir, strict } = parseArgs(process.argv.slice(2));
  console.log(`=== BlaiseVue Project Security Audit (${projectDir}) ===`);
  const rep = createReporter(projectDir, strict);

  scanFrontend(projectDir, rep);
  scanMormotBackend(projectDir, rep);
  scanZephyrBackend(projectDir, rep);
  scanSecretsAndArtifacts(projectDir, rep);
  auditDependencies(projectDir, rep);
  await probeLiveServers(projectDir, sdkDir, rep);

  process.exit(rep.summarize());
}

main().catch((err) => {
  console.error('SECURITY_AUDIT_ERROR:', err);
  process.exit(1);
});
