// ===== IndexedDB =====
let db;
function openDB() {
  return new Promise((res, rej) => {
    const req = indexedDB.open('planner', 1);
    req.onupgradeneeded = e => {
      const d = e.target.result;
      if (!d.objectStoreNames.contains('tasks')) d.createObjectStore('tasks', {keyPath: 'id'});
      if (!d.objectStoreNames.contains('files')) d.createObjectStore('files', {keyPath: 'id'});
    };
    req.onsuccess = e => { db = e.target.result; res(db); };
    req.onerror = e => rej(e.error);
  });
}
function tx(store, mode) { return db.transaction(store, mode).objectStore(store); }
function dbGetAll(store) { return new Promise((res, rej) => { const r = tx(store, 'readonly').getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
function dbGet(store, id) { return new Promise((res, rej) => { const r = tx(store, 'readonly').get(id); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
function dbPut(store, v) { return new Promise((res, rej) => { const r = tx(store, 'readwrite').put(v); r.onsuccess = () => res(); r.onerror = () => rej(r.error); }); }
function dbDel(store, id) { return new Promise((res, rej) => { const r = tx(store, 'readwrite').delete(id); r.onsuccess = () => res(); r.onerror = () => rej(r.error); }); }

// ===== State =====
let tasks = [];
let editingId = null;

// ===== Helpers =====
const todayStr = () => new Date().toISOString().slice(0, 10);
const fmtDate = s => { const d = new Date(s + 'T00:00:00'); return d.toLocaleDateString('ru-RU', {weekday: 'short', day: 'numeric', month: 'short'}); };
const now = () => Date.now();
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + now());

function isCreateBlocked() {
  const d = new Date();
  return d.getHours() > 22 || (d.getHours() === 22 && d.getMinutes() >= 30);
}

function studyHoursOn(date, excludeId) {
  return tasks
    .filter(t => t.date === date && t.type === 'study' && !t.deleted && t.id !== excludeId)
    .reduce((s, t) => s + (t.duration || 0), 0);
}

// ===== Render =====
function renderAll() { renderToday(); renderWeek(); renderYear(); renderPersonalTips(); }

function renderToday() {
  const d = todayStr();
  const list = tasks.filter(t => t.date === d && !t.deleted).sort((a, b) => a.createdAt - b.createdAt);
  const hours = studyHoursOn(d);
  const blocked = isCreateBlocked();
  document.getElementById('tab-today').innerHTML = `
    <h2>Сегодня — ${fmtDate(d)}</h2>
    <p style="font-size:12px;color:#666;margin-bottom:8px;">Учёба: ${hours.toFixed(1)} / 7 ч</p>
    <div class="day-card">${list.length ? list.map(renderTask).join('') : '<p style="color:#888;font-size:13px;">Пока нет задач</p>'}</div>
    <button class="add-btn" ${blocked ? 'disabled' : ''} onclick="openModal('${d}')">${blocked ? 'Создание недоступно после 22:30' : '+ Добавить задачу'}</button>
  `;
  bindTaskClicks();
}

function renderWeek() {
  const start = new Date(); start.setHours(0,0,0,0);
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    days.push(d.toISOString().slice(0, 10));
  }
  const blocked = isCreateBlocked();
  document.getElementById('tab-week').innerHTML = `
    <h2>Ближайшая неделя</h2>
    <div class="week-grid">
      ${days.map(d => {
        const list = tasks.filter(t => t.date === d && !t.deleted).sort((a, b) => a.createdAt - b.createdAt);
        const hours = studyHoursOn(d);
        return `<div class="day-card">
          <h3>${fmtDate(d)} ${d === todayStr() ? '· сегодня' : ''}</h3>
          <p style="font-size:11px;color:#666;margin-bottom:6px;">Учёба: ${hours.toFixed(1)}/7 ч</p>
          ${list.length ? list.map(renderTask).join('') : '<p style="color:#888;font-size:12px;">—</p>'}
          <button class="add-btn" style="margin-top:6px;padding:6px;font-size:12px;" ${blocked ? 'disabled' : ''} onclick="openModal('${d}')">+ Добавить</button>
        </div>`;
      }).join('')}
    </div>
  `;
  bindTaskClicks();
}

function renderYear() {
  const months = {};
  const all = tasks.filter(t => !t.deleted).sort((a, b) => a.date.localeCompare(b.date));
  all.forEach(t => {
    const m = t.date.slice(0, 7);
    (months[m] = months[m] || []).push(t);
  });
  const keys = Object.keys(months).sort();
  const monthNames = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  document.getElementById('tab-year').innerHTML = `
    <h2>Календарь на год</h2>
    ${keys.length ? keys.map(k => {
      const [y, m] = k.split('-');
      const name = monthNames[parseInt(m)-1] + ' ' + y;
      const byDate = {};
      months[k].forEach(t => (byDate[t.date] = byDate[t.date] || []).push(t));
      return `<div class="month-block"><h3>${name}</h3>
        ${Object.keys(byDate).sort().map(d => `<div style="margin-bottom:8px;"><div style="font-size:12px;color:#666;margin-bottom:3px;">${fmtDate(d)}</div>${byDate[d].map(renderTask).join('')}</div>`).join('')}
      </div>`;
    }).join('') : '<p style="color:#888;">Пока нет задач. Добавьте на вкладке «Сегодня» или «Неделя».</p>'}
  `;
  bindTaskClicks();
}

function renderTask(t) {
  const cls = t.type === 'study' ? 'study' : t.type === 'event' ? 'event' : '';
  const meta = [];
  if (t.type === 'study' && t.duration) meta.push(t.duration + ' ч учёбы');
  if (t.type === 'event') meta.push('мероприятие');
  if (t.files && t.files.length) meta.push(t.files.length + ' файл(ов)');
  return `<div class="task ${cls}" data-id="${t.id}">
    <div class="title">${escapeHtml(t.title)}</div>
    ${meta.length ? `<div class="meta">${meta.join(' · ')}</div>` : ''}
    ${t.description ? `<div class="desc">${escapeHtml(t.description)}</div>` : ''}
    <div class="files" data-files="${(t.files || []).map(f => f.id).join(',')}"></div>
  </div>`;
}

function escapeHtml(s) { return (s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

async function hydrateFiles() {
  const els = document.querySelectorAll('.files[data-files]');
  for (const el of els) {
    const ids = el.dataset.files.split(',').filter(Boolean);
    if (!ids.length) continue;
    const task = tasks.find(t => t.id === el.closest('.task').dataset.id);
    if (!task) continue;
    const html = [];
    for (const f of task.files) {
      const rec = await dbGet('files', f.id);
      if (rec) {
        const url = URL.createObjectURL(rec.blob);
        if (f.type.startsWith('image/')) html.push(`<a href="${url}" target="_blank"><img src="${url}"></a>`);
        else html.push(`<a href="${url}" target="_blank">${escapeHtml(f.name)}</a>`);
      } else {
        html.push(`<span style="font-size:11px;color:#999;">${escapeHtml(f.name)} (недоступен на этом устройстве)</span>`);
      }
    }
    el.innerHTML = html.join('');
  }
}

function bindTaskClicks() {
  document.querySelectorAll('.task').forEach(el => {
    el.onclick = async e => {
      if (e.target.closest('a')) return;
      const t = tasks.find(x => x.id === el.dataset.id);
      if (t) openModal(t.date, t.id);
    };
  });
  hydrateFiles();
}
