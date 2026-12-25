// BlaiseVue Studio - Developer Cockpit, ER Database Modeler & Telemetry Hub
import http from 'http';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';

// Command line arguments parsing
let PORT = 9000;
let MORMOT_PORT = 8090;
let BV_BIN_ARG = '';
let ROOT_DIR = process.cwd();

const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--port' && args[i + 1]) {
    PORT = parseInt(args[i + 1], 10);
    i++;
  } else if (args[i] === '--mormot-port' && args[i + 1]) {
    MORMOT_PORT = parseInt(args[i + 1], 10);
    i++;
  } else if (args[i] === '--bv-bin' && args[i + 1]) {
    BV_BIN_ARG = args[i + 1];
    i++;
  } else if (args[i] === '--project' && args[i + 1]) {
    ROOT_DIR = path.resolve(args[i + 1]);
    i++;
  }
}
if (process.env.STUDIO_PORT) {
  PORT = parseInt(process.env.STUDIO_PORT, 10);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STUDIO_DIR = path.resolve(__dirname, 'studio');
const STUDIO_HTML_PATH = path.join(STUDIO_DIR, 'index.html');
const SCHEMA_FILE_PATH = path.join(ROOT_DIR, '.blaise-schema.json');

function resolveBvBinary() {
  if (BV_BIN_ARG && fs.existsSync(BV_BIN_ARG)) return BV_BIN_ARG;
  const winCandidate = path.join(__dirname, 'bv.exe');
  if (fs.existsSync(winCandidate)) return winCandidate;
  const unixCandidate = path.join(__dirname, 'bv');
  if (fs.existsSync(unixCandidate)) return unixCandidate;
  return 'bv';
}
const BV_BIN = resolveBvBinary();

function resolveMormotPort() {
  if (args.includes('--mormot-port')) return MORMOT_PORT;
  for (const dirName of ['server-mormot', 'server']) {
    const envPath = path.join(ROOT_DIR, dirName, '.env');
    if (fs.existsSync(envPath)) {
      const txt = fs.readFileSync(envPath, 'utf8');
      const m = txt.match(/^\s*PORT\s*=\s*(\d+)/m);
      if (m) return parseInt(m[1], 10);
    }
  }
  return MORMOT_PORT;
}
MORMOT_PORT = resolveMormotPort();

function resolveSdkVersion() {
  try {
    const pkgPath = path.resolve(__dirname, '..', 'package.json');
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      if (pkg && pkg.version) return String(pkg.version).replace(/^v/i, '');
    }
  } catch {}
  return '';
}
const BV_VERSION = resolveSdkVersion();
const STUDIO_TITLE = BV_VERSION ? `BlaiseVue Studio v${BV_VERSION}` : 'BlaiseVue Studio';

// Live Telemetry State (Ring Buffers capped at 200 items)
const MAX_RING = 200;
const telemetryState = {
  stateTimelines: new Map(), // sliceName -> { slice, cursor, count, stateJson, snapshots, updatedAt }
  rpcCalls: [],
  rpcStats: { total: 0, errors: 0, totalDurationMs: 0 },
  dbQueries: [],
  dbStats: { total: 0, totalDurationMs: 0 },
  wsFrames: [],
  wsStats: { inCount: 0, outCount: 0 },
  connectedClients: new Map()
};

function pushBounded(arr, item) {
  arr.unshift(item);
  if (arr.length > MAX_RING) arr.length = MAX_RING;
}

function recordTelemetryEvent(type, payload, clientKey = 'client') {
  const nowIso = new Date().toISOString();
  if (!payload || typeof payload !== 'object') return;

  if (type === 'studio:client-connected') {
    telemetryState.connectedClients.set(clientKey, {
      url: payload.url || '',
      userAgent: payload.userAgent || '',
      connectedAt: payload.time || nowIso
    });
  } else if (type === 'studio:state-snapshot') {
    const sliceName = payload.slice || 'default';
    telemetryState.stateTimelines.set(sliceName, {
      slice: sliceName,
      mutation: payload.mutation || '@@MUTATION',
      cursor: Number(payload.cursor ?? 0),
      count: Number(payload.count ?? 0),
      stateJson: typeof payload.stateJson === 'string' ? payload.stateJson : JSON.stringify(payload.stateJson || {}),
      snapshots: Array.isArray(payload.snapshots) ? payload.snapshots : [],
      updatedAt: payload.time || nowIso
    });
  } else if (type === 'studio:time-travel-ack') {
    const sliceName = payload.slice || 'default';
    const existing = telemetryState.stateTimelines.get(sliceName);
    if (existing && payload.restored) {
      existing.cursor = Number(payload.index ?? existing.cursor);
      const target = existing.snapshots.find(s => Number(s.index) === existing.cursor);
      if (target && target.stateJson) existing.stateJson = target.stateJson;
      existing.updatedAt = nowIso;
    }
  } else if (type === 'studio:rpc-call') {
    const dur = Number(payload.durationMs) || 0;
    telemetryState.rpcStats.total++;
    telemetryState.rpcStats.totalDurationMs += dur;
    if (String(payload.status).toLowerCase() === 'error') telemetryState.rpcStats.errors++;
    pushBounded(telemetryState.rpcCalls, {
      service: payload.service || 'RpcService',
      method: payload.method || 'call',
      durationMs: Math.round(dur * 100) / 100,
      status: payload.status || 'ok',
      transport: payload.transport || 'http',
      time: payload.time || nowIso
    });
  } else if (type === 'studio:db-query') {
    const dur = Number(payload.durationMs) || 0;
    telemetryState.dbStats.total++;
    telemetryState.dbStats.totalDurationMs += dur;
    pushBounded(telemetryState.dbQueries, {
      engine: payload.engine || 'mORMot-ORM',
      operation: payload.operation || 'SELECT',
      entity: payload.entity || '',
      durationMs: Math.round(dur * 100) / 100,
      rowCount: Number(payload.rowCount) || 0,
      time: payload.time || nowIso
    });
  } else if (type === 'studio:ws-frame') {
    const dir = String(payload.direction || 'IN').toUpperCase();
    if (dir === 'OUT') telemetryState.wsStats.outCount++;
    else telemetryState.wsStats.inCount++;
    pushBounded(telemetryState.wsFrames, {
      direction: dir,
      channel: payload.channel || 'blaise-ws',
      payload: payload.payload,
      time: payload.time || nowIso
    });
  }
}

// Helper to scan directory recursively for files matching extension
function scanFiles(dir, ext, fileList = []) {
  if (!fs.existsSync(dir)) return fileList;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!['node_modules', '.git', 'dist', 'generated', 'bin', 'lib_cache'].includes(entry.name)) {
        scanFiles(fullPath, ext, fileList);
      }
    } else if (entry.isFile() && entry.name.endsWith(ext)) {
      fileList.push(fullPath);
    }
  }
  return fileList;
}

function countProjectPascalLines() {
  let total = 0;
  for (const dirName of ['src', 'server-mormot', 'server']) {
    const pFiles = scanFiles(path.join(ROOT_DIR, dirName), '.pas');
    for (const f of pFiles) {
      try {
        total += fs.readFileSync(f, 'utf8').split('\n').length;
      } catch {}
    }
  }
  return total;
}

function parseComponentMetadata(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');
  const baseName = path.basename(filePath, '.bv');

  let tag = 'bv-' + baseName.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
  if (baseName.startsWith('BV')) {
    tag = 'bv-' + baseName.substring(2).replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
  }

  const props = [];
  const propsMatch = content.match(/props:([\s\S]*?)(?=(data:|methods:|computed:|watch:|created:|mounted:|<\/script>))/);
  if (propsMatch) {
    for (const line of propsMatch[1].split('\n')) {
      const pMatch = line.trim().match(/^([a-zA-Z0-9_]+)\s*:\s*([^=;]+)(?:=\s*([^;]+))?/);
      if (pMatch) {
        props.push({
          name: pMatch[1],
          type: pMatch[2].trim(),
          default: pMatch[3] ? pMatch[3].trim() : '-'
        });
      }
    }
  }

  let scriptUses = '';
  const scriptMatch = content.match(/<script[^>]*uses="([^"]+)"/);
  if (scriptMatch) scriptUses = scriptMatch[1];

  return {
    name: baseName,
    tag,
    path: path.relative(ROOT_DIR, filePath).replace(/\\/g, '/'),
    lines: lines.length,
    props,
    uses: scriptUses,
    sourceCode: content
  };
}

function extractProjectRoutes() {
  const appBvPath = path.join(ROOT_DIR, 'src', 'app.bv');
  const routes = [];
  if (fs.existsSync(appBvPath)) {
    const content = fs.readFileSync(appBvPath, 'utf8');
    const regex = /AddRoute\(\s*'([^']+)'\s*,\s*'([^']+)'/gi;
    let m;
    while ((m = regex.exec(content)) !== null) {
      routes.push({
        path: m[1],
        component: m[2],
        requiresAuth: /RequiresAuth|Guard/i.test(content.slice(Math.max(0, m.index - 40), m.index + 160))
      });
    }
  }
  if (routes.length === 0) {
    routes.push({ path: '/', component: 'home-page', requiresAuth: false });
  }
  return routes;
}

// ============================================================================
// ER DATABASE MODELER: ServerModels.pas Parser & .blaise-schema.json Sync
// ============================================================================

function resolveServerDir() {
  for (const dirName of ['server-mormot', 'server']) {
    const d = path.join(ROOT_DIR, dirName);
    if (fs.existsSync(d)) return d;
  }
  return path.join(ROOT_DIR, 'server-mormot');
}

function mapPascalFieldToEr(fieldName, rawPasType) {
  const lowerType = rawPasType.trim().toLowerCase();
  const dynMatch = rawPasType.trim().match(/^T([A-Za-z0-9_]+)DynArray$/i);
  if (dynMatch) {
    return {
      name: fieldName,
      type: `Detail(${dynMatch[1]})`,
      isFk: false,
      isDetail: true,
      targetModel: dynMatch[1]
    };
  }
  const fkIdMatch = fieldName.match(/^([A-Za-z0-9_]+)Id$/i);
  if (fkIdMatch && (lowerType === 'integer' || lowerType === 'int64')) {
    const target = fkIdMatch[1].charAt(0).toUpperCase() + fkIdMatch[1].slice(1);
    return {
      name: fieldName.replace(/Id$/i, ''),
      type: `FK(${target})`,
      isFk: true,
      isDetail: false,
      targetModel: target
    };
  }
  if (lowerType === 'double' || lowerType === 'currency' || lowerType === 'extended') {
    return { name: fieldName, type: 'currency', isFk: false, isDetail: false, targetModel: '' };
  }
  if (lowerType === 'integer' || lowerType === 'int64' || lowerType === 'longint') {
    return { name: fieldName, type: 'integer', isFk: false, isDetail: false, targetModel: '' };
  }
  if (lowerType === 'boolean' || lowerType === 'bool') {
    return { name: fieldName, type: 'boolean', isFk: false, isDetail: false, targetModel: '' };
  }
  if (/date|time/i.test(fieldName)) {
    return { name: fieldName, type: 'date', isFk: false, isDetail: false, targetModel: '' };
  }
  return { name: fieldName, type: 'string', isFk: false, isDetail: false, targetModel: '' };
}

function parseServerModelsPascal(modelsPath) {
  const tables = [];
  if (!fs.existsSync(modelsPath)) return tables;
  const content = fs.readFileSync(modelsPath, 'utf8');
  const skipNames = new Set(['BlaiseItem', 'ServerStatus', 'UserWithPassword']);
  const recRegex = /T([A-Za-z0-9_]+)\s*=\s*record([\s\S]*?)end\s*;/gi;
  let m;
  let idx = 0;
  while ((m = recRegex.exec(content)) !== null) {
    const modelName = m[1];
    if (skipNames.has(modelName)) continue;
    const body = m[2];
    const columns = [{ name: 'id', type: 'integer', primaryKey: true, isFk: false, isDetail: false, targetModel: '' }];
    for (const line of body.split('\n')) {
      const fMatch = line.trim().match(/^([A-Za-z0-9_]+)\s*:\s*([^;]+);/);
      if (!fMatch) continue;
      const colName = fMatch[1];
      const pasType = fMatch[2];
      if (colName.toLowerCase() === 'id' || colName.toLowerCase() === 'createdat') continue;
      columns.push(mapPascalFieldToEr(colName.charAt(0).toLowerCase() + colName.slice(1), pasType));
    }
    tables.push({
      name: modelName,
      x: 60 + (idx % 3) * 300,
      y: 60 + Math.floor(idx / 3) * 260,
      columns,
      syncedFromPascal: true
    });
    idx++;
  }
  return tables;
}

function buildRelationsFromTables(tables) {
  const relations = [];
  for (const tbl of tables) {
    for (const col of (tbl.columns || [])) {
      const fkM = String(col.type || '').match(/^FK\(([^)]+)\)$/i);
      const detM = String(col.type || '').match(/^Detail\(([^)]+)\)$/i);
      if (fkM) {
        relations.push({
          fromTable: tbl.name,
          fromColumn: col.name,
          toTable: fkM[1].trim(),
          toColumn: 'id',
          kind: 'many-to-one'
        });
      } else if (detM) {
        relations.push({
          fromTable: tbl.name,
          fromColumn: col.name,
          toTable: detM[1].trim(),
          toColumn: 'id',
          kind: 'one-to-many'
        });
      }
    }
  }
  return relations;
}

function normalizeErSchema(rawSchema) {
  const tables = Array.isArray(rawSchema?.tables) ? rawSchema.tables.map((t, idx) => {
    const cleanName = String(t.name || `Model${idx + 1}`).replace(/[^A-Za-z0-9_]/g, '');
    const cols = Array.isArray(t.columns) ? t.columns.map(c => {
      const cType = String(c.type || 'string').trim();
      const fkM = cType.match(/^FK\(([^)]+)\)$/i);
      const detM = cType.match(/^Detail\(([^)]+)\)$/i);
      return {
        name: String(c.name || 'field').replace(/[^A-Za-z0-9_]/g, ''),
        type: cType,
        primaryKey: Boolean(c.primaryKey || String(c.name).toLowerCase() === 'id'),
        isFk: Boolean(fkM),
        isDetail: Boolean(detM),
        targetModel: fkM ? fkM[1].trim() : (detM ? detM[1].trim() : '')
      };
    }) : [{ name: 'id', type: 'integer', primaryKey: true, isFk: false, isDetail: false, targetModel: '' }];
    if (!cols.some(c => c.primaryKey)) {
      cols.unshift({ name: 'id', type: 'integer', primaryKey: true, isFk: false, isDetail: false, targetModel: '' });
    }
    return {
      name: cleanName.charAt(0).toUpperCase() + cleanName.slice(1),
      x: Number.isFinite(Number(t.x)) ? Number(t.x) : 60 + (idx % 3) * 300,
      y: Number.isFinite(Number(t.y)) ? Number(t.y) : 60 + Math.floor(idx / 3) * 260,
      columns: cols
    };
  }) : [];

  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    tables,
    relations: buildRelationsFromTables(tables)
  };
}

function loadMergedSchema() {
  const serverDir = resolveServerDir();
  const modelsPath = path.join(serverDir, 'ServerModels.pas');
  const pascalTables = parseServerModelsPascal(modelsPath);
  let saved = { tables: [], updatedAt: null };
  if (fs.existsSync(SCHEMA_FILE_PATH)) {
    try {
      saved = JSON.parse(fs.readFileSync(SCHEMA_FILE_PATH, 'utf8'));
    } catch {}
  }

  const byName = new Map();
  for (const pt of pascalTables) {
    byName.set(pt.name.toLowerCase(), pt);
  }
  for (const st of (saved.tables || [])) {
    const key = String(st.name || '').toLowerCase();
    if (key) {
      byName.set(key, st);
    }
  }

  const merged = normalizeErSchema({ tables: Array.from(byName.values()) });
  const viewsDir = path.join(ROOT_DIR, 'src', 'views');
  merged.tables = merged.tables.map(t => ({
    ...t,
    hasCrudService: fs.existsSync(path.join(serverDir, `Crud${t.name}.pas`)),
    hasBvView: fs.existsSync(path.join(viewsDir, `${t.name}View.bv`))
  }));
  return {
    ...merged,
    schemaFile: path.relative(ROOT_DIR, SCHEMA_FILE_PATH).replace(/\\/g, '/'),
    hasServerModels: fs.existsSync(modelsPath)
  };
}

function toPascalType(colType) {
  const low = String(colType || '').trim().toLowerCase();
  const fkM = colType.match(/^FK\(([^)]+)\)$/i);
  if (fkM) return 'Integer';
  const detM = colType.match(/^Detail\(([^)]+)\)$/i);
  if (detM) return `T${detM[1].trim()}DynArray`;
  if (low === 'integer' || low === 'int') return 'Integer';
  if (low === 'currency' || low === 'double' || low === 'float') return 'Double';
  if (low === 'boolean' || low === 'bool') return 'Boolean';
  return 'RawUtf8';
}

function generateSchemaPreview(schema) {
  const tables = schema.tables || [];
  let pascal = '// Auto-preview from BlaiseVue Studio ER Modeler\ntype\n';
  let sql = '-- SQLite / PostgreSQL DDL Preview\n';

  for (const tbl of tables) {
    pascal += `  T${tbl.name} = record\n`;
    sql += `CREATE TABLE IF NOT EXISTS ${tbl.name.toLowerCase()}s (\n  id INTEGER PRIMARY KEY AUTOINCREMENT`;
    const fkClauses = [];
    for (const col of (tbl.columns || [])) {
      if (col.primaryKey || col.name.toLowerCase() === 'id') continue;
      const cap = col.name.charAt(0).toUpperCase() + col.name.slice(1);
      const fkM = String(col.type || '').match(/^FK\(([^)]+)\)$/i);
      const detM = String(col.type || '').match(/^Detail\(([^)]+)\)$/i);
      const pFieldName = fkM ? `${cap}Id` : cap;
      pascal += `    ${pFieldName}: ${toPascalType(col.type)};\n`;
      if (!detM) {
        let sqlType = 'TEXT';
        const lt = col.type.toLowerCase();
        if (fkM || lt === 'integer') sqlType = 'INTEGER';
        else if (lt === 'currency') sqlType = 'REAL';
        else if (lt === 'boolean') sqlType = 'INTEGER';
        const sqlColName = fkM ? `${col.name}_id` : col.name;
        sql += `,\n  ${sqlColName} ${sqlType}`;
        if (fkM) {
          fkClauses.push(`  FOREIGN KEY (${sqlColName}) REFERENCES ${fkM[1].trim().toLowerCase()}s(id)`);
        }
      }
    }
    pascal += `    CreatedAt: RawUtf8;\n  end;\n  T${tbl.name}DynArray = array of T${tbl.name};\n\n`;
    if (fkClauses.length > 0) sql += ',\n' + fkClauses.join(',\n');
    sql += '\n);\n\n';
  }
  return { pascal: pascal.trim(), sql: sql.trim() };
}

function orderTablesTopologically(tables) {
  const byName = new Map(tables.map(t => [t.name.toLowerCase(), t]));
  const visited = new Set();
  const ordered = [];

  function visit(tbl) {
    const key = tbl.name.toLowerCase();
    if (visited.has(key)) return;
    visited.add(key);
    for (const col of (tbl.columns || [])) {
      const m = String(col.type || '').match(/^(?:FK|Detail)\(([^)]+)\)$/i);
      if (m) {
        const dep = byName.get(m[1].trim().toLowerCase());
        if (dep) visit(dep);
      }
    }
    ordered.push(tbl);
  }
  for (const tbl of tables) visit(tbl);
  return ordered;
}

function runBvCommand(cmdArgs) {
  return new Promise((resolve) => {
    execFile(BV_BIN, cmdArgs, { cwd: ROOT_DIR, maxBuffer: 4 * 1024 * 1024 }, (error, stdout, stderr) => {
      resolve({
        success: !error,
        output: ((stdout || '') + '\n' + (stderr || '')).trim(),
        code: error && typeof error.code === 'number' ? error.code : 0
      });
    });
  });
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 2 * 1024 * 1024) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(e);
      }
    });
  });
}

function fetchMormotJson(endpointPath, timeoutMs = 1200) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${MORMOT_PORT}${endpointPath}`, { timeout: timeoutMs }, (resp) => {
      let body = '';
      resp.on('data', d => body += d);
      resp.on('end', () => {
        try {
          resolve({ online: resp.statusCode === 200, status: resp.statusCode, data: JSON.parse(body) });
        } catch {
          resolve({ online: false, status: resp.statusCode, data: null });
        }
      });
    });
    req.on('timeout', () => {
      req.destroy();
      resolve({ online: false, status: 0, data: null });
    });
    req.on('error', () => resolve({ online: false, status: 0, data: null }));
  });
}

function isLoopbackOrigin(originHeader) {
  if (!originHeader) return true;
  try {
    const u = new URL(String(originHeader));
    return u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]';
  } catch {
    return false;
  }
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

// 1. HTTP Server
const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;
  const origin = req.headers.origin;

  if (origin) {
    if (!isLoopbackOrigin(origin)) {
      return sendJson(res, 403, { success: false, error: 'Cross-site origin rejected by BlaiseVue Studio CSRF guard.' });
    }
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (pathname === '/studio.js') {
    const jsPath = path.join(STUDIO_DIR, 'studio.js');
    if (fs.existsSync(jsPath)) {
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
      res.end(fs.readFileSync(jsPath));
      return;
    }
  }

  if (pathname === '/studio.css') {
    const cssPath = path.join(STUDIO_DIR, 'studio.css');
    if (fs.existsSync(cssPath)) {
      res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' });
      res.end(fs.readFileSync(cssPath));
      return;
    }
  }

  // Project Overview
  if (pathname === '/api/project') {
    const bvFiles = scanFiles(ROOT_DIR, '.bv');
    const libDir = path.join(ROOT_DIR, 'lib');
    let installed = [];
    if (fs.existsSync(libDir)) {
      installed = fs.readdirSync(libDir).filter(f => fs.statSync(path.join(libDir, f)).isDirectory());
    }
    const routes = extractProjectRoutes();
    const schema = loadMergedSchema();
    return sendJson(res, 200, {
      name: path.basename(ROOT_DIR),
      root: ROOT_DIR,
      bvVersion: BV_VERSION || '0.3.0',
      mormotPort: MORMOT_PORT,
      componentsCount: bvFiles.length,
      routesCount: routes.length,
      tablesCount: schema.tables.length,
      pascalLines: countProjectPascalLines(),
      installedPackages: installed,
      uptime: process.uptime()
    });
  }

  if (pathname === '/api/components') {
    const files = scanFiles(ROOT_DIR, '.bv');
    return sendJson(res, 200, files.map(parseComponentMetadata));
  }

  if (pathname === '/api/routes') {
    return sendJson(res, 200, extractProjectRoutes());
  }

  // ER Schema Modeler APIs
  if (pathname === '/api/schema' && req.method === 'GET') {
    return sendJson(res, 200, loadMergedSchema());
  }

  if (pathname === '/api/schema' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const normalized = normalizeErSchema(body);
      fs.writeFileSync(SCHEMA_FILE_PATH, JSON.stringify(normalized, null, 2), 'utf8');
      return sendJson(res, 200, { success: true, ...loadMergedSchema() });
    } catch (e) {
      return sendJson(res, 400, { success: false, error: String(e.message || e) });
    }
  }

  if (pathname === '/api/schema/preview' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const schema = (body && Array.isArray(body.tables)) ? normalizeErSchema(body) : loadMergedSchema();
      return sendJson(res, 200, generateSchemaPreview(schema));
    } catch (e) {
      return sendJson(res, 400, { error: String(e.message || e) });
    }
  }

  if (pathname === '/api/actions/schema-generate' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      let schema = loadMergedSchema();
      if (body && Array.isArray(body.tables)) {
        const normalized = normalizeErSchema(body);
        fs.writeFileSync(SCHEMA_FILE_PATH, JSON.stringify(normalized, null, 2), 'utf8');
        schema = loadMergedSchema();
      }

      let targets = schema.tables;
      if (body && body.table) {
        targets = targets.filter(t => t.name.toLowerCase() === String(body.table).toLowerCase());
      } else if (body && Array.isArray(body.tableNames) && body.tableNames.length > 0) {
        const wanted = new Set(body.tableNames.map(n => String(n).toLowerCase()));
        targets = targets.filter(t => wanted.has(t.name.toLowerCase()));
      }

      const ordered = orderTablesTopologically(targets);
      const generated = [];
      let combinedOutput = '';
      let allOk = true;

      for (const tbl of ordered) {
        const fieldSpecs = (tbl.columns || [])
          .filter(c => !c.primaryKey && c.name.toLowerCase() !== 'id')
          .map(c => `${c.name}:${c.type}`);
        const resCmd = await runBvCommand(['mormot', 'crud', tbl.name, ...fieldSpecs]);
        generated.push({ table: tbl.name, success: resCmd.success, fields: fieldSpecs });
        combinedOutput += `\n=== bv mormot crud ${tbl.name} ${fieldSpecs.join(' ')} ===\n${resCmd.output}\n`;
        if (!resCmd.success) allOk = false;
      }

      return sendJson(res, 200, {
        success: allOk,
        generated,
        output: combinedOutput.trim(),
        schema: loadMergedSchema()
      });
    } catch (e) {
      return sendJson(res, 500, { success: false, error: String(e.message || e) });
    }
  }

  // Telemetry & Time-Travel State APIs
  if (pathname === '/api/telemetry/ingest' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      recordTelemetryEvent(body.type || '', body.payload || body, 'http-ingest');
      if (body.type) {
        wsClients.forEach(c => {
          if (c.readyState === 1) c.send(JSON.stringify({ type: body.type, payload: body.payload || body }));
        });
      }
      return sendJson(res, 200, { success: true });
    } catch (e) {
      return sendJson(res, 400, { success: false, error: String(e.message || e) });
    }
  }

  if (pathname === '/api/telemetry/live' && req.method === 'GET') {
    const [mormotTelemetry, mormotSsr] = await Promise.all([
      fetchMormotJson('/api/telemetry'),
      fetchMormotJson('/api/ssr/status')
    ]);
    const rpcAvgMs = telemetryState.rpcStats.total > 0
      ? Math.round((telemetryState.rpcStats.totalDurationMs / telemetryState.rpcStats.total) * 100) / 100
      : 0;
    const dbAvgMs = telemetryState.dbStats.total > 0
      ? Math.round((telemetryState.dbStats.totalDurationMs / telemetryState.dbStats.total) * 100) / 100
      : 0;

    return sendJson(res, 200, {
      timelines: Object.fromEntries(telemetryState.stateTimelines),
      rpcStats: { ...telemetryState.rpcStats, avgMs: rpcAvgMs },
      rpcCalls: telemetryState.rpcCalls.slice(0, 50),
      dbStats: { ...telemetryState.dbStats, avgMs: dbAvgMs },
      dbQueries: telemetryState.dbQueries.slice(0, 50),
      wsStats: telemetryState.wsStats,
      wsFrames: telemetryState.wsFrames.slice(0, 50),
      connectedClients: Array.from(telemetryState.connectedClients.values()),
      mormot: {
        online: Boolean(mormotTelemetry.online || mormotSsr.online),
        port: MORMOT_PORT,
        telemetry: mormotTelemetry.data,
        ssr: mormotSsr.data
      }
    });
  }

  if (pathname === '/api/time-travel' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const slice = String(body.slice || 'default');
      const index = Number(body.index ?? 0);
      const msg = JSON.stringify({
        type: 'studio:time-travel',
        payload: { slice, index, time: new Date().toISOString() }
      });
      let notified = 0;
      wsClients.forEach(c => {
        if (c.readyState === 1) {
          c.send(msg);
          notified++;
        }
      });
      const tl = telemetryState.stateTimelines.get(slice);
      if (tl) {
        tl.cursor = index;
        const snap = (tl.snapshots || []).find(s => Number(s.index) === index);
        if (snap && snap.stateJson) tl.stateJson = snap.stateJson;
      }
      return sendJson(res, 200, { success: true, slice, index, clientsNotified: notified });
    } catch (e) {
      return sendJson(res, 400, { success: false, error: String(e.message || e) });
    }
  }

  // CLI Quick Actions
  if (pathname === '/api/actions/build' && req.method === 'POST') {
    return sendJson(res, 200, await runBvCommand(['build']));
  }

  if (pathname === '/api/actions/test' && req.method === 'POST') {
    return sendJson(res, 200, await runBvCommand(['test']));
  }

  if (pathname === '/api/actions/mobile-sync' && req.method === 'POST') {
    return sendJson(res, 200, await runBvCommand(['mobile', 'sync']));
  }

  if (pathname === '/api/actions/desktop-sync' && req.method === 'POST') {
    return sendJson(res, 200, await runBvCommand(['desktop', 'sync']));
  }

  if (pathname === '/api/actions/crud' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const model = String(body.model || '').trim();
      if (!model || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(model)) {
        return sendJson(res, 400, { success: false, output: 'Invalid model identifier.' });
      }
      const rawFields = Array.isArray(body.fields) ? body.fields : [];
      const fields = rawFields.map(f => String(f || '').trim()).filter(Boolean);
      for (const fld of fields) {
        if (!/^[A-Za-z_][A-Za-z0-9_]*:[A-Za-z0-9_(),.<>]+$/.test(fld)) {
          return sendJson(res, 400, { success: false, output: `Invalid field specification: ${fld}` });
        }
      }
      return sendJson(res, 200, await runBvCommand(['mormot', 'crud', model, ...fields]));
    } catch (e) {
      return sendJson(res, 400, { success: false, output: String(e.message || e) });
    }
  }

  if (pathname === '/api/actions/mormot-status') {
    const [statusRes, telemetryRes, ssrRes] = await Promise.all([
      fetchMormotJson('/api/status'),
      fetchMormotJson('/api/telemetry'),
      fetchMormotJson('/api/ssr/status')
    ]);
    if (statusRes.online) {
      return sendJson(res, 200, {
        ...statusRes.data,
        telemetry: telemetryRes.data,
        ssr: ssrRes.data
      });
    }
    return sendJson(res, 503, { error: `mORMot 2 offline at :${MORMOT_PORT}` });
  }

  // Fallback to serving Studio Dashboard HTML
  if (fs.existsSync(STUDIO_HTML_PATH)) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(STUDIO_HTML_PATH));
  } else {
    res.writeHead(404);
    res.end('Studio dashboard not found at: ' + STUDIO_HTML_PATH);
  }
});

// 2. Native WebSocket Server (RFC 6455, zero external deps)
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

const wsClients = new Set();
const wss = { clients: wsClients };
let wsClientSeq = 0;

server.on('upgrade', (req, socket) => {
  const reqPath = (req.url || '').split('?')[0];
  const key = req.headers['sec-websocket-key'];
  if (reqPath !== '/ws' || !key || !isLoopbackOrigin(req.headers.origin)) {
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

  const clientId = `ws-${++wsClientSeq}`;
  const client = {
    id: clientId,
    get readyState() { return (!socket.destroyed && socket.writable) ? 1 : 3; },
    send(data) {
      if (!socket.destroyed && socket.writable) {
        socket.write(encodeWsFrame(0x1, Buffer.from(String(data), 'utf8')));
      }
    }
  };
  wsClients.add(client);

  client.send(JSON.stringify({
    type: 'studio:welcome',
    payload: {
      message: `Connected to ${STUDIO_TITLE} Hub`,
      time: new Date().toISOString()
    }
  }));

  const MAX_STUDIO_WS_BYTES = 2 * 1024 * 1024;
  let rxBuf = Buffer.alloc(0);
  socket.on('data', (chunk) => {
    rxBuf = Buffer.concat([rxBuf, chunk]);
    if (rxBuf.length > MAX_STUDIO_WS_BYTES) {
      wsClients.delete(client);
      telemetryState.connectedClients.delete(clientId);
      socket.destroy();
      return;
    }
    while (rxBuf.length >= 2) {
      const opcode = rxBuf[0] & 0x0f;
      const masked = (rxBuf[1] & 0x80) !== 0;
      let len = rxBuf[1] & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (rxBuf.length < offset + 2) return;
        len = rxBuf.readUInt16BE(offset);
        offset += 2;
      } else if (len === 127) {
        if (rxBuf.length < offset + 8) return;
        const bigLen = rxBuf.readBigUInt64BE(offset);
        if (bigLen > BigInt(MAX_STUDIO_WS_BYTES)) {
          wsClients.delete(client);
          telemetryState.connectedClients.delete(clientId);
          socket.destroy();
          return;
        }
        len = Number(bigLen);
        offset += 8;
      }
      if (len > MAX_STUDIO_WS_BYTES) {
        wsClients.delete(client);
        telemetryState.connectedClients.delete(clientId);
        socket.destroy();
        return;
      }
      const maskLen = masked ? 4 : 0;
      if (rxBuf.length < offset + maskLen + len) return;

      const payload = Buffer.allocUnsafe(len);
      if (masked) {
        const maskKey = rxBuf.subarray(offset, offset + 4);
        offset += 4;
        for (let i = 0; i < len; i++) {
          payload[i] = rxBuf[offset + i] ^ maskKey[i % 4];
        }
      } else {
        rxBuf.copy(payload, 0, offset, offset + len);
      }
      rxBuf = rxBuf.subarray(offset + len);

      if (opcode === 0x8) {
        wsClients.delete(client);
        telemetryState.connectedClients.delete(clientId);
        try { socket.end(encodeWsFrame(0x8, Buffer.alloc(0))); } catch {}
        return;
      } else if (opcode === 0x9) {
        if (!socket.destroyed && socket.writable) {
          socket.write(encodeWsFrame(0xA, payload));
        }
      } else if (opcode === 0x1) {
        try {
          const data = JSON.parse(payload.toString('utf8'));
          if (data && data.type) {
            recordTelemetryEvent(data.type, data.payload || data, clientId);
          }
          wsClients.forEach((other) => {
            if (other !== client && other.readyState === 1) {
              other.send(JSON.stringify(data));
            }
          });
        } catch {}
      }
    }
  });

  socket.on('close', () => {
    wsClients.delete(client);
    telemetryState.connectedClients.delete(clientId);
  });
  socket.on('error', () => {
    wsClients.delete(client);
    telemetryState.connectedClients.delete(clientId);
    try { socket.destroy(); } catch {}
  });
});

// Watch src/ and server-mormot/ for changes to notify Studio
const watchDirs = ['src', 'lib', 'server-mormot'].map(d => path.join(ROOT_DIR, d)).filter(fs.existsSync);
watchDirs.forEach(dir => {
  const notifyChange = (eventType, filename) => {
    if (filename && (filename.endsWith('.bv') || filename.endsWith('.pas'))) {
      wss.clients.forEach(client => {
        if (client.readyState === 1) {
          client.send(JSON.stringify({
            type: 'file:changed',
            payload: { file: filename, time: new Date().toISOString() }
          }));
        }
      });
    }
  };
  try {
    fs.watch(dir, { recursive: true }, notifyChange);
  } catch {
    try { fs.watch(dir, notifyChange); } catch {}
  }
});

// Start Server
server.listen(PORT, () => {
  console.log(`\n======================================================`);
  console.log(` 🛡️  ${STUDIO_TITLE} - Developer Cockpit & ER Modeler`);
  console.log(`======================================================`);
  console.log(`  Studio Dashboard:  http://localhost:${PORT}`);
  console.log(`  Live WebSocket:    ws://localhost:${PORT}/ws`);
  console.log(`  mORMot Probe Port: :${MORMOT_PORT}`);
  console.log(`  Project Directory: ${ROOT_DIR}`);
  console.log(`======================================================\n`);
});
