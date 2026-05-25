// ============== Theme ==============
function initTheme() {
  const saved = localStorage.getItem('sql-builder-theme') || 'dark';
  document.documentElement.dataset.theme = saved;
  updateThemeIcon(saved);
}

function toggleTheme() {
  const current = document.documentElement.dataset.theme;
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  localStorage.setItem('sql-builder-theme', next);
  updateThemeIcon(next);
  drawLines();
  renderMinimap();
}

function updateThemeIcon(theme) {
  const btn = document.getElementById('theme-btn');
  if (btn) btn.textContent = theme === 'dark' ? '☀' : '☾';
}

// ============== Init ==============
function init() {
  initTheme();
  initCanvas();
  generateAllSQL();
  renderMinimap();
  document.addEventListener('click', () => removeContextMenu());
}

// ============== Export Image ==============
async function exportImage() {
  if (tables.length === 0) { toast('没有表可导出'); return; }
  toast('正在生成图片...');
  try {
    const canvas = await html2canvas(canvasWrap, {
      backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#1e1e1e',
      scale: 2,
      useCORS: true,
      logging: false
    });
    canvas.toBlob(blob => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'sql-diagram.png';
      a.click();
      URL.revokeObjectURL(a.href);
      toast('图片已导出');
    });
  } catch (e) {
    toast('导出失败: ' + e.message);
  }
}

document.addEventListener('DOMContentLoaded', init);
