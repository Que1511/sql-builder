// ============== SQL Generation ==============
function generateAllSQL() {
  const dialect = document.getElementById('dialect').value;
  const sqls = { select: genSelectSQL(dialect), create: genCreateSQL(dialect) };
  renderSQL(sqls[activeSQLTab]);
  window._sqlCache = sqls;
}

function genSelectSQL(dialect) {
  if (tables.length === 0) return '-- 没有表';
  const lines = [];
  if (relations.length > 0) {
    const connected = new Set();
    const joinOrder = [];
    const start = tables[0];
    connected.add(start.id);
    joinOrder.push(start.id);
    let changed = true;
    while (changed) {
      changed = false;
      for (const r of relations) {
        if (connected.has(r.fromTable) && !connected.has(r.toTable)) {
          connected.add(r.toTable);
          joinOrder.push(r.toTable);
          changed = true;
        } else if (connected.has(r.toTable) && !connected.has(r.fromTable)) {
          connected.add(r.fromTable);
          joinOrder.push(r.fromTable);
          changed = true;
        }
      }
    }
    const mainT = getTable(joinOrder[0]);
    const selectCols = [];
    for (const tid of joinOrder) {
      const t = getTable(tid);
      if (!t) continue;
      for (const f of t.fields) {
        selectCols.push(`${alias(t.id)}.${q(f.name, dialect)}`);
      }
    }
    lines.push(`SELECT`);
    lines.push(`  ${selectCols.join(',\n  ')}`);
    lines.push(`FROM ${q(mainT.name, dialect)} AS ${alias(mainT.id)}`);
    for (const r of relations) {
      if (connected.has(r.fromTable) && connected.has(r.toTable)) continue;
      const fromT = getTable(r.fromTable);
      const toT = getTable(r.toTable);
      if (!fromT || !toT) continue;
      const fromF = fromT.fields.find(f => f.id === r.fromField);
      const toF = toT.fields.find(f => f.id === r.toField);
      if (!fromF || !toF) continue;
      const joinTarget = connected.has(r.toTable) ? r.fromTable : r.toTable;
      const joinSource = joinTarget === r.toTable ? r.fromTable : r.toTable;
      const joinSrcF = joinSource === r.fromTable ? fromF : toF;
      const joinTgtF = joinTarget === r.toTable ? toF : fromF;
      const joinTgtT = getTable(joinTarget);
      lines.push(`${r.type === 'N:M' ? 'INNER' : 'LEFT'} JOIN ${q(joinTgtT.name, dialect)} AS ${alias(joinTarget)}`);
      lines.push(`  ON ${alias(joinSource)}.${q(joinSrcF.name, dialect)} = ${alias(joinTarget)}.${q(joinTgtF.name, dialect)}`);
    }
    lines.push(`;`);
  } else {
    for (const t of tables) {
      lines.push(`SELECT ${t.fields.map(f => q(f.name, dialect)).join(', ')}`);
      lines.push(`FROM ${q(t.name, dialect)};`);
      lines.push('');
    }
  }
  return lines.join('\n');
}

function genCreateSQL(dialect) {
  if (tables.length === 0) return '-- 没有表';
  const lines = [];
  for (const t of tables) {
    lines.push(`CREATE TABLE ${q(t.name, dialect)} (`);
    const colDefs = [];
    const pks = [];
    const uniques = [];
    for (const f of t.fields) {
      let col = `  ${q(f.name, dialect)} ${mapType(f.type, dialect)}`;
      if (f.length) col += `(${f.length}${f.scale ? ',' + f.scale : ''})`;
      if (f.unsigned && dialect === 'mysql') col += ' UNSIGNED';
      if (f.autoIncrement) {
        if (dialect === 'postgresql') col = `  ${q(f.name, dialect)} SERIAL`;
        else if (dialect === 'sqlite') col += ' AUTOINCREMENT';
        else col += ' AUTO_INCREMENT';
      }
      if (f.pk && dialect === 'sqlite' && !f.autoIncrement) col += ' PRIMARY KEY';
      if (f.nn && !f.pk) col += ' NOT NULL';
      if (f.defaultVal) col += ` DEFAULT ${f.defaultVal}`;
      if (f.check) col += ` CHECK(${f.check})`;
      if (f.comment && dialect === 'mysql') col += ` COMMENT '${f.comment}'`;
      colDefs.push(col);
      if (f.pk) pks.push(q(f.name, dialect));
      if (f.unique && !f.pk) uniques.push(q(f.name, dialect));
    }
    if (pks.length > 0 && dialect !== 'sqlite') {
      colDefs.push(`  PRIMARY KEY (${pks.join(', ')})`);
    }
    for (const uq of uniques) {
      colDefs.push(`  UNIQUE (${uq})`);
    }
    for (const r of relations) {
      if (r.fromTable !== t.id && r.toTable !== t.id) continue;
      const isFrom = r.fromTable === t.id;
      const localField = isFrom ? r.fromField : r.toField;
      const remoteTableId = isFrom ? r.toTable : r.fromTable;
      const remoteField = isFrom ? r.toField : r.fromField;
      const localF = t.fields.find(f => f.id === localField);
      const remoteT = getTable(remoteTableId);
      const remoteF = remoteT?.fields.find(f => f.id === remoteField);
      if (localF && remoteF && remoteT) {
        let fk = `  FOREIGN KEY (${q(localF.name, dialect)}) REFERENCES ${q(remoteT.name, dialect)}(${q(remoteF.name, dialect)})`;
        if (r.onDelete) fk += ` ON DELETE ${r.onDelete}`;
        if (r.onUpdate) fk += ` ON UPDATE ${r.onUpdate}`;
        colDefs.push(fk);
      }
    }
    lines.push(colDefs.join(',\n'));
    let suffix = `);`;
    if (t.comment && dialect === 'mysql') suffix = `) COMMENT='${t.comment}';`;
    if (t.engine && dialect === 'mysql') suffix = suffix.replace(';', ` ENGINE=${t.engine};`);
    if (t.charset && dialect === 'mysql') suffix = suffix.replace(';', ` DEFAULT CHARSET=${t.charset};`);
    lines.push(suffix);
    lines.push('');
  }
  return lines.join('\n');
}


function q(name, dialect) {
  if (dialect === 'mysql') return '`' + name + '`';
  return '"' + name + '"';
}

function alias(tableId) {
  const t = getTable(tableId);
  return t ? t.name.substring(0, 3).toLowerCase() : 't';
}

function mapType(type, dialect) {
  const map = {
    'SERIAL': dialect === 'postgresql' ? 'SERIAL' : 'INT',
    'UUID': dialect === 'postgresql' ? 'UUID' : 'CHAR(36)',
    'JSON': dialect === 'mysql' ? 'JSON' : dialect === 'postgresql' ? 'JSONB' : 'TEXT',
    'BOOLEAN': dialect === 'mysql' ? 'TINYINT(1)' : 'BOOLEAN',
    'BLOB': dialect === 'mysql' ? 'LONGBLOB' : dialect === 'postgresql' ? 'BYTEA' : 'BLOB',
  };
  return map[type] || type;
}

// ============== SQL Render ==============
function renderSQL(sql) {
  const el = document.getElementById('sql-output');
  el.innerHTML = highlightSQL(sql);
}

function highlightSQL(sql) {
  const keywords = ['SELECT','FROM','WHERE','JOIN','LEFT','RIGHT','INNER','OUTER','ON','AS','AND','OR','INSERT','INTO','VALUES','CREATE','TABLE','PRIMARY','KEY','FOREIGN','REFERENCES','NOT','NULL','DEFAULT','GROUP','BY','ORDER','ASC','DESC','LIMIT','OFFSET','UNION','DISTINCT','SET','UPDATE','DELETE','DROP','ALTER','ADD','INDEX','EXISTS','IF','AUTO_INCREMENT','AUTOINCREMENT','CASCADE','RESTRICT','CHECK','UNIQUE','CONSTRAINT','COMMENT','ENGINE','CHARSET','UNSIGNED','AUTO_INCREMENT'];
  const types = ['INT','BIGINT','VARCHAR','TEXT','CHAR','BOOLEAN','DATE','TIMESTAMP','DECIMAL','FLOAT','DOUBLE','JSON','JSONB','BLOB','BYTEA','UUID','SERIAL','TINYINT','LONGBLOB','SMALLINT','MEDIUMINT','REAL','NUMERIC'];

  // Extract comments first to avoid keyword highlighting inside them
  const comments = [];
  let safe = esc(sql)
    .replace(/(--[^\n]*)/g, m => { comments.push(m); return `__COMMENT_${comments.length - 1}__`; })
    .replace(/(\/\*[\s\S]*?\*\/)/g, m => { comments.push(m); return `__COMMENT_${comments.length - 1}__`; });

  safe = safe.replace(/\b([a-zA-Z_]\w*)\b/g, (m, word) => {
    const upper = word.toUpperCase();
    if (keywords.includes(upper)) return `<span class="syn-keyword">${word}</span>`;
    if (types.includes(upper)) return `<span class="syn-type">${word}</span>`;
    return m;
  }).replace(/'([^']*)'/g, `<span class="syn-string">'$1'</span>`)
    .replace(/\b(\d+)\b/g, `<span class="syn-number">$1</span>`);

  // Restore comments
  return safe.replace(/__COMMENT_(\d+)__/g, (_, i) => `<span class="syn-comment">${comments[i]}</span>`);
}

function switchSQLTab(tab) {
  activeSQLTab = tab;
  document.querySelectorAll('.sql-tab').forEach(el => el.classList.toggle('active', el.dataset.tab === tab));
  renderSQL(window._sqlCache?.[tab] || '');
}

function copySQL() {
  const sql = window._sqlCache?.[activeSQLTab] || '';
  navigator.clipboard.writeText(sql).catch(() => {}).then(() => {
    const btn = document.querySelector('.sql-copy');
    btn.textContent = '已复制!';
    btn.classList.add('copied');
    setTimeout(() => { btn.textContent = '复制'; btn.classList.remove('copied'); }, 1500);
  });
}

// ============== Import SQL ==============
function importSQL() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal">
      <div class="modal-header">
        <span>导入 SQL</span>
        <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">×</button>
      </div>
      <div class="modal-body">
        <textarea id="import-sql-input" placeholder="粘贴 CREATE TABLE 语句..."></textarea>
      </div>
      <div class="modal-footer">
        <button class="tool-btn" onclick="this.closest('.modal-overlay').remove()">取消</button>
        <button class="tool-btn primary" onclick="doImportSQL()">导入</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  overlay.querySelector('textarea').focus();
}

function doImportSQL() {
  const input = document.getElementById('import-sql-input').value;
  if (!input.trim()) return;
  parseAndImportSQL(input);
  document.querySelector('.modal-overlay')?.remove();
  toast('SQL 导入成功');
}

function parseAndImportSQL(sql) {
  const regex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"']?(\w+)[`"']?\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)\s*(?:[^;]*?)\s*;/gi;
  let match;
  const newTables = [];
  const fkQueue = [];
  let offsetX = tables.length * 50;

  while ((match = regex.exec(sql)) !== null) {
    const tableName = match[1];
    const body = match[2];
    const tableSuffix = match[0].match(/\)\s*(.*);/)?.[1] || '';
    const fields = [];
    const lines = splitFieldLines(body);

    let tableComment = '', tableEngine = '', tableCharset = '';
    const commentMatch = tableSuffix.match(/COMMENT\s*=\s*'([^']*)'/i);
    if (commentMatch) tableComment = commentMatch[1];
    const engineMatch = tableSuffix.match(/ENGINE\s*=\s*(\w+)/i);
    if (engineMatch) tableEngine = engineMatch[1];
    const charsetMatch = tableSuffix.match(/(?:DEFAULT\s+)?CHARSET\s*=\s*(\w+)/i);
    if (charsetMatch) tableCharset = charsetMatch[1];

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (/^\s*(PRIMARY\s+KEY|FOREIGN\s+KEY|UNIQUE|CHECK|CONSTRAINT|INDEX|KEY)\s/i.test(trimmed)) {
        const fkMatch = trimmed.match(/FOREIGN\s+KEY\s*\([`"']?(\w+)[`"']?\)\s*REFERENCES\s+[`"']?(\w+)[`"']?\s*\([`"']?(\w+)[`"']?\)/i);
        if (fkMatch) {
          const onDelete = (trimmed.match(/ON\s+DELETE\s+(\w+(?:\s+\w+)?)/i) || [])[1] || '';
          const onUpdate = (trimmed.match(/ON\s+UPDATE\s+(\w+(?:\s+\w+)?)/i) || [])[1] || '';
          fkQueue.push({ fromTable: tableName, fromField: fkMatch[1], toTable: fkMatch[2], toField: fkMatch[3], onDelete, onUpdate });
        }
        continue;
      }
      const fieldMatch = trimmed.match(/^[`"']?(\w+)[`"']?\s+(\w+)(?:\((\d+)(?:,\s*(\d+))?\))?/i);
      if (!fieldMatch) continue;
      const fname = fieldMatch[1];
      let ftype = fieldMatch[2].toUpperCase();
      const flen = fieldMatch[3] || '';
      const fscale = fieldMatch[4] || '';
      const pk = /PRIMARY\s+KEY/i.test(trimmed);
      const nn = /NOT\s+NULL/i.test(trimmed);
      const unique = /\bUNIQUE\b/i.test(trimmed) && !pk;
      const autoInc = /AUTO_INCREMENT|AUTOINCREMENT|SERIAL/i.test(trimmed);
      const unsigned = /UNSIGNED/i.test(trimmed);
      const defaultMatch = trimmed.match(/DEFAULT\s+([^\s,]+)/i);
      const checkMatch = trimmed.match(/CHECK\s*\(([^)]+)\)/i);
      const commentMatch2 = trimmed.match(/COMMENT\s+'([^']*)'/i);
      fields.push(createField({
        name: fname, type: ftype, pk, nn, unique, autoIncrement: autoInc, unsigned,
        defaultVal: defaultMatch ? defaultMatch[1] : '',
        check: checkMatch ? checkMatch[1] : '',
        comment: commentMatch2 ? commentMatch2[1] : '',
        length: flen, scale: fscale
      }));
    }

    const t = {
      id: nextTableId++,
      name: tableName,
      x: 100 + offsetX,
      y: 100 + newTables.length * 200,
      comment: tableComment,
      engine: tableEngine,
      charset: tableCharset,
      fields: fields.length ? fields : [createField({ name: 'id', type: 'INT', pk: true, nn: true })]
    };
    newTables.push(t);
    offsetX += 280;
  }

  for (const t of newTables) {
    tables.push(t);
    renderTableDOM(t);
  }

  for (const fk of fkQueue) {
    const fromT = tables.find(t => t.name.toLowerCase() === fk.fromTable.toLowerCase());
    const toT = tables.find(t => t.name.toLowerCase() === fk.toTable.toLowerCase());
    if (!fromT || !toT) continue;
    const fromF = fromT.fields.find(f => f.name.toLowerCase() === fk.fromField.toLowerCase());
    const toF = toT.fields.find(f => f.name.toLowerCase() === fk.toField.toLowerCase());
    if (!fromF || !toF) continue;
    const rel = { id: 'r' + genId(), fromTable: fromT.id, fromField: fromF.id, toTable: toT.id, toField: toF.id, type: '1:N', onDelete: fk.onDelete, onUpdate: fk.onUpdate };
    relations.push(rel);
    refreshTableDOM(fromT);
    refreshTableDOM(toT);
  }

  for (const t of tables) refreshTableDOM(t);
  generateAllSQL();
  renderMinimap();
}

function splitFieldLines(body) {
  const lines = [];
  let depth = 0, current = '';
  for (const ch of body) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      lines.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) lines.push(current);
  return lines;
}
