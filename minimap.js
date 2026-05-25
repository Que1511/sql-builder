// ============== Minimap ==============
function renderMinimap() {
  const mc = document.getElementById('minimap-canvas');
  if (!mc) return;
  const ctx = mc.getContext('2d');
  mc.width = 160 * devicePixelRatio;
  mc.height = 100 * devicePixelRatio;
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  ctx.clearRect(0, 0, 160, 100);

  if (tables.length === 0) return;

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const t of tables) {
    minX = Math.min(minX, t.x);
    minY = Math.min(minY, t.y);
    maxX = Math.max(maxX, t.x + 200);
    maxY = Math.max(maxY, t.y + t.fields.length * 24 + 40);
  }
  const pad = 50;
  minX -= pad; minY -= pad; maxX += pad; maxY += pad;
  const scale = Math.min(160 / (maxX - minX), 100 / (maxY - minY));

  for (const t of tables) {
    const x = (t.x - minX) * scale;
    const y = (t.y - minY) * scale;
    const w = 200 * scale;
    const h = (t.fields.length * 24 + 40) * scale;
    ctx.fillStyle = t.id === selectedTableId ? '#007acc' : '#555';
    ctx.fillRect(x, y, w, h);
  }

  const wrapRect = canvasWrap.getBoundingClientRect();
  const vx = (-viewX / zoom - minX) * scale;
  const vy = (-viewY / zoom - minY) * scale;
  const vw = (wrapRect.width / zoom) * scale;
  const vh = (wrapRect.height / zoom) * scale;
  ctx.strokeStyle = '#007acc';
  ctx.lineWidth = 1;
  ctx.strokeRect(vx, vy, vw, vh);
}
