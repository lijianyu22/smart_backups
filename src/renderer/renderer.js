async function load() {
  const cfg = await window.api.getConfig();
  document.getElementById('dest').value = cfg.destPath || '';
  document.getElementById('srcManual').checked = !!cfg.sources?.manual?.enabled;
  document.getElementById('srcYuque').checked = !!cfg.sources?.yuque?.enabled;
  document.getElementById('srcTickTick').checked = !!cfg.sources?.ticktick?.enabled;
  document.getElementById('schedule').value = cfg.schedule || 'monthly';
  renderManualList(cfg.manualPaths || []);
  await refreshTasks();
  const st = await window.api.backup.status();
  document.getElementById('backupStatus').textContent = st.enabled ? '已启用' : '已停止';
}

function renderManualList(list) {
  const root = document.getElementById('manualList');
  root.innerHTML = '<h4>手动来源文件夹</h4>' + (list.length ? '' : '<div>暂无</div>');
  for (const p of list) {
    const div = document.createElement('div');
    div.textContent = p;
    root.appendChild(div);
  }
}

document.getElementById('chooseDest').addEventListener('click', async () => {
  const p = await window.api.pickDest();
  if (p) document.getElementById('dest').value = p;
});

document.getElementById('saveCfg').addEventListener('click', async () => {
  const cfg = await window.api.getConfig();
  cfg.destPath = document.getElementById('dest').value || '';
  cfg.sources.manual.enabled = document.getElementById('srcManual').checked;
  cfg.sources.yuque.enabled = document.getElementById('srcYuque').checked;
  cfg.sources.ticktick.enabled = document.getElementById('srcTickTick').checked;
  cfg.schedule = document.getElementById('schedule').value;
  const updated = await window.api.setConfig(cfg);
  document.getElementById('status').textContent = '已保存配置';
  renderManualList(updated.manualPaths || []);
});

document.getElementById('runNow').addEventListener('click', async () => {
  const res = await window.api.runBackupNow();
  document.getElementById('status').textContent = JSON.stringify(res, null, 2);
});

document.getElementById('addManual').addEventListener('click', async () => {
  const p = await window.api.pickDest();
  if (p) {
    const updated = await window.api.addManualPath(p);
    renderManualList(updated.manualPaths || []);
  }
});

async function refreshTasks() {
  const tasks = await window.api.tasks.list();
  const root = document.getElementById('tasksList');
  root.innerHTML = '';
  tasks.forEach(t => {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = `${t.name} | cwd=${t.cwd} | cmd=${t.cmd} ${t.args.join(' ')} | schedule=${t.schedule || '无'} `;
    const btnStart = document.createElement('button'); btnStart.textContent = '启动'; btnStart.onclick = async () => { await window.api.tasks.start(t.id); await refreshTasks(); };
    const btnStop = document.createElement('button'); btnStop.textContent = '停止'; btnStop.onclick = async () => { await window.api.tasks.stop(t.id); await refreshTasks(); };
    const btnStatus = document.createElement('button'); btnStatus.textContent = '状态'; btnStatus.onclick = async () => { const s = await window.api.tasks.status(t.id); document.getElementById('taskLogs').textContent = JSON.stringify(s, null, 2); };
    const btnLogs = document.createElement('button'); btnLogs.textContent = '查看日志'; btnLogs.onclick = async () => { const logs = await window.api.tasks.logs(t.id); document.getElementById('taskLogs').textContent = logs.join(''); };
    const btnEdit = document.createElement('button'); btnEdit.textContent = '编辑'; btnEdit.onclick = () => {
      editingTaskId = t.id;
      document.getElementById('taskName').value = t.name;
      document.getElementById('taskCwd').value = t.cwd;
      document.getElementById('taskCmd').value = t.cmd;
      document.getElementById('taskArgs').value = t.args.join(',');
      document.getElementById('taskSchedule').value = t.schedule || '';
      document.getElementById('taskAutoRestart').checked = !!t.autoRestart;
    };
    const btnRemove = document.createElement('button'); btnRemove.textContent = '删除'; btnRemove.onclick = async () => { await window.api.tasks.remove(t.id); await refreshTasks(); };
    row.appendChild(btnStart); row.appendChild(btnStop); row.appendChild(btnStatus); row.appendChild(btnLogs); row.appendChild(btnEdit); row.appendChild(btnRemove);
    root.appendChild(row);
  });
}

document.getElementById('taskAdd').addEventListener('click', async () => {
  const name = document.getElementById('taskName').value.trim();
  const cwd = document.getElementById('taskCwd').value.trim();
  const cmd = document.getElementById('taskCmd').value.trim();
  const args = document.getElementById('taskArgs').value.split(',').map(s => s.trim()).filter(Boolean);
  const schedule = document.getElementById('taskSchedule').value;
  const autoRestart = document.getElementById('taskAutoRestart').checked;
  if (!cmd) return;
  await window.api.tasks.add({ name, cwd, cmd, args, schedule, autoRestart });
  await refreshTasks();
});

document.getElementById('taskRefresh').addEventListener('click', refreshTasks);

window.api.tasks.onLog(({ id, line }) => {
  const pre = document.getElementById('taskLogs');
  pre.textContent += line;
});

document.getElementById('taskUpdate').addEventListener('click', async () => {
  if (!editingTaskId) return;
  const name = document.getElementById('taskName').value.trim();
  const cwd = document.getElementById('taskCwd').value.trim();
  const cmd = document.getElementById('taskCmd').value.trim();
  const args = document.getElementById('taskArgs').value.split(',').map(s => s.trim()).filter(Boolean);
  const schedule = document.getElementById('taskSchedule').value;
  const autoRestart = document.getElementById('taskAutoRestart').checked;
  await window.api.tasks.update({ id: editingTaskId, name, cwd, cmd, args, schedule, autoRestart });
  editingTaskId = null;
  await refreshTasks();
});

document.getElementById('backupEnable').addEventListener('click', async () => {
  const res = await window.api.backup.enable();
  document.getElementById('backupStatus').textContent = res.enabled ? '已启用' : '已停止';
});

document.getElementById('backupDisable').addEventListener('click', async () => {
  const res = await window.api.backup.disable();
  document.getElementById('backupStatus').textContent = res.enabled ? '已启用' : '已停止';
});

window.api.backup.onLog((payload) => {
  const pre = document.getElementById('backupLogs');
  pre.textContent += JSON.stringify(payload) + '\n';
});

document.getElementById('ideWatch').addEventListener('change', async (e) => {
  await window.api.tasks.setIdeWatch(!!e.target.checked);
});

let editingTaskId = null;

load();
