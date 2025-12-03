const path = require('path');
const { copyWithCategory, walkFiles } = require('../classify');

class ManualSource {
  async run(config) {
    const destRoot = config.destPath;
    const results = [];
    if (!destRoot) return { ok: false, message: '未设置存储位置' };
    const folders = config.manualPaths || [];
    for (const folder of folders) {
      const files = walkFiles(folder);
      for (const f of files) {
        results.push(copyWithCategory(f, destRoot));
      }
    }
    return { ok: true, count: results.filter(r => r.ok).length };
  }
}

module.exports = ManualSource;

