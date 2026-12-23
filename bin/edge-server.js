// BlaiseEdge WASI & Native Pascal Serverless Edge Gateway (zero external dependencies)
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { WASI } from 'node:wasi';

function getArg(flag, fallback) {
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === flag && argv[i + 1]) return argv[i + 1];
    if (argv[i].startsWith(flag + '=')) return argv[i].slice(flag.length + 1);
  }
  return fallback;
}

const PORT = parseInt(getArg('--port', process.env.PORT || '8787'), 10);
const ROOT_DIR = path.resolve(getArg('--dir', process.cwd()));
const EDGE_DIST_DIR = path.join(ROOT_DIR, 'dist', 'edge');
const WASM_PATH = path.join(EDGE_DIST_DIR, 'server.wasm');
const NATIVE_EXE = path.join(
  EDGE_DIST_DIR,
  process.platform === 'win32' ? 'server-native.exe' : 'server-native'
);

let cachedWasmKey = '';
let cachedWasmModule = null;

async function getCompiledWasmModule() {
  const st = fs.statSync(WASM_PATH);
  const key = `${st.mtimeMs}:${st.size}`;
  if (cachedWasmModule && cachedWasmKey === key) return cachedWasmModule;
  const bytes = fs.readFileSync(WASM_PATH);
  cachedWasmModule = await WebAssembly.compile(bytes);
  cachedWasmKey = key;
  return cachedWasmModule;
}

async function runWasiWorker(reqJson) {
  const tmpDir = os.tmpdir();
  const token = crypto.randomBytes(6).toString('hex');
  const inFile = path.join(tmpDir, `bv-edge-in-${token}.json`);
  const outFile = path.join(tmpDir, `bv-edge-out-${token}.json`);
  const errFile = path.join(tmpDir, `bv-edge-err-${token}.log`);

  fs.writeFileSync(inFile, reqJson, 'utf8');
  fs.writeFileSync(outFile, '', 'utf8');
  fs.writeFileSync(errFile, '', 'utf8');

  let inFd = -1;
  let outFd = -1;
  let errFd = -1;
  try {
    const mod = await getCompiledWasmModule();
    inFd = fs.openSync(inFile, 'r');
    outFd = fs.openSync(outFile, 'w');
    errFd = fs.openSync(errFile, 'w');
    try {
      const wasi = new WASI({
        version: 'preview1',
        args: ['server.wasm'],
        env: {},
        stdin: inFd,
        stdout: outFd,
        stderr: errFd
      });
      const instance = await WebAssembly.instantiate(mod, wasi.getImportObject());
      wasi.start(instance);
    } finally {
      if (inFd !== -1) try { fs.closeSync(inFd); } catch {}
      if (outFd !== -1) try { fs.closeSync(outFd); } catch {}
      if (errFd !== -1) try { fs.closeSync(errFd); } catch {}
    }
    return {
      runtime: 'wasm32-wasi',
      stdout: fs.readFileSync(outFile, 'utf8'),
      stderr: fs.readFileSync(errFile, 'utf8'),
      exitCode: 0
    };
  } finally {
    for (const f of [inFile, outFile, errFile]) {
      try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch {}
    }
  }
}

function runNativeFallback(reqJson) {
  const res = spawnSync(NATIVE_EXE, [], {
    input: reqJson,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
    timeout: 10000
  });
  return {
    runtime: 'native-pascal',
    stdout: res.stdout || '',
    stderr: res.stderr || (res.error ? res.error.message : ''),
    exitCode: typeof res.status === 'number' ? res.status : 1
  };
}

const MAX_EDGE_BODY_BYTES = 2 * 1024 * 1024;

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;
    req.on('data', (c) => {
      if (settled) return;
      totalBytes += c.length;
      if (totalBytes > MAX_EDGE_BODY_BYTES) {
        settled = true;
        const err = new Error('Payload too large');
        err.statusCode = 413;
        req.destroy();
        reject(err);
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!settled) {
        settled = true;
        resolve(Buffer.concat(chunks).toString('utf8'));
      }
    });
    req.on('error', (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
  });
}

function sanitizeHttpHeaderToken(v) {
  return String(v || '').replace(/[\r\n\0]/g, '').trim();
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': '*'
    });
    res.end();
    return;
  }

  const startedAt = process.hrtime.bigint();
  try {
    const rawUrl = req.url || '/';
    const qIdx = rawUrl.indexOf('?');
    const reqPath = qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl;
    const reqQuery = qIdx >= 0 ? rawUrl.slice(qIdx + 1) : '';
    const body = await readRequestBody(req);

    const envelope = JSON.stringify({
      method: req.method || 'GET',
      path: reqPath || '/',
      query: reqQuery,
      headers: req.headers || {},
      body: body || '',
      remoteAddr: (req.socket && req.socket.remoteAddress) || '127.0.0.1'
    });

    let execRes;
    if (fs.existsSync(WASM_PATH)) {
      execRes = await runWasiWorker(envelope);
    } else if (fs.existsSync(NATIVE_EXE)) {
      execRes = runNativeFallback(envelope);
    } else {
      res.writeHead(503, {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*'
      });
      res.end(JSON.stringify({
        error: 'BlaiseEdge artifact not built',
        hint: 'Run "bv edge build" inside the project directory.'
      }));
      return;
    }

    const elapsedMs = (Number(process.hrtime.bigint() - startedAt) / 1e6).toFixed(3);
    const trimmedOut = (execRes.stdout || '').trim();
    let parsed;
    try {
      parsed = JSON.parse(trimmedOut);
    } catch {
      res.writeHead(500, {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Powered-By': 'BlaiseEdge',
        'X-BlaiseEdge-Runtime': execRes.runtime,
        'X-BlaiseEdge-Time-Ms': elapsedMs,
        'Access-Control-Allow-Origin': '*'
      });
      res.end(JSON.stringify({
        error: 'Invalid JSON envelope from Edge handler',
        exitCode: execRes.exitCode,
        stdout: trimmedOut.slice(0, 500),
        stderr: (execRes.stderr || '').slice(0, 500)
      }));
      return;
    }

    const status = parseInt(parsed.status || 200, 10) || 200;
    const rawOutHeaders = Object.assign(
      { 'Content-Type': 'application/json; charset=utf-8' },
      (parsed.headers && typeof parsed.headers === 'object') ? parsed.headers : {},
      {
        'X-Powered-By': 'BlaiseEdge',
        'X-BlaiseEdge-Runtime': execRes.runtime,
        'X-BlaiseEdge-Time-Ms': elapsedMs,
        'Access-Control-Allow-Origin': '*'
      }
    );
    const outHeaders = {};
    for (const [hk, hv] of Object.entries(rawOutHeaders)) {
      const cleanK = sanitizeHttpHeaderToken(hk);
      if (cleanK && /^[A-Za-z0-9-]+$/.test(cleanK)) {
        outHeaders[cleanK] = sanitizeHttpHeaderToken(hv);
      }
    }
    const outBody = typeof parsed.body === 'string'
      ? parsed.body
      : JSON.stringify(parsed.body !== undefined ? parsed.body : {});

    res.writeHead(status, outHeaders);
    res.end(outBody);
  } catch (err) {
    const elapsedMs = (Number(process.hrtime.bigint() - startedAt) / 1e6).toFixed(3);
    const statusCode = (err && err.statusCode === 413) ? 413 : 500;
    res.writeHead(statusCode, {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Powered-By': 'BlaiseEdge',
      'X-BlaiseEdge-Time-Ms': elapsedMs,
      'Access-Control-Allow-Origin': '*'
    });
    res.end(JSON.stringify({ error: err && err.message ? err.message : String(err) }));
  }
});

function shutdown() {
  try { server.close(() => process.exit(0)); } catch { process.exit(0); }
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(PORT, () => {
  const mode = fs.existsSync(WASM_PATH)
    ? `wasm32-wasi (${path.basename(WASM_PATH)})`
    : (fs.existsSync(NATIVE_EXE) ? `native-pascal (${path.basename(NATIVE_EXE)})` : 'unbuilt');
  console.log(`=== BlaiseEdge Serverless Gateway ===`);
  console.log(`  Listening : http://localhost:${PORT}`);
  console.log(`  Runtime   : ${mode}`);
});
