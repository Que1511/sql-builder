// ============== Utils ==============
function esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2000);
}
function genId() { return Math.random().toString(36).slice(2, 9); }
function genFieldId() { return 'f' + genId(); }
