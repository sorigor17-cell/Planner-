// ===== Персональные советы =====
function generatePersonalTips() {
  const tips = [];
  const today = todayStr();
  const all = tasks.filter(t => !t.deleted);

  const weekDays = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(); d.setDate(d.getDate() + i);
    weekDays.push(d.toISOString().slice(0, 10));
  }
  const dayStats = weekDays.map(d => {
    const dayTasks = all.filter(t => t.date === d);
    const study = dayTasks.filter(t => t.type === 'study').reduce((s, t) => s + (t.duration || 0), 0);
    return { date: d, count: dayTasks.length, study, tasks: dayTasks };
  });

  dayStats.forEach(s => {
    if (s.study >= 6) tips.push({ icon: '⚠️', title: `${fmtDate(s.date)}: ${s.study.toFixed(1)} ч учёбы`, text: 'Близко к лимиту 7 ч. Перенесите часть на менее загруженный день или запланируйте больше перерывов.' });
  });

  const totalStudy = dayStats.reduce((s, d) => s + d.study, 0);
  if (totalStudy === 0) tips.push({ icon: '📚', title: 'На этой неделе нет учебных задач', text: 'Даже 1–2 часа в день дают заметный прогресс. Добавьте первый учебный блок.' });

  const studyDays = dayStats.filter(d => d.study > 0);
  if (studyDays.length >= 2) {
    const max = Math.max(...studyDays.map(d => d.study));
    const min = Math.min(...studyDays.map(d => d.study));
    if (max - min >= 3) tips.push({ icon: '⚖️', title: 'Неравномерная нагрузка по учёбе', text: `Максимум ${max.toFixed(1)} ч, минимум ${min.toFixed(1)} ч. Ровное распределение снижает риск переутомления.` });
  }

  dayStats.forEach(s => {
    if (s.count > 7) tips.push({ icon: '🎯', title: `${fmtDate(s.date)}: ${s.count} задач`, text: 'Слишком много. Выберите 3 главные, остальные перенесите или удалите.' });
  });

  dayStats.forEach(s => {
    const studyCount = s.tasks.filter(t => t.type === 'study').length;
    if (studyCount > 4) tips.push({ icon: '🧠', title: `${fmtDate(s.date)}: ${studyCount} учебных предметов`, text: 'Мозгу тяжело переключаться. Объедините или перенесите часть.' });
  });

  const eventsCount = dayStats.reduce((s, d) => s + d.tasks.filter(t => t.type === 'event').length, 0);
  if (eventsCount === 0 && totalStudy > 0) tips.push({ icon: '🌿', title: 'Нет мероприятий и отдыха', text: 'Запланируйте хотя бы одно приятное событие — прогулку, встречу, хобби.' });

  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().slice(0, 10);
  if (all.filter(t => t.date === tomorrowStr).length === 0) tips.push({ icon: '📝', title: 'На завтра ничего не запланировано', text: 'Планируйте с вечера — определите 3 главные задачи на завтра.' });

  const studyNoFiles = all.filter(t => t.type === 'study' && (!t.files || t.files.length === 0)).length;
  if (studyNoFiles >= 3) tips.push({ icon: '📎', title: `${studyNoFiles} учебных задач без материалов`, text: 'Прикрепите конспекты, ссылки или фото — потом проще вспомнить, что делать.' });

  const noDesc = all.filter(t => t.date >= today && !t.description).length;
  if (noDesc >= 3) tips.push({ icon: '✍️', title: `${noDesc} задач без описания`, text: 'Краткое описание помогает быстрее включиться в работу.' });

  if (all.length > 0) {
    const studyPct = all.filter(t => t.type === 'study').length / all.length;
    const taskCount = all.filter(t => t.type === 'task').length;
    if (studyPct > 0.8) tips.push({ icon: '🔥', title: 'Почти все задачи — учёба', text: 'Добавьте бытовые дела и отдых, иначе быстро выгорите.' });
    if (taskCount === 0) tips.push({ icon: '✅', title: 'Нет обычных задач', text: 'Бытовые дела (уборка, оплата, звонки) тоже стоит планировать.' });
  }

  const next3 = [];
  for (let i = 0; i < 3; i++) {
    const d = new Date(); d.setDate(d.getDate() + i);
    next3.push(d.toISOString().slice(0, 10));
  }
  const next3Study = next3.reduce((s, d) => s + all.filter(t => t.date === d && t.type === 'study').reduce((a, t) => a + (t.duration || 0), 0), 0);
  if (next3Study >= 15) tips.push({ icon: '🚨', title: `За 3 дня: ${next3Study.toFixed(1)} ч учёбы`, text: 'Высокая нагрузка. Убедитесь, что хватает времени на сон и отдых.' });

  dayStats.forEach(s => {
    const evCount = s.tasks.filter(t => t.type === 'event').length;
    if (evCount >= 3) tips.push({ icon: '📅', title: `${fmtDate(s.date)}: ${evCount} мероприятий`, text: 'Проверьте, хватит ли времени на переезды и отдых между ними.' });
  });

  if (tips.length === 0) tips.push({ icon: '👍', title: 'План выглядит сбалансированным', text: 'Продолжайте в том же духе — и периодически возвращайтесь сюда за новыми советами.' });

  return tips.slice(0, 6);
}

function renderPersonalTips() {
  const box = document.getElementById('personal-tips');
  if (!box) return;
  const tips = generatePersonalTips();
  box.innerHTML = `
    <h3 style="color:#b9770e;font-size:15px;margin:14px 0 8px;">💡 Советы для тебя</h3>
    ${tips.map(t => `
      <div style="background:#fff8e6;border-left:4px solid #f39c12;padding:10px 12px;border-radius:8px;margin-bottom:8px;box-shadow:0 1px 2px rgba(0,0,0,.05);">
        <div style="font-size:14px;font-weight:600;color:#b9770e;margin-bottom:4px;">${t.icon} ${escapeHtml(t.title)}</div>
        <div style="font-size:13px;color:#555;line-height:1.45;">${escapeHtml(t.text)}</div>
      </div>
    `).join('')}
  `;
}
