// ============== Canvas / View State ==============
let viewX = 0, viewY = 0, zoom = 1;
let isPanning = false, panStartX = 0, panStartY = 0;
let isDraggingTable = false, dragTableId = null, dragOffX = 0, dragOffY = 0;
let isDrawingLine = false, lineFromTable = null, lineFromField = null, lineMouseX = 0, lineMouseY = 0;
let spaceDown = false;

let canvasWrap, canvasEl, lineCanvas, lineCtx, tablesLayer;

function initCanvas() {
  canvasWrap = document.getElementById('canvas-wrap');
  canvasEl = document.getElementById('canvas');
  lineCanvas = document.getElementById('line-canvas');
  lineCtx = lineCanvas.getContext('2d');
  tablesLayer = document.getElementById('tables-layer');

  resizeLineCanvas();
  applyTransform();

  canvasWrap.addEventListener('wheel', onWheel, { passive: false });
  canvasWrap.addEventListener('mousedown', onCanvasMouseDown);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
  canvasWrap.addEventListener('dblclick', onCanvasDblClick);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', resizeLineCanvas);
}

function resizeLineCanvas() {
  const r = canvasWrap.getBoundingClientRect();
  lineCanvas.width = r.width * devicePixelRatio;
  lineCanvas.height = r.height * devicePixelRatio;
  lineCanvas.style.width = r.width + 'px';
  lineCanvas.style.height = r.height + 'px';
  lineCtx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  drawLines();
}

function applyTransform() {
  canvasEl.style.transform = `translate(${viewX}px,${viewY}px) scale(${zoom})`;
  document.getElementById('zoom-level').textContent = Math.round(zoom * 100) + '%';
  drawLines();
  renderMinimap();
}

function zoomBy(delta) {
  const rect = canvasWrap.getBoundingClientRect();
  zoomAt(rect.width / 2, rect.height / 2, delta);
}

function zoomAt(cx, cy, delta) {
  const oldZoom = zoom;
  zoom = Math.max(0.2, Math.min(3, zoom + delta));
  const ratio = zoom / oldZoom;
  viewX = cx - (cx - viewX) * ratio;
  viewY = cy - (cy - viewY) * ratio;
  applyTransform();
}

function resetView() { viewX = 0; viewY = 0; zoom = 1; applyTransform(); }

// ============== Mouse Events ==============
function onWheel(e) {
  e.preventDefault();
  const rect = canvasWrap.getBoundingClientRect();
  zoomAt(e.clientX - rect.left, e.clientY - rect.top, e.deltaY > 0 ? -0.08 : 0.08);
}

function onCanvasMouseDown(e) {
  removeContextMenu();
  if (e.button === 1 || (e.button === 0 && spaceDown)) {
    isPanning = true;
    panStartX = e.clientX - viewX;
    panStartY = e.clientY - viewY;
    canvasWrap.classList.add('grabbing');
    e.preventDefault();
    return;
  }
  if (e.button === 0 && (e.target === canvasWrap || e.target === canvasEl || e.target === tablesLayer || e.target === lineCanvas)) {
    const rect = canvasWrap.getBoundingClientRect();
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    let hitRelation = false;
    for (const r of relations) {
      const pts = getRelationPoints(r);
      if (!pts) continue;
      const sx = pts.sx * zoom + viewX, sy = pts.sy * zoom + viewY;
      const ex = pts.ex * zoom + viewX, ey = pts.ey * zoom + viewY;
      if (distToSegment(mx, my, sx, sy, ex, ey) < 15) {
        selectRelation(r.id);
        hitRelation = true;
        break;
      }
    }
    if (!hitRelation && !isDrawingLine) {
      selectTable(null);
      selectRelation(null);
    }
  }
}

function onMouseMove(e) {
  if (isPanning) {
    viewX = e.clientX - panStartX;
    viewY = e.clientY - panStartY;
    applyTransform();
    return;
  }
  if (isDraggingTable && dragTableId !== null) {
    const t = getTable(dragTableId);
    if (!t) return;
    const rect = canvasWrap.getBoundingClientRect();
    t.x = (e.clientX - rect.left - viewX) / zoom - dragOffX;
    t.y = (e.clientY - rect.top - viewY) / zoom - dragOffY;
    updateTableDOM(t);
    drawLines();
    renderMinimap();
    return;
  }
  if (isDrawingLine) {
    const rect = canvasWrap.getBoundingClientRect();
    lineMouseX = (e.clientX - rect.left - viewX) / zoom;
    lineMouseY = (e.clientY - rect.top - viewY) / zoom;
    drawLines();
    return;
  }
}

function onMouseUp(e) {
  if (isPanning) {
    isPanning = false;
    canvasWrap.classList.remove('grabbing');
  }
  if (isDraggingTable) {
    isDraggingTable = false;
    const card = document.querySelector(`.table-card[data-id="${dragTableId}"]`);
    if (card) card.classList.remove('dragging');
    dragTableId = null;
  }
  if (isDrawingLine) {
    isDrawingLine = false;
    lineFromTable = null;
    lineFromField = null;
    drawLines();
  }
}

function onCanvasDblClick(e) {
  if (e.target !== canvasWrap && e.target !== canvasEl && e.target !== tablesLayer && e.target !== lineCanvas) return;
  const rect = canvasWrap.getBoundingClientRect();
  const x = (e.clientX - rect.left - viewX) / zoom;
  const y = (e.clientY - rect.top - viewY) / zoom;
  addTable(x, y);
}

function onKeyDown(e) {
  if (e.code === 'Space' && !e.target.matches('input,textarea,select')) {
    spaceDown = true;
    canvasWrap.style.cursor = 'grab';
    e.preventDefault();
  }
  if (e.code === 'Delete' && !e.target.matches('input,textarea,select')) {
    if (selectedTableId !== null) removeTable(selectedTableId);
    else if (selectedRelationId !== null) removeRelation(selectedRelationId);
  }
}

function onKeyUp(e) {
  if (e.code === 'Space') {
    spaceDown = false;
    canvasWrap.style.cursor = '';
  }
}

// ============== Table DOM ==============
function renderTableDOM(t) {
  const div = document.createElement('div');
  div.className = 'table-card';
  div.dataset.id = t.id;
  div.style.left = t.x + 'px';
  div.style.top = t.y + 'px';
  updateTableContent(div, t);
  tablesLayer.appendChild(div);

  div.querySelector('.table-header').addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    e.stopPropagation();
    isDraggingTable = true;
    dragTableId = t.id;
    div.classList.add('dragging');
    const rect = canvasWrap.getBoundingClientRect();
    dragOffX = (e.clientX - rect.left - viewX) / zoom - t.x;
    dragOffY = (e.clientY - rect.top - viewY) / zoom - t.y;
    selectTable(t.id);
  });

  div.addEventListener('mousedown', e => {
    if (e.button === 0) { e.stopPropagation(); selectTable(t.id); }
  });

  div.addEventListener('contextmenu', e => {
    e.preventDefault();
    e.stopPropagation();
    selectTable(t.id);
    showContextMenu(e.clientX, e.clientY, [
      { label: '添加字段', action: () => addField(t.id) },
      { label: '重命名', action: () => renameTablePrompt(t.id) },
      { sep: true },
      { label: '删除表', action: () => removeTable(t.id), danger: true }
    ]);
  });
}

function updateTableDOM(t) {
  const div = document.querySelector(`.table-card[data-id="${t.id}"]`);
  if (!div) return;
  div.style.left = t.x + 'px';
  div.style.top = t.y + 'px';
}

function updateTableContent(div, t) {
  const hasFk = fid => relations.some(r => (r.fromTable === t.id && r.fromField === fid) || (r.toTable === t.id && r.toField === fid));
  div.innerHTML = `
    <div class="table-header">
      <span class="table-name">${esc(t.name)}</span>
      <span class="table-badge">${t.fields.length}F</span>
    </div>
    <div class="table-fields">${t.fields.map(f => {
      let keyCls = '', keyLabel = '';
      if (f.pk && hasFk(f.id)) { keyCls = 'pkfk'; keyLabel = 'PF'; }
      else if (f.pk) { keyCls = 'pk'; keyLabel = 'PK'; }
      else if (hasFk(f.id)) { keyCls = 'fk'; keyLabel = 'FK'; }
      const typeDisplay = f.length ? `${f.type}(${f.length}${f.scale ? ',' + f.scale : ''})` : f.type;
      const badges = [];
      if (f.nn) badges.push('<span class="field-nn">NN</span>');
      if (f.unique) badges.push('<span class="field-uq">UQ</span>');
      if (f.autoIncrement) badges.push('<span class="field-ai">AI</span>');
      return `<div class="field-row" data-fid="${f.id}">
        <div class="field-dot left" data-side="left" data-fid="${f.id}" data-tid="${t.id}"></div>
        ${keyLabel ? `<span class="field-key ${keyCls}">${keyLabel}</span>` : '<span style="width:18px"></span>'}
        <span class="field-name">${esc(f.name)}</span>
        <span class="field-type">${typeDisplay}</span>
        ${badges.join('')}
        <div class="field-dot right" data-side="right" data-fid="${f.id}" data-tid="${t.id}"></div>
      </div>`;
    }).join('')}</div>
    <div class="table-add-field" data-tid="${t.id}">+ 添加字段</div>
  `;

  div.querySelectorAll('.field-dot').forEach(dot => {
    dot.addEventListener('mousedown', e => {
      e.stopPropagation();
      isDrawingLine = true;
      lineFromTable = parseInt(dot.dataset.tid);
      lineFromField = dot.dataset.fid;
      const rect = canvasWrap.getBoundingClientRect();
      lineMouseX = (e.clientX - rect.left - viewX) / zoom;
      lineMouseY = (e.clientY - rect.top - viewY) / zoom;
    });
    dot.addEventListener('mouseup', e => {
      if (isDrawingLine && lineFromTable !== null) {
        const toTable = parseInt(dot.dataset.tid);
        const toField = dot.dataset.fid;
        if (lineFromTable !== toTable) {
          addRelation(lineFromTable, lineFromField, toTable, toField);
        }
      }
    });
  });

  div.querySelector('.table-add-field').addEventListener('click', e => {
    e.stopPropagation();
    addField(t.id);
  });

  div.querySelectorAll('.field-row').forEach(row => {
    row.addEventListener('click', e => {
      e.stopPropagation();
      selectTable(t.id);
      highlightFieldInSidebar(row.dataset.fid);
    });
  });
}

function refreshTableDOM(t) {
  if (!t) return;
  const div = document.querySelector(`.table-card[data-id="${t.id}"]`);
  if (!div) return;
  updateTableContent(div, t);
  drawLines();
}

function renameTablePrompt(id) {
  const t = getTable(id);
  if (!t) return;
  const name = prompt('表名:', t.name);
  if (name && name.trim()) {
    t.name = name.trim();
    refreshTableDOM(t);
    generateAllSQL();
    if (selectedTableId === id) renderSidebar();
  }
}

// ============== Draw Lines ==============
function drawLines() {
  if (!lineCtx) return;
  const rect = canvasWrap.getBoundingClientRect();
  lineCtx.clearRect(0, 0, rect.width, rect.height);

  for (const r of relations) {
    const pts = getRelationPoints(r);
    if (!pts) continue;
    const sx = pts.sx * zoom + viewX, sy = pts.sy * zoom + viewY;
    const ex = pts.ex * zoom + viewX, ey = pts.ey * zoom + viewY;
    const isSelected = r.id === selectedRelationId;
    drawCurve(sx, sy, ex, ey, isSelected ? '#007acc' : '#666', isSelected ? 2.5 : 1.5);
    const mx = (sx + ex) / 2, my = (sy + ey) / 2;
    lineCtx.font = '10px sans-serif';
    lineCtx.fillStyle = isSelected ? '#007acc' : '#888';
    lineCtx.textAlign = 'center';
    lineCtx.fillText(r.type, mx, my - 6);
    drawArrow(ex, ey, Math.atan2(ey - sy, ex - sx), isSelected ? '#007acc' : '#666');
  }

  if (isDrawingLine && lineFromTable !== null) {
    const fromDot = document.querySelector(`.field-dot[data-tid="${lineFromTable}"][data-fid="${lineFromField}"][data-side="right"]`);
    if (fromDot) {
      const dotRect = fromDot.getBoundingClientRect();
      const sx = dotRect.left + dotRect.width / 2 - rect.left;
      const sy = dotRect.top + dotRect.height / 2 - rect.top;
      const ex = lineMouseX * zoom + viewX;
      const ey = lineMouseY * zoom + viewY;
      drawCurve(sx, sy, ex, ey, '#007acc', 2);
    }
  }
}

function getRelationPoints(r) {
  const fromDot = document.querySelector(`.table-card[data-id="${r.fromTable}"] .field-dot[data-fid="${r.fromField}"][data-side="right"]`);
  const toDot = document.querySelector(`.table-card[data-id="${r.toTable}"] .field-dot[data-fid="${r.toField}"][data-side="left"]`);
  if (!fromDot || !toDot) return null;
  const rect = canvasWrap.getBoundingClientRect();
  const fr = fromDot.getBoundingClientRect();
  const tr = toDot.getBoundingClientRect();
  return {
    sx: (fr.left + fr.width / 2 - rect.left - viewX) / zoom,
    sy: (fr.top + fr.height / 2 - rect.top - viewY) / zoom,
    ex: (tr.left + tr.width / 2 - rect.left - viewX) / zoom,
    ey: (tr.top + tr.height / 2 - rect.top - viewY) / zoom
  };
}

function drawCurve(x1, y1, x2, y2, color, width) {
  const dx = Math.abs(x2 - x1) * 0.5;
  lineCtx.beginPath();
  lineCtx.moveTo(x1, y1);
  lineCtx.bezierCurveTo(x1 + dx, y1, x2 - dx, y2, x2, y2);
  lineCtx.strokeStyle = color;
  lineCtx.lineWidth = width;
  lineCtx.stroke();
}

function drawArrow(x, y, angle, color) {
  const size = 8;
  lineCtx.save();
  lineCtx.translate(x, y);
  lineCtx.rotate(angle);
  lineCtx.beginPath();
  lineCtx.moveTo(0, 0);
  lineCtx.lineTo(-size, -size / 2.5);
  lineCtx.lineTo(-size, size / 2.5);
  lineCtx.closePath();
  lineCtx.fillStyle = color;
  lineCtx.fill();
  lineCtx.restore();
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

// ============== Context Menu ==============
function showContextMenu(x, y, items) {
  removeContextMenu();
  const menu = document.createElement('div');
  menu.className = 'ctx-menu';
  menu.style.left = x + 'px';
  menu.style.top = y + 'px';
  for (const item of items) {
    if (item.sep) {
      const sep = document.createElement('div');
      sep.className = 'ctx-sep';
      menu.appendChild(sep);
      continue;
    }
    const div = document.createElement('div');
    div.className = 'ctx-item' + (item.danger ? ' danger' : '');
    div.textContent = item.label;
    div.onclick = () => { removeContextMenu(); item.action(); };
    menu.appendChild(div);
  }
  document.body.appendChild(menu);
}

function removeContextMenu() {
  document.querySelectorAll('.ctx-menu').forEach(el => el.remove());
}
