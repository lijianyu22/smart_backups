const cron = require('node-cron');

class Scheduler {
  constructor(config) {
    this.config = config;
    this.sources = new Map();
    this.task = null;
    this.onLog = null;
    this.enabled = true;
  }

  registerSource(id, sourceImpl) {
    this.sources.set(id, sourceImpl);
  }

  cronExpr() {
    const sch = this.config.schedule || 'monthly';
    if (sch === 'daily') return '0 2 * * *';
    if (sch === 'weekly') return '0 3 * * 1';
    return '0 4 1 * *';
  }

  start() {
    if (!this.enabled) return;
    if (this.task) this.task.stop();
    this.task = cron.schedule(this.cronExpr(), () => {
      this.runAllSourcesNow();
    });
    this.task.start();
    if (this.onLog) this.onLog({ type: 'schedule', message: 'started' });
  }

  updateConfig(cfg) {
    this.config = cfg;
    this.start();
  }

  async runAllSourcesNow() {
    const results = [];
    for (const [id, src] of this.sources.entries()) {
      const enabled = this.config.sources?.[id]?.enabled;
      if (enabled) {
        try {
          const r = await src.run(this.config);
          results.push({ id, ...r });
        } catch (e) {
          results.push({ id, ok: false, error: e.message });
        }
      }
    }
    if (this.onLog) this.onLog({ type: 'run', results });
    return results;
  }

  stop() {
    if (this.task) {
      this.task.stop();
      this.task = null;
      if (this.onLog) this.onLog({ type: 'schedule', message: 'stopped' });
    }
  }

  enable() {
    this.enabled = true;
    this.start();
  }

  disable() {
    this.enabled = false;
    this.stop();
  }

  isEnabled() {
    return this.enabled;
  }
}

module.exports = Scheduler;
