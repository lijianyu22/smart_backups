const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const defaultConfig = {
  destPath: '',
  schedule: 'monthly',
  sources: {
    manual: { enabled: true },
    yuque: { enabled: false },
    ticktick: { enabled: false }
  },
  manualPaths: []
};

function getConfigPath() {
  const dir = app.getPath('userData');
  return path.join(dir, 'smart_backups.config.json');
}

function load() {
  try {
    const p = getConfigPath();
    if (!fs.existsSync(p)) return { ...defaultConfig };
    const data = JSON.parse(fs.readFileSync(p, 'utf-8'));
    return { ...defaultConfig, ...data };
  } catch (e) {
    return { ...defaultConfig };
  }
}

function save(cfg) {
  const merged = { ...defaultConfig, ...cfg };
  const p = getConfigPath();
  try {
    fs.writeFileSync(p, JSON.stringify(merged, null, 2), 'utf-8');
  } catch (e) {
    // ignore
  }
  return merged;
}

module.exports = { load, save };

