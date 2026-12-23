// BlaiseVue Studio - Developer Cockpit, ER Modeler & Telemetry Controller
let componentsData = [];
let selectedComponent = null;
let wsConnection = null;
let wsEventsCount = 0;

let erSchema = { tables: [], relations: [] };
let selectedErTableName = null;
let erPreviewText = '';
let erPreviewMode = 'pascal';

let liveTelemetry = {
  timelines: {},
  rpcStats: { total: 0, errors: 0, avgMs: 0 },
  rpcCalls: [],
  dbStats: { total: 0, avgMs: 0 },
  dbQueries: [],
  wsStats: { inCount: 0, outCount: 0 },
  wsFrames: [],
  mormot: { online: false, port: 8090, telemetry: null, ssr: null }
};
let selectedTtIndex = null;

function escapeHtml(str) {
  if (str === undefined || str === null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

async function initStudio() {
  setupWebSocket();
  await Promise.all([
    loadProjectData(),
    loadComponents(),
    loadRoutes(),
    loadErSchema(),
    refreshTelemetry()
  ]);
  setInterval(() => {
    refreshTelemetry();
  }, 3000);
}

function setupWebSocket() {
  const loc = window.location;
  const wsUrl = (loc.protocol === 'https:' ? 'wss://' : 'ws://') + loc.host + '/ws';
  try {
    wsConnection = new WebSocket(wsUrl);
    wsConnection.onopen = () => {
      const statusEl = document.getElementById('studioWsStatus');
      if (statusEl) statusEl.innerText = 'Studio Connected (' + wsUrl + ')';
      logWsEvent('IN', 'studio:connect', { message: 'Conexão ativa com o Studio Hub' });
    };
    wsConnection.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        logWsEvent('IN', data.type || 'message', data.payload || data);
        if (data.type === 'file:changed') {
          appendConsole('[Watcher] Modificado: ' + (data.payload ? data.payload.file : ''));
          loadComponents();
          loadErSchema();
        } else if (
          data.type === 'studio:state-snapshot' ||
          data.type === 'studio:rpc-call' ||
          data.type === 'studio:db-query' ||
          data.type === 'studio:time-travel-ack'
        ) {
          refreshTelemetry();
        }
      } catch {
        logWsEvent('IN', 'raw', event.data);
      }
    };
    wsConnection.onclose = () => {
      const statusEl = document.getElementById('studioWsStatus');
      if (statusEl) statusEl.innerText = 'Reconectando...';
      setTimeout(setupWebSocket, 3000);
    };
  } catch (e) {
    console.error('WebSocket error:', e);
  }
}

function logWsEvent(dir, type, payload) {
  wsEventsCount++;
  const badge = document.getElementById('badgeWsCount');
  if (badge) badge.innerText = wsEventsCount;

  const container = document.getElementById('wsStreamContainer');
  if (!container) return;

  const timeStr = new Date().toLocaleTimeString();
  const div = document.createElement('div');
  div.className = 'ws-event-row';
  const dirClass = dir === 'IN' ? 'ws-in' : (dir === 'OUT' ? 'ws-out' : 'ws-event');
  const payloadStr = typeof payload === 'object' ? JSON.stringify(payload) : String(payload);

  div.innerHTML = `
    <span style="color:var(--text-muted);">${timeStr}</span>
    <span class="${dirClass}">[${escapeHtml(dir)}]</span>
    <span style="font-weight:600; color:var(--text-primary);">${escapeHtml(type)}</span>
    <span style="color:var(--text-secondary); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:650px;">
      ${escapeHtml(payloadStr)}
    </span>
  `;
  container.prepend(div);
  while (container.children.length > 150) {
    container.removeChild(container.lastChild);
  }
}

function sendMockPacket() {
  const msg = { type: 'client:ping', payload: { test: true, random: Math.floor(Math.random() * 1000) } };
  if (wsConnection && wsConnection.readyState === 1) {
    wsConnection.send(JSON.stringify(msg));
    logWsEvent('OUT', msg.type, msg.payload);
  }
}

function clearWsLog() {
  const container = document.getElementById('wsStreamContainer');
  if (container) container.innerHTML = '';
  wsEventsCount = 0;
  const badge = document.getElementById('badgeWsCount');
  if (badge) badge.innerText = 0;
}

async function loadProjectData() {
  try {
    const res = await fetch('/api/project');
    const data = await res.json();
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
    set('statComps', data.componentsCount || 0);
    set('badgeCompCount', data.componentsCount || 0);
    set('statRoutes', data.routesCount || 0);
    set('badgeRoutesCount', data.routesCount || 0);
    set('statTables', data.tablesCount || 0);
    set('statPascalLines', (data.pascalLines || 0).toLocaleString());

    const details = document.getElementById('projectOverviewDetails');
    if (details) {
      details.innerHTML = `
        <p><strong>Projeto:</strong> ${escapeHtml(data.name)} &nbsp; <span class="badge-pill badge-blue">SDK v${escapeHtml(data.bvVersion || '0.2.0')}</span></p>
        <p><strong>Diretório Raiz:</strong> <code>${escapeHtml(data.root)}</code></p>
        <p><strong>Pacotes em <code>lib/</code>:</strong> ${data.installedPackages && data.installedPackages.length > 0 ? escapeHtml(data.installedPackages.join(', ')) : '(nenhum pacote externo instalado)'}</p>
        <p><strong>mORMot Probe Port:</strong> <code>:${escapeHtml(data.mormotPort || 8090)}</code></p>
      `;
    }
  } catch {}
}

// ============================================================================
// ER DATABASE MODELER
// ============================================================================

async function loadErSchema() {
  try {
    const res = await fetch('/api/schema');
    erSchema = await res.json();
    if (!selectedErTableName && erSchema.tables && erSchema.tables.length > 0) {
      selectedErTableName = erSchema.tables[0].name;
    }
    const badge = document.getElementById('badgeSchemaCount');
    if (badge) badge.innerText = (erSchema.tables || []).length;
    const statTables = document.getElementById('statTables');
    if (statTables) statTables.innerText = (erSchema.tables || []).length;
    renderErCanvas();
    renderErInspector();
  } catch {}
}

function getSelectedErTable() {
  return (erSchema.tables || []).find(t => t.name === selectedErTableName) || null;
}

function renderErCanvas() {
  const nodesLayer = document.getElementById('erNodesLayer');
  const svgLayer = document.getElementById('erSvgLines');
  if (!nodesLayer || !svgLayer) return;

  nodesLayer.innerHTML = '';
  const tables = erSchema.tables || [];

  tables.forEach(tbl => {
    const card = document.createElement('div');
    card.className = 'er-table-card' + (tbl.name === selectedErTableName ? ' selected' : '');
    card.style.left = (tbl.x || 40) + 'px';
    card.style.top = (tbl.y || 40) + 'px';

    const statusBadges = [
      tbl.hasCrudService ? '<span class="badge-pill badge-emerald">ORM</span>' : '',
      tbl.hasBvView ? '<span class="badge-pill badge-blue">.bv</span>' : ''
    ].filter(Boolean).join(' ');

    const colsHtml = (tbl.columns || []).map(c => {
      let typeBadge = `<span style="color:var(--text-muted);">${escapeHtml(c.type)}</span>`;
      if (c.primaryKey) typeBadge = '<span class="badge-pill badge-amber">PK</span>';
      else if (String(c.type).startsWith('FK(')) typeBadge = `<span class="badge-pill badge-purple">${escapeHtml(c.type)}</span>`;
      else if (String(c.type).startsWith('Detail(')) typeBadge = `<span class="badge-pill badge-emerald">${escapeHtml(c.type)}</span>`;
      return `<div class="er-col-row"><span>${escapeHtml(c.name)}</span>${typeBadge}</div>`;
    }).join('');

    card.innerHTML = `
      <div class="er-table-header">
        <span>📋 ${escapeHtml(tbl.name)}</span>
        <span>${statusBadges}</span>
      </div>
      <div>${colsHtml}</div>
    `;

    card.onclick = (e) => {
      e.stopPropagation();
      selectedErTableName = tbl.name;
      renderErCanvas();
      renderErInspector();
    };

    const header = card.querySelector('.er-table-header');
    header.onmousedown = (downEv) => {
      downEv.preventDefault();
      selectedErTableName = tbl.name;
      const startX = downEv.clientX;
      const startY = downEv.clientY;
      const origX = tbl.x || 40;
      const origY = tbl.y || 40;

      const onMove = (moveEv) => {
        tbl.x = Math.max(12, origX + (moveEv.clientX - startX));
        tbl.y = Math.max(12, origY + (moveEv.clientY - startY));
        card.style.left = tbl.x + 'px';
        card.style.top = tbl.y + 'px';
        drawErRelationsSvg();
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        renderErInspector();
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    };

    nodesLayer.appendChild(card);
  });

  drawErRelationsSvg();
}

function drawErRelationsSvg() {
  const svgLayer = document.getElementById('erSvgLines');
  if (!svgLayer) return;
  const tables = erSchema.tables || [];
  const byName = new Map(tables.map(t => [t.name.toLowerCase(), t]));

  let pathsHtml = `
    <defs>
      <marker id="erArrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
        <path d="M0,0 L8,4 L0,8 z" fill="#8b5cf6" />
      </marker>
    </defs>
  `;

  tables.forEach(src => {
    (src.columns || []).forEach((col, colIdx) => {
      const fkM = String(col.type || '').match(/^(?:FK|Detail)\(([^)]+)\)$/i);
      if (!fkM) return;
      const target = byName.get(fkM[1].trim().toLowerCase());
      if (!target) return;

      const isDetail = /^Detail\(/i.test(col.type);
      const sx = (src.x || 40) + 245;
      const sy = (src.y || 40) + 46 + colIdx * 28;
      const tx = (target.x || 40);
      const ty = (target.y || 40) + 42;
      const cx1 = sx + Math.max(50, Math.abs(tx - sx) * 0.45);
      const cx2 = tx - Math.max(50, Math.abs(tx - sx) * 0.45);
      const color = isDetail ? '#10b981' : '#8b5cf6';
      const label = isDetail ? '1:* Detail' : 'N:1 FK';

      pathsHtml += `
        <path d="M ${sx} ${sy} C ${cx1} ${sy}, ${cx2} ${ty}, ${tx} ${ty}"
              fill="none" stroke="${color}" stroke-width="2" marker-end="url(#erArrow)" />
        <text x="${(sx + tx) / 2}" y="${(sy + ty) / 2 - 6}" fill="${color}" font-size="11" font-family="monospace" text-anchor="middle">${label}</text>
      `;
    });
  });

  svgLayer.innerHTML = pathsHtml;
}

function renderErInspector() {
  const el = document.getElementById('erInspector');
  if (!el) return;
  const tbl = getSelectedErTable();
  if (!tbl) {
    el.innerHTML = '<div style="color:var(--text-muted);">Crie ou selecione uma entidade no canvas.</div>';
    return;
  }

  const otherNames = (erSchema.tables || []).filter(t => t.name !== tbl.name).map(t => t.name);
  const fkSuggestions = otherNames.map(n => `<option value="FK(${escapeHtml(n)})">FK(${escapeHtml(n)})</option><option value="Detail(${escapeHtml(n)})">Detail(${escapeHtml(n)})</option>`).join('');

  const colsEditor = (tbl.columns || []).map((col, idx) => {
    const typeOpts = ['string', 'integer', 'currency', 'boolean', 'date'].map(t =>
      `<option value="${t}" ${col.type === t ? 'selected' : ''}>${t}</option>`
    ).join('') + (col.type.startsWith('FK(') || col.type.startsWith('Detail(') ? `<option value="${escapeHtml(col.type)}" selected>${escapeHtml(col.type)}</option>` : '') + fkSuggestions;

    return `
      <div style="display:grid; grid-template-columns:1fr 125px 28px; gap:6px; align-items:center; margin-bottom:6px;">
        <input class="form-input" value="${escapeHtml(col.name)}" ${col.primaryKey ? 'disabled' : ''} onchange="updateErCol(${idx}, 'name', this.value)" />
        <select class="form-select" ${col.primaryKey ? 'disabled' : ''} onchange="updateErCol(${idx}, 'type', this.value)">${typeOpts}</select>
        ${col.primaryKey ? '<span></span>' : `<button class="btn btn-danger btn-sm" onclick="removeErCol(${idx})">✕</button>`}
      </div>
    `;
  }).join('');

  el.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center;">
      <strong style="font-size:0.98rem;">Entidade: ${escapeHtml(tbl.name)}</strong>
      <button class="btn btn-danger btn-sm" onclick="removeErTable()">Remover</button>
    </div>

    <div>
      <label style="font-size:0.75rem; color:var(--text-muted); display:block; margin-bottom:4px;">Nome do Modelo Pascal</label>
      <input class="form-input" value="${escapeHtml(tbl.name)}" onchange="renameErTable(this.value)" />
    </div>

    <div>
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <strong style="font-size:0.84rem;">Colunas &amp; Relacionamentos</strong>
        <button class="btn btn-outline btn-sm" onclick="addErCol()">+ Coluna</button>
      </div>
      ${colsEditor}
    </div>

    <div style="display:flex; gap:8px; flex-wrap:wrap; padding-top:8px; border-top:1px solid var(--border-color);">
      <button class="btn btn-success btn-sm" style="flex:1;" onclick="generateSingleErTable()">⚡ Gerar ${escapeHtml(tbl.name)} (ORM + CRUD + .bv)</button>
    </div>

    ${erPreviewText ? `
      <div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <strong style="font-size:0.8rem;">Preview (${erPreviewMode.toUpperCase()})</strong>
          <div style="display:flex; gap:4px;">
            <button class="btn btn-outline btn-sm" onclick="setErPreviewMode('pascal')">Pascal</button>
            <button class="btn btn-outline btn-sm" onclick="setErPreviewMode('sql')">SQL</button>
          </div>
        </div>
        <pre class="code-block" style="max-height:220px;">${escapeHtml(erPreviewText)}</pre>
      </div>
    ` : ''}
  `;
}

function addErTable() {
  const name = prompt('Nome da nova entidade em PascalCase (ex: Invoice, OrderItem):');
  if (!name) return;
  const clean = name.trim().replace(/[^A-Za-z0-9_]/g, '');
  if (!clean) return;
  const cap = clean.charAt(0).toUpperCase() + clean.slice(1);
  if ((erSchema.tables || []).some(t => t.name.toLowerCase() === cap.toLowerCase())) {
    alert('Já existe uma tabela com esse nome.');
    return;
  }
  const idx = (erSchema.tables || []).length;
  erSchema.tables.push({
    name: cap,
    x: 60 + (idx % 3) * 300,
    y: 60 + Math.floor(idx / 3) * 260,
    columns: [
      { name: 'id', type: 'integer', primaryKey: true },
      { name: 'title', type: 'string' },
      { name: 'active', type: 'boolean' }
    ]
  });
  selectedErTableName = cap;
  renderErCanvas();
  renderErInspector();
}

function renameErTable(newName) {
  const tbl = getSelectedErTable();
  const clean = String(newName || '').trim().replace(/[^A-Za-z0-9_]/g, '');
  if (!tbl || !clean) return;
  tbl.name = clean.charAt(0).toUpperCase() + clean.slice(1);
  selectedErTableName = tbl.name;
  renderErCanvas();
  renderErInspector();
}

function removeErTable() {
  if (!selectedErTableName) return;
  erSchema.tables = (erSchema.tables || []).filter(t => t.name !== selectedErTableName);
  selectedErTableName = erSchema.tables[0] ? erSchema.tables[0].name : null;
  renderErCanvas();
  renderErInspector();
}

function addErCol() {
  const tbl = getSelectedErTable();
  if (!tbl) return;
  tbl.columns.push({ name: 'field' + tbl.columns.length, type: 'string' });
  renderErCanvas();
  renderErInspector();
}

function updateErCol(idx, key, val) {
  const tbl = getSelectedErTable();
  if (!tbl || !tbl.columns[idx]) return;
  tbl.columns[idx][key] = key === 'name' ? String(val).replace(/[^A-Za-z0-9_]/g, '') : val;
  renderErCanvas();
  renderErInspector();
}

function removeErCol(idx) {
  const tbl = getSelectedErTable();
  if (!tbl) return;
  tbl.columns.splice(idx, 1);
  renderErCanvas();
  renderErInspector();
}

function autoLayoutEr() {
  (erSchema.tables || []).forEach((t, idx) => {
    t.x = 60 + (idx % 3) * 310;
    t.y = 60 + Math.floor(idx / 3) * 260;
  });
  renderErCanvas();
}

async function saveErSchema() {
  const res = await fetch('/api/schema', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(erSchema)
  });
  const data = await res.json();
  if (data.success) {
    erSchema = data;
    appendConsole('[ER Modeler] Schema salvo em .blaise-schema.json (' + data.tables.length + ' entidades).');
    renderErCanvas();
    renderErInspector();
  }
}

let cachedPreview = { pascal: '', sql: '' };
async function previewErCode() {
  const res = await fetch('/api/schema/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(erSchema)
  });
  cachedPreview = await res.json();
  erPreviewText = erPreviewMode === 'sql' ? cachedPreview.sql : cachedPreview.pascal;
  renderErInspector();
}

function setErPreviewMode(mode) {
  erPreviewMode = mode;
  erPreviewText = mode === 'sql' ? (cachedPreview.sql || '') : (cachedPreview.pascal || '');
  renderErInspector();
}

async function generateSingleErTable() {
  if (!selectedErTableName) return;
  switchTab('tests');
  appendConsole('\n[ER Modeler] Gerando ORM + CRUD + .bv View para ' + selectedErTableName + '...');
  const res = await fetch('/api/actions/schema-generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ table: selectedErTableName, tables: erSchema.tables })
  });
  const data = await res.json();
  appendConsole(data.output || 'Concluído.');
  if (data.schema) {
    erSchema = data.schema;
    renderErCanvas();
    renderErInspector();
  }
  loadComponents();
  loadRoutes();
}

async function generateAllErTables() {
  switchTab('tests');
  appendConsole('\n[ER Modeler] Gerando todas as entidades do diagrama ER...');
  const res = await fetch('/api/actions/schema-generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tables: erSchema.tables })
  });
  const data = await res.json();
  appendConsole(data.output || 'Concluído.');
  if (data.schema) {
    erSchema = data.schema;
    renderErCanvas();
    renderErInspector();
  }
  loadComponents();
  loadRoutes();
}

// ============================================================================
// REACTIVE TIME-TRAVEL & LIVE TELEMETRY
// ============================================================================

async function refreshTelemetry() {
  try {
    const res = await fetch('/api/telemetry/live');
    liveTelemetry = await res.json();

    const sliceKeys = Object.keys(liveTelemetry.timelines || {});
    const totalSnaps = sliceKeys.reduce((acc, k) => acc + ((liveTelemetry.timelines[k].snapshots || []).length || 1), 0);
    const ttBadge = document.getElementById('badgeTimelineCount');
    if (ttBadge) ttBadge.innerText = totalSnaps;

    const telTotal = (liveTelemetry.rpcStats?.total || 0) + (liveTelemetry.dbStats?.total || 0) + (liveTelemetry.mormot?.telemetry?.dbQueries || 0);
    const telBadge = document.getElementById('badgeTelemetryCount');
    if (telBadge) telBadge.innerText = telTotal;

    const statMormot = document.getElementById('statMormot');
    const statMormotSub = document.getElementById('statMormotSub');
    if (statMormot) {
      if (liveTelemetry.mormot && liveTelemetry.mormot.online) {
        statMormot.innerText = 'Online :' + liveTelemetry.mormot.port;
        statMormot.style.color = 'var(--accent-emerald)';
        if (statMormotSub && liveTelemetry.mormot.telemetry) {
          statMormotSub.innerText = liveTelemetry.mormot.telemetry.requestsServed + ' reqs | ' + liveTelemetry.mormot.telemetry.dbQueries + ' DB queries';
        }
      } else {
        statMormot.innerText = 'Offline :' + (liveTelemetry.mormot?.port || 8090);
        statMormot.style.color = 'var(--text-muted)';
      }
    }

    renderTimeTravelTab();
    renderTelemetryTab();
  } catch {}
}

function renderTimeTravelTab() {
  const sel = document.getElementById('ttSliceSelect');
  const listEl = document.getElementById('ttTimelineList');
  const stateEl = document.getElementById('ttStateInspector');
  const diffEl = document.getElementById('ttStateDiff');
  if (!sel || !listEl) return;

  const timelines = liveTelemetry.timelines || {};
  const keys = Object.keys(timelines);
  const prevSel = sel.value;
  sel.innerHTML = keys.map(k => `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`).join('');
  if (prevSel && timelines[prevSel]) sel.value = prevSel;

  const activeKey = sel.value || keys[0];
  const tl = activeKey ? timelines[activeKey] : null;
  if (!tl) {
    listEl.innerHTML = '<div style="color:var(--text-muted); font-size:0.83rem;">Nenhum snapshot recebido ainda. Conecte uma app com <code>TBVStore</code> ou envie snapshots para <code>/api/telemetry/ingest</code>.</div>';
    return;
  }

  const snaps = Array.isArray(tl.snapshots) && tl.snapshots.length > 0
    ? tl.snapshots
    : [{ index: tl.cursor || 0, mutation: tl.mutation || '@@CURRENT', stateJson: tl.stateJson, timestamp: Date.now() }];

  if (selectedTtIndex === null || selectedTtIndex >= snaps.length) {
    selectedTtIndex = tl.cursor;
  }

  listEl.innerHTML = '';
  snaps.forEach((sn) => {
    const isCursor = Number(sn.index) === Number(tl.cursor);
    const isSelected = Number(sn.index) === Number(selectedTtIndex);
    const row = document.createElement('div');
    row.className = 'timeline-item' + (isCursor ? ' active' : '');
    if (isSelected && !isCursor) row.style.borderColor = 'var(--accent-blue)';
    row.innerHTML = `
      <div>
        <strong>#${sn.index} ${escapeHtml(sn.mutation)}</strong>
        <div style="font-size:0.72rem; color:var(--text-muted);">${sn.timestamp ? new Date(sn.timestamp).toLocaleTimeString() : ''}</div>
      </div>
      <div style="display:flex; gap:6px; align-items:center;">
        ${isCursor ? '<span class="badge-pill badge-emerald">ATIVO</span>' : ''}
        <button class="btn btn-outline btn-sm" onclick="event.stopPropagation(); jumpTimeTravel('${escapeHtml(activeKey)}', ${sn.index})">Viajar</button>
      </div>
    `;
    row.onclick = () => {
      selectedTtIndex = sn.index;
      renderTimeTravelDetails(snaps, sn.index);
    };
    listEl.appendChild(row);
  });

  renderTimeTravelDetails(snaps, selectedTtIndex);
}

function renderTimeTravelDetails(snaps, idx) {
  const stateEl = document.getElementById('ttStateInspector');
  const diffEl = document.getElementById('ttStateDiff');
  const cur = snaps.find(s => Number(s.index) === Number(idx)) || snaps[snaps.length - 1];
  if (!cur) return;

  let curObj = {};
  try { curObj = typeof cur.stateJson === 'string' ? JSON.parse(cur.stateJson) : (cur.stateJson || {}); } catch {}
  if (stateEl) stateEl.innerText = JSON.stringify(curObj, null, 2);

  const prevIdx = snaps.findIndex(s => Number(s.index) === Number(cur.index)) - 1;
  if (diffEl) {
    if (prevIdx < 0) {
      diffEl.innerText = '(Snapshot inicial @@INIT)';
    } else {
      let prevObj = {};
      try { prevObj = typeof snaps[prevIdx].stateJson === 'string' ? JSON.parse(snaps[prevIdx].stateJson) : {}; } catch {}
      const keys = Array.from(new Set([...Object.keys(prevObj), ...Object.keys(curObj)]));
      const changes = [];
      keys.forEach(k => {
        const a = JSON.stringify(prevObj[k]);
        const b = JSON.stringify(curObj[k]);
        if (a !== b) changes.push(`${k}: ${a} -> ${b}`);
      });
      diffEl.innerText = changes.length ? changes.join('\n') : '(Nenhuma diferença nos campos)';
    }
  }
}

async function jumpTimeTravel(slice, index) {
  selectedTtIndex = index;
  await fetch('/api/time-travel', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ slice, index })
  });
  await refreshTelemetry();
}

async function stepTimeTravel(delta) {
  const sel = document.getElementById('ttSliceSelect');
  const activeKey = sel ? sel.value : 'default';
  const tl = (liveTelemetry.timelines || {})[activeKey];
  if (!tl) return;
  const maxIdx = Math.max(0, (tl.snapshots ? tl.snapshots.length : tl.count) - 1);
  const next = Math.min(maxIdx, Math.max(0, Number(tl.cursor || 0) + delta));
  await jumpTimeTravel(activeKey, next);
}

function renderTelemetryTab() {
  const mt = liveTelemetry.mormot?.telemetry;
  const ms = liveTelemetry.mormot?.ssr;

  const set = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
  const totalRpc = (liveTelemetry.rpcStats?.total || 0) + (mt ? (mt.rpcCalls || 0) : 0);
  const totalDb = (liveTelemetry.dbStats?.total || 0) + (mt ? (mt.dbQueries || 0) : 0);
  const wsFrames = (liveTelemetry.wsStats?.inCount || 0) + (liveTelemetry.wsStats?.outCount || 0) + (mt ? (mt.wsFrames || 0) : 0);

  set('telRpcTotal', totalRpc);
  set('telRpcAvg', `Client Avg: ${liveTelemetry.rpcStats?.avgMs || 0} ms | Erros: ${liveTelemetry.rpcStats?.errors || 0}`);
  set('telDbTotal', totalDb);
  set('telDbAvg', `Client Avg: ${liveTelemetry.dbStats?.avgMs || 0} ms | mORMot last: ${mt ? mt.dbLastQueryUs : 0} μs`);
  set('telWsTotal', wsFrames);
  set('telWsDir', `IN: ${liveTelemetry.wsStats?.inCount || 0} | OUT: ${liveTelemetry.wsStats?.outCount || 0}`);
  set('telSsrHits', ms ? (ms.rendersTotal || 0) : 0);
  set('telSsrLast', ms ? `Último render: ${ms.lastRenderUs || 0} μs (${ms.routesCount || 0} rotas)` : 'mORMot SSR offline');

  const mBadge = document.getElementById('telMormotBadge');
  if (mBadge) {
    mBadge.innerText = liveTelemetry.mormot?.online ? `mORMot :${liveTelemetry.mormot.port} Online` : 'mORMot Offline';
    mBadge.className = 'badge-pill ' + (liveTelemetry.mormot?.online ? 'badge-emerald' : 'badge-rose');
  }

  const rpcBody = document.getElementById('telRpcBody');
  if (rpcBody) {
    const rows = (liveTelemetry.rpcCalls || []).map(c => `
      <tr>
        <td><code>${escapeHtml(c.service)}.${escapeHtml(c.method)}</code></td>
        <td><span class="badge-pill badge-blue">${escapeHtml(c.transport)}</span></td>
        <td>${c.durationMs} ms</td>
        <td><span class="badge-pill ${c.status === 'ok' ? 'badge-emerald' : 'badge-rose'}">${escapeHtml(c.status)}</span></td>
      </tr>
    `).join('');
    rpcBody.innerHTML = rows || '<tr><td colspan="4" style="color:var(--text-muted);">Nenhuma chamada RPC registrada ainda.</td></tr>';
  }

  const dbBody = document.getElementById('telDbBody');
  if (dbBody) {
    const rows = (liveTelemetry.dbQueries || []).map(q => `
      <tr>
        <td><code>${escapeHtml(q.engine)}</code></td>
        <td><span class="badge-pill badge-purple">${escapeHtml(q.operation)}</span></td>
        <td>${escapeHtml(q.entity)}</td>
        <td>${q.durationMs} ms (${q.rowCount} rows)</td>
      </tr>
    `).join('');
    dbBody.innerHTML = rows || '<tr><td colspan="4" style="color:var(--text-muted);">Nenhuma query cliente registrada ainda.</td></tr>';
  }
}

// ============================================================================
// COMPONENTS, ROUTES & CLI ACTIONS
// ============================================================================

async function loadComponents() {
  try {
    const res = await fetch('/api/components');
    componentsData = await res.json();
  } catch { componentsData = []; }
  filterComponents(document.getElementById('compSearch')?.value || '');
}

function filterComponents(query) {
  const listEl = document.getElementById('compList');
  if (!listEl) return;
  listEl.innerHTML = '';
  const q = (query || '').toLowerCase();
  const filtered = componentsData.filter(c => c.name.toLowerCase().includes(q) || (c.tag && c.tag.toLowerCase().includes(q)));

  filtered.forEach(c => {
    const item = document.createElement('div');
    item.className = 'comp-item' + (selectedComponent && selectedComponent.name === c.name ? ' active' : '');
    item.innerHTML = `
      <div>
        <div class="comp-item-name">${escapeHtml(c.name)}</div>
        <div class="comp-item-tag">&lt;${escapeHtml(c.tag || c.name.toLowerCase())}&gt;</div>
      </div>
      <span style="font-size:0.75rem; color:var(--text-muted);">${c.lines || 0}L</span>
    `;
    item.onclick = () => selectComponent(c);
    listEl.appendChild(item);
  });
  if (filtered.length > 0 && !selectedComponent) {
    selectComponent(filtered[0]);
  }
}

function selectComponent(comp) {
  selectedComponent = comp;
  const view = document.getElementById('compDetailView');
  if (!view) return;
  const propsHtml = (comp.props && comp.props.length > 0)
    ? `<table class="data-table"><thead><tr><th>Prop</th><th>Tipo</th><th>Padrão</th></tr></thead><tbody>${comp.props.map(p => `<tr><td><code>${escapeHtml(p.name)}</code></td><td><em>${escapeHtml(p.type)}</em></td><td><code>${escapeHtml(p.default || '-')}</code></td></tr>`).join('')}</tbody></table>`
    : '<p style="color:var(--text-muted);">Nenhuma prop explícita declarada.</p>';

  view.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
      <div>
        <h2>${escapeHtml(comp.name)}</h2>
        <code style="color:var(--accent-blue);">&lt;${escapeHtml(comp.tag)}&gt;</code>
      </div>
      <span class="badge-pill badge-blue">${escapeHtml(comp.path)}</span>
    </div>
    <div class="card">${propsHtml}</div>
    <div class="card"><pre class="code-block"><code>${escapeHtml(comp.sourceCode || '')}</code></pre></div>
  `;
}

async function loadRoutes() {
  try {
    const res = await fetch('/api/routes');
    const routes = await res.json();
    const tbody = document.getElementById('routesTableBody');
    if (!tbody) return;
    tbody.innerHTML = routes.map(r => `
      <tr>
        <td><code>${escapeHtml(r.path)}</code></td>
        <td><strong>${escapeHtml(r.component)}</strong></td>
        <td>${r.requiresAuth ? '<span class="badge-pill badge-purple">JWT</span>' : '<span style="color:var(--text-muted);">Público</span>'}</td>
        <td><a href="http://localhost:${liveTelemetry.mormot?.port || 8090}${escapeHtml(r.path)}" target="_blank" class="btn btn-outline btn-sm">Abrir SSR ↗</a></td>
      </tr>
    `).join('');
  } catch {}
}

async function runBuild() {
  switchTab('tests');
  appendConsole('\n[Studio] Executando bv build...');
  const res = await fetch('/api/actions/build', { method: 'POST' });
  const data = await res.json();
  appendConsole(data.output || 'Build finalizado.');
}

async function runTests() {
  switchTab('tests');
  appendConsole('\n[Studio] Executando bv test...');
  const res = await fetch('/api/actions/test', { method: 'POST' });
  const data = await res.json();
  appendConsole(data.output || 'Testes finalizados.');
}

async function pingMormot() {
  try {
    const res = await fetch('/api/actions/mormot-status', { method: 'POST' });
    const data = await res.json();
    alert('mORMot 2 Status:\n' + JSON.stringify(data, null, 2));
  } catch {
    alert('Servidor mORMot 2 offline.');
  }
}

async function syncMobile() {
  switchTab('tests');
  appendConsole('\n[Studio] Executando bv mobile sync...');
  const res = await fetch('/api/actions/mobile-sync', { method: 'POST' });
  const data = await res.json();
  appendConsole(data.output || 'Sync mobile finalizado.');
}

async function syncDesktop() {
  switchTab('tests');
  appendConsole('\n[Studio] Executando bv desktop sync...');
  const res = await fetch('/api/actions/desktop-sync', { method: 'POST' });
  const data = await res.json();
  appendConsole(data.output || 'Sync desktop finalizado.');
}

async function scaffoldCrudDialog() {
  const model = prompt('Nome do Modelo Pascal (ex: Invoice):');
  if (!model) return;
  const fieldsStr = prompt('Campos (opcional, ex: title:string total:currency):', 'name:string amount:currency active:boolean');
  const fields = fieldsStr ? fieldsStr.trim().split(/\s+/) : [];
  switchTab('tests');
  appendConsole('\n[Studio] Executando bv mormot crud ' + model + ' ' + fields.join(' ') + '...');
  const res = await fetch('/api/actions/crud', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, fields })
  });
  const data = await res.json();
  appendConsole(data.output || 'Concluído.');
  loadErSchema();
  loadComponents();
}

function appendConsole(text) {
  const el = document.getElementById('terminalOutput');
  if (!el) return;
  el.innerText += '\n' + text;
  el.scrollTop = el.scrollHeight;
}

function clearConsole() {
  const el = document.getElementById('terminalOutput');
  if (el) el.innerText = '[Console limpo]';
}

function switchTab(tabId) {
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('main > section').forEach(el => el.style.display = 'none');
  const targetSec = document.getElementById('tab-' + tabId);
  if (targetSec) targetSec.style.display = 'block';
  const activeNav = document.querySelector(`.nav-item[data-tab="${tabId}"]`);
  if (activeNav) activeNav.classList.add('active');
}

function toggleTheme() {
  const html = document.documentElement;
  html.setAttribute('data-theme', html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
}

Object.assign(window, {
  initStudio, sendMockPacket, clearWsLog, runBuild, runTests, pingMormot,
  syncMobile, syncDesktop, scaffoldCrudDialog, clearConsole, switchTab, toggleTheme,
  filterComponents, addErTable, renameErTable, removeErTable, addErCol, updateErCol,
  removeErCol, autoLayoutEr, saveErSchema, previewErCode, setErPreviewMode,
  generateSingleErTable, generateAllErTables, refreshTelemetry, renderTimeTravelTab,
  jumpTimeTravel, stepTimeTravel
});

window.addEventListener('DOMContentLoaded', initStudio);
