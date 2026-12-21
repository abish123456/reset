/* RE:SET prototype · Work module: tasks with status and clock, projects, time reports, attendance */

Object.assign(I, {
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  umbrella: '<path d="M22 12a10.06 10.06 1 0 0-20 0Z"/><path d="M12 12v8a2 2 0 0 0 4 0"/><path d="M12 2v1"/>',
  coffee: '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/>',
});
I.work = I.folder; I.projects = I.folder; I.time = I.insights; I.attendance = I.calendar;

/* ---------- helpers ---------- */
const stOf = t => t.done ? 'done' : t.st === 'progress' ? 'progress' : t.st === 'paused' ? 'paused' : 'pending';
const ST = { pending: ['', 'Pending'], progress: ['dark', 'In progress'], paused: ['warn', 'Paused'], done: ['ok', 'Completed'] };
const projName = id => { const p = S.projects.find(x => x.id == id); return p ? p.name : 'Inbox'; };
const hmsShort = s => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return s <= 0 ? '0m' : h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(s % 60).padStart(2, '0')}s`; };
const mins = m => `${Math.floor(m / 60)}h ${String(Math.round(m % 60)).padStart(2, '0')}m`;
function stopActive(toPaused = true) {
  if (!S.active) return;
  const t = byId(S.active.id), m = Math.floor(S.active.secs / 60);
  if (t && !t.done && toPaused) t.st = 'paused';
  if (m >= 1) { S.focusMin += m; S.sessions.unshift({ title: t ? t.title : 'Task', when: 'Just now', min: m }); }
  S.active = null;
}
const projStats = id => { const ts = S.tasks.filter(t => t.project == id); const done = ts.filter(t => t.done).length; return { total: ts.length, done, pct: ts.length ? Math.round(done / ts.length * 100) : 0, open: ts.length - done }; };
const projMinutes = id => (S.projBase[id] || 0) + Math.round((S.projExtra[id] || 0) / 60);

const WORK_TABS = ['worktasks', 'projects', 'time', 'attendance'];
const workNav = a => `<div class="segc" role="tablist" aria-label="Work module">${[['worktasks', 'Tasks'], ['projects', 'Projects'], ['time', 'Time'], ['attendance', 'Attendance']].map(([k, l]) => `<button role="tab" aria-selected="${a === k}" class="${a === k ? 'on' : ''}" data-act="go" data-arg="${k}">${l}</button>`).join('')}</div>`;
const workBack = (title, d) => d ? '' : `<div class="topbar" style="margin-bottom:-4px"><button class="icon-btn ghost" data-act="go" data-arg="settings" aria-label="Back to Settings">${ic('back', 24)}</button><span>Work module</span><span style="width:40px"></span></div>`;

/* ---------- tasks ---------- */
function taskActions(t, compact) {
  const s = stOf(t), sm = compact ? 'sm' : 'sm';
  if (s === 'done') return `<button class="btn soft ${sm}" data-act="toggle" data-arg="${t.id}">Reopen</button>`;
  const main = s === 'progress'
    ? `<button class="btn primary ${sm}" data-act="workPause" data-arg="${t.id}">${ic('pause', 16)} Pause</button>`
    : `<button class="btn primary ${sm}" data-act="workStart" data-arg="${t.id}">${ic('play', 16)} ${s === 'paused' ? 'Resume' : 'Start'}</button>`;
  return main + `<button class="btn soft ${sm}" data-act="workDone" data-arg="${t.id}">${ic('check', 16)} Done</button>` + (t.missed ? `<button class="link" data-act="open" data-arg="skip:${t.id}">Why?</button>` : '');
}
function statCards() {
  const ts = S.tasks.filter(t => !t.parked), c = k => ts.filter(t => stOf(t) === k).length;
  const cell = (l, v, sub, cls = '') => `<div class="stat"><span class="l">${l}</span><span class="v ${cls}">${v}</span><span class="l">${sub}</span></div>`;
  return `<div class="grid6">${cell('Projects', S.projects.length, 'Goals in motion')}${cell('Total tasks', ts.length, 'Across all')}${cell('Completed', c('done'), `${ts.length ? Math.round(c('done') / ts.length * 100) : 0}% finished`, 'okc')}${cell('In progress', c('progress'), 'Clock running')}${cell('Paused', c('paused'), 'Clock stopped', 'warnc')}${cell('Pending', c('pending'), 'Waiting to start')}</div>`;
}
function screenTasksW(d) {
  const q = S.tq.trim().toLowerCase();
  const base = S.tasks.filter(t => (S.proj === 'all' || t.project == S.proj) && (!q || t.title.toLowerCase().includes(q)));
  const open = base.filter(t => !t.parked), cnt = k => open.filter(t => stOf(t) === k).length;
  const list = S.tstatus === 'parked' ? base.filter(t => t.parked) : S.tstatus === 'all' ? open : open.filter(t => stOf(t) === S.tstatus);
  list.sort((a, b) => (stOf(a) === 'progress' ? -1 : 0) - (stOf(b) === 'progress' ? -1 : 0));
  const chips = [['all', 'All', open.length], ['pending', 'Pending', cnt('pending')], ['progress', 'In progress', cnt('progress')], ['paused', 'Paused', cnt('paused')], ['done', 'Completed', cnt('done')], ['parked', 'Parked', base.filter(t => t.parked).length]]
    .map(([k, l, n]) => `<button class="pill sm ${S.tstatus === k ? 'on' : ''}" data-act="tstatus" data-arg="${k}">${l} ${n}</button>`).join('');
  const projSel = `<label class="psel">Project <select data-change="projFilter" aria-label="Filter by project"><option value="all" ${S.proj === 'all' ? 'selected' : ''}>All projects</option>${S.projects.map(p => `<option value="${p.id}" ${S.proj == p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}<option value="0" ${S.proj == 0 && S.proj !== 'all' ? 'selected' : ''}>Inbox</option></select></label>`;
  const act = S.active ? `<div class="dark row"><div class="grow"><div class="over">Working on</div><b style="font-weight:600">${esc(byId(S.active.id).title)}</b></div><b data-actime style="font-size:20px;font-variant-numeric:tabular-nums">${mmss(S.active.secs)}</b><button class="btn soft sm" data-act="workPause" data-arg="${S.active.id}">${ic('pause', 16)} Pause</button></div>` : '';
  const trow = t => { const s = stOf(t), [tone, lab] = ST[s];
    return d ? `<div class="tr7 ${s === 'done' ? 'done' : ''}"><div><div class="tt">${esc(t.title)}</div><div class="tm">${t.est ? `Planned ${t.est} min` : ''}${t.tomorrow ? ' · Tomorrow' : ''}${t.missed && !t.done ? ' · Missed today' : ''}</div></div><span class="small">${esc(projName(t.project))}</span><span>${chip(tone, lab)}</span><b class="small" data-wt="${t.id}">${hmsShort(t.worked)}</b><span class="small sub2">${t.created || '—'}</span><span class="small sub2">${t.completedAt || '—'}</span><div class="row g8" style="justify-content:flex-end">${taskActions(t)}</div></div>`
      : `<div class="card col g8 ${s === 'done' ? 'done' : ''}"><div class="row between" style="align-items:flex-start"><div class="grow"><div class="tt" style="font-weight:600">${esc(t.title)}</div><div class="cap">${esc(projName(t.project))}${t.est ? ` · ${t.est} min planned` : ''}${t.tomorrow ? ' · Tomorrow' : ''}</div></div>${chip(tone, lab)}</div><div class="row between"><span class="cap">Active work time</span><b class="small" data-wt="${t.id}">${hmsShort(t.worked)}</b></div><div class="row g8">${taskActions(t)}</div></div>`; };
  const body = list.length ? (d ? `<div class="card flush"><div class="tr7 th"><span>Task</span><span>Project</span><span>Status</span><span>Active work time</span><span>Created</span><span>Completed</span><span style="text-align:right">Action</span></div>${list.map(trow).join('')}</div>` : `<div class="col g12">${list.map(trow).join('')}</div>`)
    : `<div class="card center col g8" style="padding:30px"><b>No tasks here</b><div class="sub2 small">${S.tstatus === 'parked' ? 'Parked tasks wait here. Nothing is ever deleted.' : 'Nothing matches. Try another status, or add a task.'}</div></div>`;
  const recent = S.tasks.filter(t => t.done).slice(0, 4);
  const side = d ? `<div class="card col g8"><div class="row between"><h3>Recently completed</h3></div>${recent.map(t => `<div class="row between small"><span>${esc(t.title)}</span><span class="cap">${hmsShort(t.worked)}</span></div>`).join('') || '<span class="sub2 small">Finish a task to see it here.</span>'}</div>` : '';
  return `<div class="pad">${workBack('',d)}${head('Work tasks', `Work module · ${open.length} tasks`, `<button class="btn primary sm" data-act="open" data-arg="newtask">${ic('plus', 16)} Add task</button>`)}
    ${workNav('worktasks')}${act}${d ? statCards() : ''}
    <div class="row" style="flex-wrap:wrap">${projSel}<div class="search">${ic('search', 16)}<input id="tq" data-input="tq" value="${esc(S.tq)}" placeholder="Search tasks" aria-label="Search tasks"></div></div>
    <div class="pills" style="flex-wrap:${d ? 'wrap' : 'nowrap'};overflow-x:auto">${chips}</div>
    ${body}${d ? `<div class="grid2" style="align-items:start">${side}<div class="card row"><div class="iconbox">${ic('bulb', 18)}</div><div class="small sub2">Starting the clock is the hard part. “Start” runs a Just-start timer, and Pause is not failure. Tasks can be parked without losing them.</div></div></div>` : ''}</div>`;
}
function screenProjects(d) {
  const cards = S.projects.map(p => { const s = projStats(p.id), m = projMinutes(p.id);
    return `<div class="card col g12"><div class="row"><div class="iconbox">${ic('folder', 20)}</div><div class="grow"><b style="font-weight:600">${esc(p.name)}</b><div class="cap">Goal · ${esc(p.goal)}</div></div>${chip(s.pct === 100 ? 'ok' : '', `${s.pct}%`)}</div>
      <div class="bar-t"><i class="ok" style="width:${s.pct}%"></i></div>
      <div class="row between small"><span class="sub2">${s.done} of ${s.total} done · ${s.open} open</span><span class="sub2">${mins(m)} this week</span></div>
      <div class="row g8">${btn('Open tasks', 'projOpen', p.id, 'soft', 'sm')}${btn(`${ic('plus', 16)} Task`, 'newtaskFor', p.id, 'secondary', 'sm')}</div></div>`; }).join('');
  const add = `<button class="card center col g8" style="border:1.5px dashed var(--border);box-shadow:none;background:transparent;padding:26px;width:100%;align-items:center" data-act="open" data-arg="newproject">${ic('plus', 22)}<b>New project</b><span class="cap">A project groups tasks under one goal</span></button>`;
  return `<div class="pad">${workBack('',d)}${head('Projects', 'Work module · goals in motion', `<button class="btn primary sm" data-act="open" data-arg="newproject">${ic('plus', 16)} Add project</button>`)}
    ${workNav('projects')}<div class="${d ? 'grid3' : 'col g12'}">${cards}${add}</div></div>`;
}
function screenTime(d) {
  const day = [['Tue', 150], ['Wed', 105], ['Thu', 130], ['Fri', 90], ['Sat', 175], ['Sun', 35], ['Mon', 15]];
  const total = S.projects.concat([{ id: 0, name: 'Inbox' }]).reduce((a, p) => a + projMinutes(p.id), 0), planned = 14 * 60;
  const mx = Math.max(...day.map(x => x[1]));
  const bars = day.map(([l, m], i) => `<div class="col center g4" style="flex:1"><span class="cap">${mins(m).replace(/^0h /, '')}</span><div class="tbar" style="height:${m / mx * 110 + 6}px;${i === 6 ? '' : 'background:var(--border)'}"></div><span class="cap">${l}</span></div>`).join('');
  const rows = S.projects.map(p => { const m = projMinutes(p.id), open = S.openProj[p.id], ts = S.tasks.filter(t => t.project == p.id && t.worked > 0);
    return `<div class="card flush"><button class="trow" style="width:100%" data-act="projToggle" data-arg="${p.id}"><div class="iconbox">${ic('folder', 18)}</div><div class="grow"><div class="tt">${esc(p.name)}</div><div class="bar-t" style="margin-top:6px"><i style="width:${m / Math.max(1, total) * 100}%"></i></div></div><b>${mins(m)}</b><span style="transform:rotate(${open ? 90 : 0}deg)">${ic('chevron', 16)}</span></button>
      ${open ? ts.map(t => `<div class="trow" style="padding-left:68px"><div class="grow small">${esc(t.title)}</div><span class="small sub2" data-wt="${t.id}">${hmsShort(t.worked)}</span></div>`).join('') || '<div class="trow sub2 small" style="padding-left:68px">No tracked tasks yet.</div>' : ''}</div>`; }).join('');
  return `<div class="pad">${workBack('',d)}${head('Time reports', 'Work module · last 7 days', `<div class="segc" style="width:150px"><button class="on">Week</button><button data-act="toast" data-arg="Month view arrives in the next release">Month</button></div>`)}
    ${workNav('time')}<div class="cols"><div><div class="card col g12"><div class="row between"><div><div class="cap">Tracked</div><div class="big">${mins(total)}</div></div>${chip(total >= planned * .8 ? 'ok' : 'warn', `${Math.round(total / planned * 100)}% of ${mins(planned)} planned`)}</div>
      <div class="row" style="align-items:flex-end;gap:6px;height:150px">${bars}</div></div>
      <div class="card row"><div class="iconbox">${ic('bulb', 18)}</div><div class="small sub2">Plan vs reality for time: on most days you track less than you plan. That is information, not a verdict. Try planning 20% less next week.</div></div></div>
    <div><div class="over">By project · tap to expand</div>${rows}</div></div></div>`;
}
const ATT = { Office: ['', 'Office'], WFH: ['ok', 'WFH'], Leave: ['bad', 'Leave'], 'Half-day': ['warn', 'Half-day'] };
function screenAttendance(d) {
  const first = 1, days = 31, vals = Object.values(S.attend), n = k => vals.filter(v => v === k).length;
  const head7 = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => `<span class="over" style="text-align:center">${x}</span>`).join('');
  let cells = '<span></span>'.repeat(first);
  for (let i = 1; i <= days; i++) {
    const dow = (first + i - 1) % 7, we = dow >= 5, st = S.attend[i], t = i === 21;
    cells += `<button class="cal ${we ? 'we' : ''} ${t ? 'today' : ''} ${st ? 'st-' + st.replace('-', '') : ''}" data-act="logDay" data-arg="${i}" aria-label="December ${i}${st ? ', ' + st : ''}"><span class="dn">${i}</span>${st ? `<span class="cs">${d ? st : ({ Office: 'Off', WFH: 'WFH', Leave: 'Lv', 'Half-day': '½' })[st]}</span>` : ''}</button>`;
  }
  const table = Object.entries(S.attend).sort((a, b) => b[0] - a[0]).map(([k, v]) => `<div class="trow"><div class="grow"><div class="tt">Mon ${k} Dec</div></div>${chip(ATT[v][0], v)}</div>`).join('');
  return `<div class="pad">${workBack('',d)}${head('Attendance and leaves', 'Work module · December 2026', `<button class="btn primary sm" data-act="logDay" data-arg="21">${ic('plus', 16)} Log status</button>`)}
    ${workNav('attendance')}<div class="row" style="flex-wrap:wrap">${chip('', `Office: ${n('Office')} days`)}${chip('ok', `WFH: ${n('WFH')} days`)}${chip('bad', `Leaves: ${n('Leave')} days`)}${chip('warn', `Half-day: ${n('Half-day')} days`)}
      <div class="segc" style="width:170px;margin-left:auto"><button class="${S.attView === 'calendar' ? 'on' : ''}" data-act="attView" data-arg="calendar">Calendar</button><button class="${S.attView === 'table' ? 'on' : ''}" data-act="attView" data-arg="table">Table</button></div></div>
    ${S.vacation ? `<div class="attn ok"><span>${ic('umbrella', 18)}</span><div><div class="title">Leave day: streaks are paused</div><div class="small">Routines and reminders rest today. Nothing counts as missed.</div></div></div>` : `<div class="attn ok"><span>${ic('moon', 18)}</span><div class="small">Leave and half-days protect your streaks. Log them and RE:SET pauses reminders for you.</div></div>`}
    ${S.attView === 'calendar' ? `<div class="card"><div class="calg">${head7}${cells}</div></div>` : `<div class="card flush">${table}</div>`}</div>`;
}

/* ---------- overlays ---------- */
const pillSet = (opts, cur, act) => `<div class="pills">${opts.map(([v, l]) => `<button class="pill sm ${String(cur) === String(v) ? 'on' : ''}" data-act="${act}" data-arg="${v}">${esc(l)}</button>`).join('')}</div>`;
function ovNewTask(d) {
  const n = S.newT;
  return { m: 'sheet', d: 'modal', w: 520, html: `<div class="handle only-m"></div><div class="row between"><h2>New task</h2><button class="icon-btn ghost" data-act="close" aria-label="Close">${ic('x', 22)}</button></div>
    <input class="field" id="ntTitle" data-input="ntTitle" data-enter="saveTask" value="${esc(n.title)}" placeholder="What needs doing?" aria-label="Task title" autocomplete="off">
    <div class="col g8"><div class="over">Project</div>${pillSet(S.projects.map(p => [p.id, p.name]).concat([[0, 'Inbox']]), n.project, 'ntProject')}</div>
    <div class="col g8"><div class="over">Planned time</div>${pillSet([[5, '5 min'], [15, '15 min'], [25, '25 min'], [45, '45 min'], [90, '90 min']], n.est, 'ntEst')}</div>
    <div class="col g8"><div class="over">When</div>${pillSet([['Today', 'Today'], ['Tomorrow', 'Tomorrow'], ['This week', 'This week']], n.due, 'ntDue')}</div>
    <div class="col g8"><div class="over">2-minute version (optional)</div><input class="field" data-input="ntMin" value="${esc(n.minV)}" placeholder="The smallest step that still counts" aria-label="Smallest version"><div class="cap">Used by “Shrink” and “Just start” when the day gets hard.</div></div>
    <button class="btn primary" data-act="saveTask" ${n.title.trim() ? '' : 'disabled'} id="ntSave">Add task</button>` };
}
function ovNewProject(d) {
  const n = S.newP, goals = ['Focus and work', 'Money', 'Health and energy', 'Study and reading', 'Sleep and routine', 'Just get started'];
  return { m: 'sheet', d: 'modal', w: 520, html: `<div class="handle only-m"></div><div class="row between"><h2>New project</h2><button class="icon-btn ghost" data-act="close" aria-label="Close">${ic('x', 22)}</button></div>
    <input class="field" id="npName" data-input="npName" data-enter="saveProject" value="${esc(n.name)}" placeholder="Project name" aria-label="Project name" autocomplete="off">
    <div class="col g8"><div class="over">Which goal does it serve?</div>${pillSet(goals.map(g => [g, g]), n.goal, 'npGoal')}</div>
    <div class="cap">Projects sit under your goals, so progress rolls up to what you said matters.</div>
    <button class="btn primary" data-act="saveProject" ${n.name.trim() ? '' : 'disabled'} id="npSave">Create project</button>` };
}
function ovLogStatus(d) {
  const day = S.logDay, cur = S.attend[day];
  const opts = [['Office', 'building'], ['WFH', 'home'], ['Leave', 'umbrella'], ['Half-day', 'clock']];
  const icons = { Office: 'target', WFH: 'home', Leave: 'umbrella', 'Half-day': 'clock' };
  return { m: 'sheet', d: 'modal', w: 480, html: `<div class="handle only-m"></div><div class="row between"><div><div class="over">Log status</div><h2>${day === 21 ? 'Today, ' : ''}Mon ${day} December</h2></div><button class="icon-btn ghost" data-act="close" aria-label="Close">${ic('x', 22)}</button></div>
    <div class="grid2">${opts.map(([k]) => `<button class="tile ${S.logStatus === k ? 'on' : ''}" style="flex-direction:row;justify-content:center;padding:14px" data-act="logPick" data-arg="${k}">${ic(icons[k], 20)} ${k}</button>`).join('')}</div>
    <input class="field" data-input="logNote" value="${esc(S.logNote)}" placeholder="Note (optional)" aria-label="Note">
    ${S.logStatus === 'Leave' ? `<div class="attn ok"><span>${ic('umbrella', 18)}</span><div class="small">Marking leave pauses streaks and reminders for that day. Nothing counts as missed.</div></div>` : ''}
    <button class="btn primary" data-act="saveLog">${cur ? 'Update status' : 'Save status'}</button>${cur ? `<button class="btn secondary" data-act="clearLog">Remove entry</button>` : ''}` };
}
Object.assign(OVERLAYS, { newtask: ovNewTask, newproject: ovNewProject, logstatus: ovLogStatus });
Object.assign(TABS, { worktasks: screenTasksW, projects: screenProjects, time: screenTime, attendance: screenAttendance });

/* ---------- actions ---------- */
Object.assign(ACT, {
  workStart(id) { stopActive(true); const t = byId(id); t.st = 'progress'; S.active = { id: t.id, secs: 0 }; render(); toast('Clock started. Just begin.'); },
  workPause(id) { stopActive(true); render(); toast('Paused. That is allowed.'); },
  workDone(id) { const t = byId(id); if (S.active && S.active.id == id) stopActive(false); t.done = true; t.st = null; t.completedAt = 'Dec 21'; render(); toast('Completed. Nice.'); },
  tstatus(k) { S.tstatus = k; render(); },
  projOpen(id) { S.proj = +id; S.tstatus = 'all'; ACT.go('worktasks'); },
  projToggle(id) { S.openProj[id] = !S.openProj[id]; render(); },
  newtaskFor(id) { S.newT = { title: '', project: +id, est: 25, due: 'Today', minV: '' }; ACT.open('newtask'); },
  ntProject(v) { S.newT.project = +v; S.focus = '#ntTitle'; render(); },
  ntEst(v) { S.newT.est = +v; S.focus = '#ntTitle'; render(); },
  ntDue(v) { S.newT.due = v; S.focus = '#ntTitle'; render(); },
  saveTask() {
    const n = S.newT; if (!n.title.trim()) return;
    S.tasks.unshift({ id: ++S.nid, title: n.title.trim(), meta: projName(n.project), time: `${n.est} min`, project: n.project, worked: 0, est: n.est, created: 'Dec 21', minV: n.minV, tomorrow: n.due === 'Tomorrow' });
    S.newT = { title: '', project: n.project, est: 25, due: 'Today', minV: '' }; S.overlay = null; S.tab = 'worktasks'; S.tstatus = 'all'; render(); toast(`Added to ${projName(n.project)}`);
  },
  npGoal(v) { S.newP.goal = v; S.focus = '#npName'; render(); },
  saveProject() { const n = S.newP; if (!n.name.trim()) return; S.projects.push({ id: ++S.nid, name: n.name.trim(), goal: n.goal }); S.projBase[S.nid] = 0; S.projExtra[S.nid] = 0; S.newP = { name: '', goal: 'Focus and work' }; S.overlay = null; S.tab = 'projects'; render(); toast('Project created'); },
  attView(v) { S.attView = v; render(); },
  logDay(d) { S.logDay = +d; S.logStatus = S.attend[d] || 'WFH'; S.logNote = ''; S.overlay = 'logstatus'; render(); },
  logPick(v) { S.logStatus = v; render(); },
  saveLog() { S.attend[S.logDay] = S.logStatus; if (S.logDay === 21) S.vacation = S.logStatus === 'Leave'; S.overlay = null; render(); toast(S.logStatus === 'Leave' ? 'Leave logged. Streaks are paused for that day.' : `Logged ${S.logStatus}`); },
  clearLog() { delete S.attend[S.logDay]; if (S.logDay === 21) S.vacation = false; S.overlay = null; render(); toast('Entry removed'); },
});
document.addEventListener('input', e => {
  const t = e.target, k = t.dataset && t.dataset.input;
  if (k === 'tq') { S.tq = t.value; S.focus = '#tq'; render(); }
  else if (k === 'ntTitle') { S.newT.title = t.value; const b = document.getElementById('ntSave'); if (b) b.disabled = !t.value.trim(); }
  else if (k === 'ntMin') S.newT.minV = t.value;
  else if (k === 'npName') { S.newP.name = t.value; const b = document.getElementById('npSave'); if (b) b.disabled = !t.value.trim(); }
  else if (k === 'logNote') S.logNote = t.value;
});
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.change === 'projFilter') { S.proj = e.target.value === 'all' ? 'all' : +e.target.value; render(); } });

/* register in the jump list and the home shortcuts */
JUMP.push(['Work module (optional)', [['worktasks', 'Work · Tasks and clock'], ['projects', 'Projects'], ['time', 'Time reports'], ['attendance', 'Attendance and leaves'], ['newtask', 'New task'], ['newproject', 'New project'], ['logstatus', 'Log attendance status']]]);
buildJump(); render();
