// ===== Sync =====
let syncing = false;
function getSyncCfg() {
  return {
    url: localStorage.getItem('sync-url') || '',
    key: localStorage.getItem('sync-key') || '',
    bucket: localStorage.getItem('sync-bucket') || ''
  };
}
async function syncPull() {
  const c = getSyncCfg(); if (!c.url || !c.bucket) return null;
  try {
    const r = await fetch(`${c.url}?key=${encodeURIComponent(c.bucket)}`, { headers: { Authorization: 'Bearer ' + c.key } });
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}
async function syncPush(data) {
  const c = getSyncCfg(); if (!c.url || !c.bucket) return false;
  try {
    const r = await fetch(`${c.url}?key=${encodeURIComponent(c.bucket)}`, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + c.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return r.ok;
  } catch { return false; }
}
function mergeTasks(local, remote) {
  const map = new Map();
  [...local, ...(remote || [])].forEach(t => {
    const ex = map.get(t.id);
    if (!ex || (t.updatedAt || 0) > (ex.updatedAt || 0)) map.set(t.id, t);
  });
  return [...map.values()];
}
async function fullSync() {
  if (syncing) return;
  const c = getSyncCfg(); if (!c.url || !c.bucket) { setSyncStatus('локально'); return; }
  syncing = true; setSyncStatus('…');
  try {
    const remote = await syncPull();
    const merged = mergeTasks(tasks, remote || []);
    tasks = merged;
    for (const t of tasks) await dbPut('tasks', t);
    await syncPush(tasks.map(t => ({...t, files: t.files || []})));
    setSyncStatus('✓ синхр.');
  } catch { setSyncStatus('ошибка'); }
  syncing = false;
  renderAll();
}
async function syncAfterChange() {
  const c = getSyncCfg(); if (!c.url || !c.bucket) { setSyncStatus('локально'); return; }
  setSyncStatus('…');
  await syncPush(tasks);
  setSyncStatus('✓ синхр.');
}
function setSyncStatus(s) { document.getElementById('sync-status').textContent = s; }

// ===== Settings =====
document.getElementById('btn-save-sync').onclick = () => {
  localStorage.setItem('sync-url', document.getElementById('sync-url').value.trim());
  localStorage.setItem('sync-key', document.getElementById('sync-key').value.trim());
  localStorage.setItem('sync-bucket', document.getElementById('sync-bucket').value.trim());
  document.getElementById('sync-info').textContent = 'Сохранено';
  fullSync();
};
document.getElementById('btn-force-sync').onclick = () => fullSync();

let installPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });
document.getElementById('btn-install').onclick = async () => {
  if (!installPrompt) { alert('Установка недоступна: откройте сайт в Chrome на Android (или подождите, пока браузер предложит установку)'); return; }
  installPrompt.prompt();
};

// ===== Tabs =====
document.querySelectorAll('nav button').forEach(b => {
  b.onclick = () => {
    document.querySelectorAll('nav button').forEach(x => x.classList.remove('active'));
    document.querySelectorAll('section').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    document.getElementById('tab-' + b.dataset.tab).classList.add('active');
    if (b.dataset.tab === 'settings') loadSettingsIntoForm();
  };
});
function loadSettingsIntoForm() {
  document.getElementById('sync-url').value = localStorage.getItem('sync-url') || '';
  document.getElementById('sync-key').value = localStorage.getItem('sync-key') || '';
  document.getElementById('sync-bucket').value = localStorage.getItem('sync-bucket') || '';
}

// ===== Init =====
async function init() {
  await openDB();
  tasks = await dbGetAll('tasks');
  renderAll();
  loadSettingsIntoForm();
  setSyncStatus(navigator.onLine ? '…' : 'офлайн');
  await fullSync();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
}
init();

document.addEventListener('visibilitychange', () => { if (!document.hidden) fullSync(); });
