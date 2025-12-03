const path = require('path');
const fs = require('fs');

function extCategory(ext) {
  const e = ext.toLowerCase();
  const doc = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.md'];
  const img = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg'];
  const audio = ['.mp3', '.wav', '.aac', '.flac', '.m4a', '.ogg'];
  const video = ['.mp4', '.mov', '.avi', '.mkv', '.wmv', '.flv'];
  const arch = ['.zip', '.rar', '.7z', '.tar', '.gz'];
  if (doc.includes(e)) return 'documents';
  if (img.includes(e)) return 'images';
  if (audio.includes(e)) return 'audio';
  if (video.includes(e)) return 'video';
  if (arch.includes(e)) return 'archives';
  return 'others';
}

function ensureDir(p) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

function copyWithCategory(srcFile, destRoot) {
  const ext = path.extname(srcFile);
  const cat = extCategory(ext);
  const dateStr = new Date().toISOString().slice(0, 10);
  const destDir = path.join(destRoot, cat, dateStr);
  ensureDir(destDir);
  const base = path.basename(srcFile);
  const destFile = path.join(destDir, base);
  try {
    fs.copyFileSync(srcFile, destFile);
    return { ok: true, dest: destFile };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function walkFiles(dir) {
  const list = [];
  if (!fs.existsSync(dir)) return list;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      list.push(...walkFiles(p));
    } else {
      list.push(p);
    }
  }
  return list;
}

module.exports = { copyWithCategory, walkFiles };

