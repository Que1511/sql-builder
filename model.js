// ============== Data Model ==============
let tables = [];
let relations = [];
let nextTableId = 1;
let selectedTableId = null;
let selectedRelationId = null;
let activeSQLTab = 'select';

const FIELD_TYPES = ['INT','BIGINT','VARCHAR','TEXT','CHAR','BOOLEAN','DATE','TIMESTAMP','DECIMAL','FLOAT','DOUBLE','JSON','BLOB','ENUM','UUID','SERIAL','SMALLINT','TINYINT','MEDIUMINT','REAL'];

function createField(overrides) {
  return {
    id: genFieldId(),
    name: 'new_field',
    type: 'VARCHAR',
    pk: false,
    nn: false,
    unique: false,
    autoIncrement: false,
    unsigned: false,
    defaultVal: '',
    check: '',
    comment: '',
    length: '',
    scale: '',
    ...overrides
  };
}

function createTable(x, y) {
  return {
    id: nextTableId++,
    name: 'table_' + (tables.length + 1),
    x, y,
    comment: '',
    engine: '',
    charset: '',
    fields: [createField({ name: 'id', type: 'INT', pk: true, nn: true })]
  };
}

function getTable(id) { return tables.find(t => t.id === id); }

function addTable(x, y) {
  if (x === undefined) {
    const rect = canvasWrap.getBoundingClientRect();
    x = (rect.width / 2 - viewX) / zoom - 100;
    y = (rect.height / 2 - viewY) / zoom - 50;
  }
  const t = createTable(x, y);
  tables.push(t);
  renderTableDOM(t);
  selectTable(t.id);
  generateAllSQL();
  renderMinimap();
  return t;
}

function removeTable(id) {
  tables = tables.filter(t => t.id !== id);
  relations = relations.filter(r => r.fromTable !== id && r.toTable !== id);
  const el = document.querySelector(`.table-card[data-id="${id}"]`);
  if (el) el.remove();
  if (selectedTableId === id) { selectedTableId = null; renderSidebar(); }
  generateAllSQL();
  drawLines();
  renderMinimap();
}

function addField(tableId) {
  const t = getTable(tableId);
  if (!t) return;
  const f = createField();
  t.fields.push(f);
  refreshTableDOM(t);
  selectTable(tableId);
  generateAllSQL();
  setTimeout(() => highlightFieldInSidebar(f.id), 50);
}

function removeField(tableId, fieldId) {
  const t = getTable(tableId);
  if (!t) return;
  t.fields = t.fields.filter(f => f.id !== fieldId);
  relations = relations.filter(r => !(r.fromTable === tableId && r.fromField === fieldId) && !(r.toTable === tableId && r.toField === fieldId));
  refreshTableDOM(t);
  selectTable(tableId);
  generateAllSQL();
}

function updateTableName(id, name) {
  const t = getTable(id);
  if (!t) return;
  t.name = name.trim() || t.name;
  refreshTableDOM(t);
  generateAllSQL();
}

function updateTableProp(id, prop, val) {
  const t = getTable(id);
  if (!t) return;
  t[prop] = val;
  generateAllSQL();
}

function updateField(tableId, fieldId, changes) {
  const t = getTable(tableId);
  if (!t) return;
  const f = t.fields.find(x => x.id === fieldId);
  if (!f) return;
  Object.assign(f, changes);
  refreshTableDOM(t);
  generateAllSQL();
}

function highlightFieldInSidebar(fid) {
  document.querySelectorAll('.field-list-item').forEach(el => {
    el.classList.toggle('active', el.dataset.fid === fid);
  });
}

// ============== Relations ==============
function addRelation(fromTable, fromField, toTable, toField) {
  const exists = relations.some(r =>
    (r.fromTable === fromTable && r.fromField === fromField && r.toTable === toTable && r.toField === toField) ||
    (r.fromTable === toTable && r.fromField === toField && r.toTable === fromTable && r.toField === fromField)
  );
  if (exists) return;
  const r = { id: 'r' + genId(), fromTable, fromField, toTable, toField, type: '1:N', onDelete: '', onUpdate: '' };
  relations.push(r);
  refreshTableDOM(getTable(fromTable));
  refreshTableDOM(getTable(toTable));
  drawLines();
  generateAllSQL();
  selectRelation(r.id);
}

function removeRelation(id) {
  const r = relations.find(x => x.id === id);
  relations = relations.filter(x => x.id !== id);
  if (r) {
    refreshTableDOM(getTable(r.fromTable));
    refreshTableDOM(getTable(r.toTable));
  }
  if (selectedRelationId === id) { selectedRelationId = null; renderSidebar(); }
  drawLines();
  generateAllSQL();
}

function updateRelationType(id, type) {
  const r = relations.find(x => x.id === id);
  if (r) { r.type = type; drawLines(); generateAllSQL(); }
}

function updateRelationProp(id, prop, val) {
  const r = relations.find(x => x.id === id);
  if (r) { r[prop] = val; generateAllSQL(); }
}

// ============== Selection ==============
function selectTable(id) {
  selectedTableId = id;
  selectedRelationId = null;
  document.querySelectorAll('.table-card').forEach(el => {
    el.classList.toggle('selected', parseInt(el.dataset.id) === id);
  });
  renderSidebar();
}

function selectRelation(id) {
  selectedRelationId = id;
  selectedTableId = null;
  document.querySelectorAll('.table-card').forEach(el => el.classList.remove('selected'));
  renderSidebar();
  drawLines();
}

// ============== Export / Import Project ==============
function exportProject() {
  const data = { tables, relations, nextTableId };
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'sql-builder-project.json'; a.click();
  URL.revokeObjectURL(url);
  toast('项目已导出');
}

function importProject() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json';
  input.onchange = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const data = JSON.parse(ev.target.result);
        loadProject(data);
        toast('项目已导入');
      } catch { toast('JSON 解析失败'); }
    };
    reader.readAsText(file);
  };
  input.click();
}

function loadProject(data) {
  tablesLayer.innerHTML = '';
  tables = (data.tables || []).map(t => ({ comment: '', engine: '', charset: '', ...t, fields: t.fields.map(f => createField(f)) }));
  relations = (data.relations || []).map(r => ({ onDelete: '', onUpdate: '', ...r }));
  nextTableId = data.nextTableId || 1;
  selectedTableId = null;
  selectedRelationId = null;
  for (const t of tables) renderTableDOM(t);
  drawLines();
  generateAllSQL();
  renderSidebar();
  renderMinimap();
}

function clearCanvas() {
  if (tables.length === 0) return;
  if (!confirm('确定清空所有表和关系？')) return;
  tables = [];
  relations = [];
  nextTableId = 1;
  selectedTableId = null;
  selectedRelationId = null;
  tablesLayer.innerHTML = '';
  drawLines();
  generateAllSQL();
  renderSidebar();
  renderMinimap();
}
