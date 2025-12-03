const { app } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const cron = require('node-cron');

class TaskManager {
  constructor() {
    this.tasks = [];
    this.running = new Map(); // id -> {proc, startTime}
    this.schedules = new Map(); // id -> cronTask
    this.logs = new Map(); // id -> string[]
    this.onLog = null;
    this.watchEnabled = true;
    this._watching = false;
    this.load();
    this.startAllSchedules();
    this.enableIdeWatch(true);
  }

  configPath() {
    const dir = app.getPath('userData');
    return path.join(dir, 'smart_backups.tasks.json');
  }

  load() {
    const p = this.configPath();
    if (fs.existsSync(p)) {
      try { this.tasks = JSON.parse(fs.readFileSync(p, 'utf-8')) || []; } catch { this.tasks = []; }
    } else {
      this.tasks = [];
    }
  }

  save() {
    const p = this.configPath();
    fs.writeFileSync(p, JSON.stringify(this.tasks, null, 2), 'utf-8');
  }

  list() { return this.tasks; }

  add(task) {
    const id = 't_' + Date.now();
    const t = {
      id,
      name: task.name || id,
      cwd: task.cwd || process.cwd(),
      cmd: task.cmd || '',
      args: Array.isArray(task.args) ? task.args : [],
      env: task.env || {},
      schedule: task.schedule || '', // 'daily'|'weekly'|'monthly'|'' or explicit cron
      autoRestart: !!task.autoRestart,
      tags: task.tags || []
    };
    this.tasks.push(t);
    this.save();
    this.scheduleTask(t);
    return t;
  }

  update(task) {
    const idx = this.tasks.findIndex(x => x.id === task.id);
    if (idx < 0) return null;
    const merged = { ...this.tasks[idx], ...task };
    this.tasks[idx] = merged;
    this.save();
    this.unscheduleTask(merged.id);
    this.scheduleTask(merged);
    return merged;
  }

  remove(id) {
    this.stop(id);
    this.unscheduleTask(id);
    this.tasks = this.tasks.filter(t => t.id !== id);
    this.save();
  }

  cronExpr(schedule) {
    if (!schedule) return null;
    if (schedule === 'daily') return '0 1 * * *';
    if (schedule === 'weekly') return '0 2 * * 1';
    if (schedule === 'monthly') return '0 3 1 * *';
    return schedule; // assume explicit cron
  }

  scheduleTask(t) {
    const expr = this.cronExpr(t.schedule);
    if (!expr) return;
    const task = cron.schedule(expr, () => this.start(t.id), { scheduled: true });
    this.schedules.set(t.id, task);
  }

  unscheduleTask(id) {
    const task = this.schedules.get(id);
    if (task) { task.stop(); this.schedules.delete(id); }
  }

  unscheduleAll() {
    for (const id of Array.from(this.schedules.keys())) this.unscheduleTask(id);
  }

  appendLog(id, line) {
    const buf = this.logs.get(id) || [];
    buf.push(line);
    if (buf.length > 500) buf.splice(0, buf.length - 500);
    this.logs.set(id, buf);
    if (this.onLog) this.onLog({ id, line });
  }

  getLogs(id) { return this.logs.get(id) || []; }

  start(id) {
    const t = this.tasks.find(x => x.id === id);
    if (!t) throw new Error('task not found');
    if (this.running.has(id)) return { running: true };

    const proc = spawn(t.cmd, t.args, {
      cwd: t.cwd,
      env: { ...process.env, ...t.env },
      shell: true
    });

    this.running.set(id, { proc, startTime: Date.now() });

    proc.stdout.on('data', d => this.appendLog(id, d.toString()));
    proc.stderr.on('data', d => this.appendLog(id, d.toString()));
    proc.on('exit', (code, signal) => {
      this.appendLog(id, `EXIT code=${code} signal=${signal}`);
      this.running.delete(id);
      if (t.autoRestart) {
        setTimeout(() => this.start(id), 2000);
      }
    });

    return { started: true, pid: proc.pid };
  }

  stop(id) {
    const r = this.running.get(id);
    if (!r) return { running: false };
    try {
      r.proc.kill('SIGTERM');
      setTimeout(() => {
        if (!r.proc.killed) r.proc.kill('SIGKILL');
      }, 2000);
    } catch {}
    this.running.delete(id);
    return { stopped: true };
  }

  status(id) {
    const t = this.tasks.find(x => x.id === id);
    const r = this.running.get(id);
    return {
      id,
      name: t?.name || id,
      running: !!r,
      pid: r?.proc?.pid || null,
      startTime: r?.startTime || null,
      scheduled: !!this.schedules.get(id)
    };
  }

  startAllSchedules() {
    this.tasks.forEach(t => this.scheduleTask(t));
  }

  reloadFromDisk() {
    this.load();
    this.unscheduleAll();
    this.startAllSchedules();
    return { count: this.tasks.length };
  }

  enableIdeWatch(flag) {
    this.watchEnabled = !!flag;
    const p = this.configPath();
    if (!this.watchEnabled) {
      if (this._watching) {
        fs.unwatchFile(p);
        this._watching = false;
      }
      return;
    }
    if (!this._watching) {
      fs.watchFile(p, { interval: 1000 }, () => {
        const res = this.reloadFromDisk();
        if (this.onLog) this.onLog({ id: 'taskmanager', line: `reloaded ${res.count} tasks\n` });
      });
      this._watching = true;
    }
  }
}

module.exports = TaskManager;
