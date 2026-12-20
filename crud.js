// ===== Modal =====
function openModal(date, id) {
  editingId = id || null;
  if (!editingId && isCreateBlocked()) { alert('После 22:30 создание новых задач недоступно'); return; }
  const modal = document.getElementById('modal');
  const form = document.getElementById('task-form');
  form.reset();
  document.getElementById('files-preview').innerHTML = '';
  document.getElementById('modal-title').textContent = editingId ? 'Редактировать' : 'Новая задача';
  document.getElementById('btn-delete').style.display = editingId ? 'block' : 'none';
  if (editingId) {
    const t = tasks.find(x => x.id === editingId);
    document.getElementById('f-title').value = t.title;
    document.getElementById('f-desc').value = t.description || '';
    document.getElementById('f-date').value = t.date;
    document.getElementById('f-type').value = t.type;
    document.getElementById('f-duration').value = t.duration || '';
    toggleDuration();
    document.getElementById('files-preview').innerHTML = (t.files || []).map(f => `<div class="file-preview">${escapeHtml(f.name)}</div>`).join('');
  } else {
    document.getElementById('f-date').value = date || todayStr();
  }
  modal.classList.remove('hidden');
}
function closeModal() { document.getElementById('modal').classList.add('hidden'); editingId = null; }
function toggleDuration() {
  const isStudy = document.getElementById('f-type').value === 'study';
  document.getElementById('duration-wrap').classList.toggle('hidden', !isStudy);
  document.getElementById('f-duration').required = isStudy;
}

document.getElementById('f-type').addEventListener('change', toggleDuration);
document.getElementById('btn-cancel').onclick = closeModal;
document.getElementById('btn-delete').onclick = async () => {
  if (!editingId) return;
  const t = tasks.find(x => x.id === editingId);
  if (t) {
    t.deleted = true; t.updatedAt = now();
    await dbPut('tasks', t);
    await syncAfterChange();
  }
  closeModal(); renderAll();
};

document.getElementById('task-form').onsubmit = async e => {
  e.preventDefault();
  const title = document.getElementById('f-title').value.trim();
  const desc = document.getElementById('f-desc').value.trim();
  const date = document.getElementById('f-date').value;
  const type = document.getElementById('f-type').value;
  const duration = type === 'study' ? parseFloat(document.getElementById('f-duration').value || '0') : 0;

  if (!title || !date) return;
  if (type === 'study') {
    if (!duration || duration < 0.5) { alert('Укажите часы учёбы (минимум 0.5)'); return; }
    const existing = studyHoursOn(date, editingId);
    if (existing + duration > 7) { alert(`Превышен лимит: ${existing} ч уже запланировано. Максимум 7 ч в день.`); return; }
  }

  const fileInput = document.getElementById('f-files');
  const newFiles = [];
  for (const f of fileInput.files) {
    const fid = uid();
    await dbPut('files', {id: fid, name: f.name, type: f.type, blob: f});
    newFiles.push({id: fid, name: f.name, type: f.type});
  }

  let task;
  if (editingId) {
    task = tasks.find(x => x.id === editingId);
    task.title = title; task.description = desc; task.date = date; task.type = type;
    task.duration = duration; task.updatedAt = now();
    task.files = [...(task.files || []), ...newFiles];
  } else {
    task = { id: uid(), title, description: desc, date, type, duration,
             files: newFiles, createdAt: now(), updatedAt: now(), deleted: false };
    tasks.push(task);
  }
  await dbPut('tasks', task);
  await syncAfterChange();
  closeModal(); renderAll();
};
