// ============== Sidebar ==============
function renderSidebar() {
  const el = document.getElementById('sidebar-content');
  if (selectedTableId !== null) {
    const t = getTable(selectedTableId);
    if (!t) { el.innerHTML = '<div class="empty-state">未选中</div>'; return; }
    el.innerHTML = `
      <div class="form-group">
        <label class="form-label">表名</label>
        <input class="form-input" value="${esc(t.name)}" onchange="updateTableName(${t.id}, this.value)">
      </div>
      <div class="form-group">
        <label class="form-label">表注释</label>
        <input class="form-input" value="${esc(t.comment)}" onchange="updateTableProp(${t.id},'comment',this.value)" placeholder="表的描述...">
      </div>
      <div class="form-row">
        <div style="flex:1">
          <label class="form-label">引擎</label>
          <select class="form-input" onchange="updateTableProp(${t.id},'engine',this.value)">
            <option value="">默认</option>
            <option value="InnoDB" ${t.engine === 'InnoDB' ? 'selected' : ''}>InnoDB</option>
            <option value="MyISAM" ${t.engine === 'MyISAM' ? 'selected' : ''}>MyISAM</option>
          </select>
        </div>
        <div style="flex:1">
          <label class="form-label">字符集</label>
          <select class="form-input" onchange="updateTableProp(${t.id},'charset',this.value)">
            <option value="">默认</option>
            <option value="utf8mb4" ${t.charset === 'utf8mb4' ? 'selected' : ''}>utf8mb4</option>
            <option value="utf8" ${t.charset === 'utf8' ? 'selected' : ''}>utf8</option>
            <option value="latin1" ${t.charset === 'latin1' ? 'selected' : ''}>latin1</option>
          </select>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">字段 (${t.fields.length})</label>
        <div id="field-list">${t.fields.map(f => renderFieldEditor(t.id, f)).join('')}</div>
        <button class="btn-sm" style="margin-top:8px;width:100%" onclick="addField(${t.id})">+ 添加字段</button>
      </div>
    `;
  } else if (selectedRelationId !== null) {
    const r = relations.find(x => x.id === selectedRelationId);
    if (!r) { el.innerHTML = '<div class="empty-state">未选中</div>'; return; }
    const fromT = getTable(r.fromTable), toT = getTable(r.toTable);
    const fromF = fromT?.fields.find(f => f.id === r.fromField);
    const toF = toT?.fields.find(f => f.id === r.toField);
    el.innerHTML = `
      <div class="form-group">
        <label class="form-label">关系</label>
        <div style="font-size:12px;margin-bottom:8px">
          <span style="color:var(--yellow)">${esc(fromT?.name || '?')}</span>.<span style="color:var(--cyan)">${esc(fromF?.name || '?')}</span>
          <span style="color:var(--text-dim);margin:0 6px">→</span>
          <span style="color:var(--yellow)">${esc(toT?.name || '?')}</span>.<span style="color:var(--cyan)">${esc(toF?.name || '?')}</span>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">关系类型</label>
        <select class="form-input" onchange="updateRelationType('${r.id}', this.value)">
          <option value="1:1" ${r.type === '1:1' ? 'selected' : ''}>1:1 一对一</option>
          <option value="1:N" ${r.type === '1:N' ? 'selected' : ''}>1:N 一对多</option>
          <option value="N:M" ${r.type === 'N:M' ? 'selected' : ''}>N:M 多对多</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">ON DELETE</label>
        <select class="form-input" onchange="updateRelationProp('${r.id}','onDelete',this.value)">
          <option value="">无</option>
          <option value="CASCADE" ${r.onDelete === 'CASCADE' ? 'selected' : ''}>CASCADE</option>
          <option value="SET NULL" ${r.onDelete === 'SET NULL' ? 'selected' : ''}>SET NULL</option>
          <option value="RESTRICT" ${r.onDelete === 'RESTRICT' ? 'selected' : ''}>RESTRICT</option>
          <option value="NO ACTION" ${r.onDelete === 'NO ACTION' ? 'selected' : ''}>NO ACTION</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">ON UPDATE</label>
        <select class="form-input" onchange="updateRelationProp('${r.id}','onUpdate',this.value)">
          <option value="">无</option>
          <option value="CASCADE" ${r.onUpdate === 'CASCADE' ? 'selected' : ''}>CASCADE</option>
          <option value="SET NULL" ${r.onUpdate === 'SET NULL' ? 'selected' : ''}>SET NULL</option>
          <option value="RESTRICT" ${r.onUpdate === 'RESTRICT' ? 'selected' : ''}>RESTRICT</option>
          <option value="NO ACTION" ${r.onUpdate === 'NO ACTION' ? 'selected' : ''}>NO ACTION</option>
        </select>
      </div>
      <button class="btn-sm danger" style="width:100%;margin-top:12px" onclick="removeRelation('${r.id}')">删除关系</button>
    `;
  } else {
    el.innerHTML = '<div class="empty-state">选中表或连线<br>查看和编辑属性</div>';
  }
}

function renderFieldEditor(tableId, f) {
  const hasFk = relations.some(r => (r.fromTable === tableId && r.fromField === f.id) || (r.toTable === tableId && r.toField === f.id));
  const needsLength = ['VARCHAR','CHAR','DECIMAL','NUMERIC','FLOAT','DOUBLE'].includes(f.type);
  const needsScale = ['DECIMAL','NUMERIC','FLOAT','DOUBLE'].includes(f.type);
  return `<div class="field-list-item" data-fid="${f.id}">
    <div style="flex:1;display:flex;flex-direction:column;gap:6px">
      <div class="form-row" style="margin:0">
        <input class="form-input" style="flex:1" value="${esc(f.name)}" onchange="updateField(${tableId},'${f.id}',{name:this.value})" placeholder="字段名">
        <select class="form-input" style="width:90px" onchange="updateField(${tableId},'${f.id}',{type:this.value})">
          ${FIELD_TYPES.map(tp => `<option ${f.type === tp ? 'selected' : ''}>${tp}</option>`).join('')}
        </select>
      </div>
      ${needsLength ? `<div class="form-row" style="margin:0">
        <label class="form-label" style="margin:0;line-height:26px">长度</label>
        <input class="form-input" style="width:60px" value="${esc(f.length)}" onchange="updateField(${tableId},'${f.id}',{length:this.value})" placeholder="255">
        ${needsScale ? `<label class="form-label" style="margin:0;line-height:26px">精度</label>
        <input class="form-input" style="width:60px" value="${esc(f.scale)}" onchange="updateField(${tableId},'${f.id}',{scale:this.value})" placeholder="2">` : ''}
      </div>` : ''}
      <div class="form-row" style="margin:0;gap:8px;flex-wrap:wrap">
        <label class="form-check"><input type="checkbox" ${f.pk ? 'checked' : ''} onchange="updateField(${tableId},'${f.id}',{pk:this.checked})"> PK</label>
        <label class="form-check"><input type="checkbox" ${f.nn ? 'checked' : ''} onchange="updateField(${tableId},'${f.id}',{nn:this.checked})"> NN</label>
        <label class="form-check"><input type="checkbox" ${f.unique ? 'checked' : ''} onchange="updateField(${tableId},'${f.id}',{unique:this.checked})"> UQ</label>
        <label class="form-check"><input type="checkbox" ${f.autoIncrement ? 'checked' : ''} onchange="updateField(${tableId},'${f.id}',{autoIncrement:this.checked})"> AI</label>
        <label class="form-check"><input type="checkbox" ${f.unsigned ? 'checked' : ''} onchange="updateField(${tableId},'${f.id}',{unsigned:this.checked})"> UN</label>
      </div>
      <div class="form-row" style="margin:0">
        <input class="form-input" style="flex:1" value="${esc(f.defaultVal)}" onchange="updateField(${tableId},'${f.id}',{defaultVal:this.value})" placeholder="默认值">
      </div>
      <div class="form-row" style="margin:0">
        <input class="form-input" style="flex:1" value="${esc(f.check)}" onchange="updateField(${tableId},'${f.id}',{check:this.value})" placeholder="CHECK 表达式 (如: age > 0)">
      </div>
      <div class="form-row" style="margin:0">
        <input class="form-input" style="flex:1" value="${esc(f.comment)}" onchange="updateField(${tableId},'${f.id}',{comment:this.value})" placeholder="字段注释">
      </div>
      <div style="display:flex;justify-content:flex-end">
        <button class="btn-sm danger" onclick="removeField(${tableId},'${f.id}')" ${hasFk ? 'disabled title="存在关联关系"' : ''}>删除字段</button>
      </div>
    </div>
  </div>`;
}
