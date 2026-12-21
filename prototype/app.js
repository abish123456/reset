/* RE:SET prototype · state, shells, actions */

const seed = () => ({
  mode: 'mobile',
  tab: 'home', overlay: null, ov: {}, name: 'Abish',
  bad: false, water: 5, focusMin: 130, dur: 5, taskFilter: 'today', nid: 20,
  weekBase: 4180, saved: 3450, pauseSaved: 3450, pauseDone: false, pauseLeft: 21 * 3600 + 14 * 60, pauseTag: 'Want',
  skipped: 1, skip: { Tired: 5, Busy: 3, Forgot: 2 }, skipSel: null,
  tasks: [
    { id: 1, title: 'Send invoice to Ravi', meta: 'Work · done 10:40', time: '10:40', done: true, big: true, ess: true, project: 1, worked: 600, est: 15, created: 'Dec 18', completedAt: 'Dec 21' },
    { id: 2, title: 'Finish the pitch draft', meta: 'Overdue by 2 days', time: '25 min', big: true, ess: true, project: 1, worked: 4200, est: 90, st: 'paused', created: 'Dec 16', minV: 'Write the intro paragraph' },
    { id: 3, title: 'Book dentist appointment', meta: 'Personal', time: '5 min', big: true, project: 3, worked: 0, est: 5, created: 'Dec 19', minV: 'Find the clinic number' },
    { id: 4, title: 'Evening walk', meta: 'Health · 17:00', time: '45 min', missed: true, project: 3, worked: 0, est: 45, created: 'Dec 14' },
    { id: 5, title: 'Afternoon water', meta: 'Health · routine', time: '—', missed: true, project: 3, worked: 0, est: 2, created: 'Dec 14' },
    { id: 6, title: 'Morning routine', meta: 'Routine', time: '08:00', done: true, project: 3, worked: 3300, est: 55, created: 'Dec 14', completedAt: 'Dec 21' },
    { id: 7, title: 'Reply to emails', meta: 'Work', time: '20 min', done: true, project: 1, worked: 1200, est: 20, created: 'Dec 20', completedAt: 'Dec 21' },
    { id: 8, title: 'Pay phone bill', meta: 'Personal', time: '5 min', done: true, project: 2, worked: 300, est: 5, created: 'Dec 19', completedAt: 'Dec 21' },
    { id: 9, title: 'Stretch 10 minutes', meta: 'Health', time: '10 min', done: true, project: 3, worked: 600, est: 10, created: 'Dec 20', completedAt: 'Dec 21' },
  ],
  projects: [{ id: 1, name: 'Client work', goal: 'Focus and work' }, { id: 2, name: 'Home admin', goal: 'Just get started' }, { id: 3, name: 'Health', goal: 'Health and energy' }],
  projBase: { 0: 0, 1: 410, 2: 70, 3: 220 }, projExtra: { 0: 0, 1: 0, 2: 0, 3: 0 }, openProj: {},
  proj: 'all', tstatus: 'all', tq: '', active: null, tview: 'cards',
  attend: { 1: 'Office', 2: 'Office', 3: 'WFH', 4: 'WFH', 7: 'Office', 8: 'Office', 9: 'WFH', 10: 'Office', 11: 'Leave', 14: 'Office', 15: 'Office', 16: 'WFH', 17: 'Office', 18: 'Half-day' },
  attView: 'calendar', logDay: 21, logStatus: 'WFH', logNote: '', vacation: false,
  newT: { title: '', project: 1, est: 25, due: 'Today', minV: '' }, newP: { name: '', goal: 'Focus and work' },
  expenses: [
    { id: 1, title: 'Lunch', cat: 'Food and drink', pay: 'UPI', amt: 240 },
    { id: 2, title: 'Auto', cat: 'Transport', pay: 'Cash', amt: 150 },
    { id: 3, title: 'Groceries', cat: 'Groceries', pay: 'UPI', amt: 250 },
  ],
  sessions: [{ title: 'Pitch draft', when: 'Today, 09:40', min: 70 }, { title: 'Reading', when: 'Yesterday, 21:10', min: 25 }],
  thoughts: ['Ask Ravi about the invoice number'],
  add: { text: '', type: null }, session: null,
  leftChoice: {}, energy: 3, win: 'Sent the invoice and kept my morning routine.', tomorrow: ['Finish the pitch draft', 'Book dentist appointment', ''],
  weekly: { change: 'shrink', goals: ['Focus and work', 'Health and energy'] },
  goals: ['Focus and work', 'Money'],
  set: { work: true, remind: true, escalate: true, quiet: true, lock: true, sync: false },
  focus: null,
  nset: { all: true, reminders: true, missed: true, ritual: true, weekly: true, purchase: true, escalation: true, max: 3, quiet: true, from: '22:30', to: '07:00', hold: true, haptic: true },
  notifs: [
    { id: 1, type: 'reminder', title: 'Evening walk', body: 'Still on for this? Do it, shrink it to 5 minutes, or tell us why not.', when: '17:40', day: 'Today', unread: true, go: 'lock' },
    { id: 2, type: 'missed', title: '2 items missed today', body: 'Evening walk and Afternoon water. Review them in your Daily Reset.', when: '18:00', day: 'Today', unread: true, go: 'reset1' },
    { id: 3, type: 'pause', title: 'Purchase Pause · headphones', body: 'Cooling off. You can decide once the timer ends.', when: '09:15', day: 'Today', unread: false, go: 'pause' },
    { id: 4, type: 'reset', title: 'Daily Reset is ready', body: 'About 2 minutes. Close the day when you are ready.', when: '21:00', day: 'Yesterday', unread: false, go: 'reset1' },
    { id: 5, type: 'task', title: 'Finish the pitch draft is due tomorrow', body: 'Start with just 5 minutes if it feels big.', when: '08:00', day: 'Yesterday', unread: false, go: 'tasks' },
    { id: 6, type: 'weekly', title: 'Weekly Reset on Sunday', body: 'Review your week and choose one change.', when: 'Sun', day: 'Earlier', unread: false, go: 'weekly' },
  ],
});
let S = seed();

/* ---------- shells ---------- */
const statusBar = () => `<div class="sb"><span>9:41</span><span class="sig"><i></i><i></i><i></i></span></div>`;
const TAB_NAMES = { home: 'Home', today: 'Today', insights: 'Insights', settings: 'Settings' };

function body(d) { return (TABS[S.tab] || screenHome)(d); }

function mobileShell() {
  const tabs = ['home', 'today', 'add', 'insights', 'settings'].map(k => k === 'add'
    ? `<button class="fab" data-act="open" data-arg="add" aria-label="Quick add">${ic('plus', 26, 2.4)}</button>`
    : `<button class="tab ${S.tab === k ? 'on' : ''}" data-act="go" data-arg="${k}">${ic(k, 24, S.tab === k ? 2.2 : 1.8)}<span>${TAB_NAMES[k]}</span></button>`).join('');
  let over = '';
  const ov = S.overlay && OVERLAYS[S.overlay] ? OVERLAYS[S.overlay](false) : null;
  if (ov) {
    if (ov.m === 'sheet') over = `<div class="scrim" data-act="scrim"><div class="sheet" data-stop>${ov.html}</div></div>`;
    else if (ov.m === 'lockfull') over = `<div class="full darkbg">${statusBar()}${ov.html}</div>`;
    else over = `<div class="full">${statusBar()}<div class="fbody">${ov.html}</div></div>`;
  }
  return `${statusBar()}<div class="scroll">${body(false)}</div><nav class="tabbar" aria-label="Main">${tabs}</nav><div class="homebar"></div>${over}`;
}

function desktopShell() {
  const nav = [['home', 'Home'], ['today', 'Today'], ['tasks', 'Tasks'], ['money', 'Money'], ['focus', 'Focus'], ['insights', 'Insights'], ...(S.set.work ? [['work', 'Work']] : []), ['notifications', 'Notifications'], ['settings', 'Settings']]
    .map(([k, l]) => { const on = S.tab === k || (k === 'notifications' && S.tab === 'notifset') || (k === 'work' && WORK_TABS.includes(S.tab)); return `<button class="nav ${on ? 'on' : ''}" data-act="go" data-arg="${k === 'work' ? 'worktasks' : k}">${ic(k, 20, on ? 2.2 : 1.8)}${l}${k === 'notifications' && unreadCount() ? `<span class="badge inline">${unreadCount()}</span>` : ''}</button>`; }).join('');
  const base = `<div class="titlebar"><span>RE:SET</span><span class="wc"><span>–</span><span>▢</span><span>✕</span></span></div>
  <div class="dshell"><aside class="side"><div class="logo"><b>RE:SET</b></div>
    <button class="qa" data-act="open" data-arg="add">${ic('plus', 18, 2.4)} Quick add <kbd>Ctrl K</kbd></button>${nav}<div class="sp"></div>
    <div class="sidecard"><div class="row between"><span style="font-weight:600">Bad Day Mode</span>${sw(S.bad, 'bad')}</div><div class="row cap">${ic('cloud', 14)} ${S.set.sync ? 'Synced' : 'Local only · works offline'}</div></div></aside>
    <section class="dmain"><div class="scroll">${body(true)}</div></section></div>`;
  let over = '';
  const ov = S.overlay && OVERLAYS[S.overlay] ? OVERLAYS[S.overlay](true) : null;
  if (ov) {
    if (ov.d === 'page') over = `<div class="page">${ov.html}</div>`;
    else if (ov.d === 'toast') over = `<div class="notif toastn">${ov.html}</div>`;
    else over = `<div class="scrim" data-act="scrim"><div class="modal" style="--w:${ov.w || 520}px" data-stop>${ov.html}</div></div>`;
  }
  return base + over;
}

/* ---------- render ---------- */
function render() {
  const dev = document.getElementById('device');
  const sc = dev.querySelector('.scroll'), top = sc ? sc.scrollTop : 0;
  dev.className = 'device ' + (S.mode === 'mobile' ? 'm' : 'd');
  dev.innerHTML = S.mode === 'mobile' ? mobileShell() : desktopShell();
  const sc2 = dev.querySelector('.scroll'); if (sc2) sc2.scrollTop = top;
  document.querySelectorAll('#modeSeg button').forEach(b => b.classList.toggle('on', b.dataset.mode === S.mode));
  document.getElementById('jump').value = currentJump();
  if (S.focus) { const el = dev.querySelector(S.focus); if (el) { el.focus(); if (el.setSelectionRange && el.value) el.setSelectionRange(el.value.length, el.value.length); } S.focus = null; }
  fit();
}
function fit() {
  const st = document.getElementById('stage'), dev = document.getElementById('device');
  const pad = S.mode === 'mobile' ? 56 : 36;
  const s = Math.min(1, st.clientWidth / (dev.offsetWidth + pad), st.clientHeight / (dev.offsetHeight + pad));
  document.getElementById('fit').style.setProperty('--s', s);
}
function toast(msg) {
  const dev = document.getElementById('device');
  dev.querySelectorAll('.toast').forEach(t => t.remove());
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; t.setAttribute('role', 'status');
  dev.appendChild(t); setTimeout(() => t.remove(), 2400);
}

/* ---------- screen index ---------- */
const JUMP = [
  ['Start', [['signin', 'Sign in'], ['onboarding', 'Onboarding · goal first']]],
  ['Daily', [['home', 'Home · What now'], ['bad', 'Home · Bad Day Mode'], ['today', 'Today · Plan vs reality'], ['tasks', 'Tasks'], ['add', 'Quick add'], ['lock', 'Reminder ladder'], ['skip', 'Why skip']]],
  ['Rituals', [['reset1', 'Daily Reset · scorecard'], ['reset2', 'Daily Reset · tomorrow'], ['resetDone', 'Day closed'], ['weekly', 'Weekly Reset'], ['fresh', 'Fresh Start']]],
  ['Focus and money', [['focus', 'Focus hub'], ['session', 'Focus session · Just start'], ['money', 'Money'], ['pause', 'Purchase Pause']]],
  ['Insight', [['insights', 'Insights'], ['settings', 'Settings']]],
  ['Notifications', [['notifications', 'Notification inbox'], ['notifset', 'Notification settings']]],
];
function jumpTo(id) {
  stopSession();
  S.overlay = null; S.ov = {};
  if (id in TABS) S.tab = id;
  else if (id === 'bad') { S.tab = 'home'; S.bad = true; }
  else if (id === 'session') { ACT.start('5'); return; }
  else if (id === 'skip') ACT.open('skip:4');
  else if (id === 'add') ACT.open('add');
  else { S.overlay = id; if (id === 'pause') S.pauseDone = false; }
  if (id !== 'bad' && S.bad && id === 'home') { /* keep state */ }
  render();
}
function currentJump() {
  if (S.overlay) return S.overlay;
  return S.tab === 'home' && S.bad ? 'bad' : S.tab;
}

/* ---------- timers ---------- */
function stopSession() { /* session ticks are driven by the global tick */ }
setInterval(() => {
  if (S.overlay === 'session' && S.session && S.session.running && S.session.left > 0) {
    S.session.left--;
    const tm = document.getElementById('tm'), arc = document.getElementById('ringArc');
    if (tm) tm.textContent = mmss(S.session.left);
    if (arc) { const C = 2 * Math.PI * 120; arc.setAttribute('stroke-dashoffset', C * (1 - S.session.left / S.session.total)); }
    if (S.session.left === 0) { S.session.ended = true; S.session.running = false; render(); }
  }
  if (S.active) {
    const t = byId(S.active.id);
    if (t) {
      t.worked++; S.active.secs++; S.projExtra[t.project || 0] = (S.projExtra[t.project || 0] || 0) + 1;
      document.querySelectorAll(`[data-wt="${t.id}"]`).forEach(el => el.textContent = hmsShort(t.worked));
      document.querySelectorAll('[data-actime]').forEach(el => el.textContent = mmss(S.active.secs));
    }
  }
  if (S.overlay === 'pause' && S.pauseLeft > 0) {
    S.pauseLeft--;
    const pl = document.getElementById('pl'), pb = document.getElementById('plbar');
    if (pl) pl.textContent = hms(S.pauseLeft) + ' left';
    if (pb) pb.style.width = Math.min(100, (1 - S.pauseLeft / 86400) * 100) + '%';
    if (S.pauseLeft === 0) render();
  }
}, 1000);

/* ---------- actions ---------- */
const byId = id => S.tasks.find(t => t.id == id);
const ACT = {
  go(a) { S.tab = a; S.overlay = null; render(); },
  open(a) {
    const [n, arg] = a.split(':'); S.overlay = n; S.ov = { arg };
    if (n === 'add') { S.add = { text: '', type: arg === 'expense' ? 'expense' : null }; S.focus = '#addText'; }
    if (n === 'skip') S.skipSel = null;
    if (n === 'reset1') S.leftChoice = {};
    render();
  },
  close() { S.overlay = null; render(); },
  scrim(a, el, e) { if (e.target === el) ACT.close(); },
  toggle(id) {
    const t = byId(id); if (S.active && S.active.id == id) stopActive(false);
    t.done = !t.done; t.st = null; t.completedAt = t.done ? 'Dec 21' : undefined;
    if (t.done) t.meta = t.meta.replace('Overdue by 2 days', 'Work'); render();
  },
  notif(id) { const n = S.notifs.find(x => x.id == id); n.unread = false; const g = n.go; if (['tasks', 'today', 'home'].includes(g)) ACT.go(g); else if (g === 'lock' && S.mode === 'mobile') ACT.open('lock'); else ACT.open(g); },
  markAll() { S.notifs.forEach(n => n.unread = false); render(); toast('All caught up'); },
  maxN(m) { S.nset.max = +m; render(); },
  tog(k) {
    if (k.startsWith('n:')) { const key = k.slice(2); S.nset[key] = !S.nset[key]; render(); return; }
    if (k === 'bad') { S.bad = !S.bad; render(); toast(S.bad ? 'Bad Day Mode on. Streaks are protected.' : 'Bad Day Mode off'); return; }
    S.set[k] = !S.set[k]; render();
  },
  water() { if (S.water < 8) S.water++; render(); toast(S.water >= 8 ? 'Water goal reached' : 'Glass logged'); },
  shuffle() { const t = big3().find(x => !x.done); if (t) { S.tasks.splice(S.tasks.indexOf(t), 1); S.tasks.push(t); } render(); toast('Showing another suggestion'); },
  filter(k) { S.taskFilter = k; render(); },
  addTask() {
    const i = document.getElementById('newTask'); const v = i && i.value.trim(); if (!v) return;
    S.tasks.unshift({ id: ++S.nid, title: v, meta: 'Inbox', time: '—', project: 0, worked: 0, est: 15, created: 'Dec 21' }); S.taskFilter = 'today'; S.focus = '#newTask'; render(); toast('Task added');
  },
  toast(m) { toast(m); },
  fixplan() { toast('Moved 1 task to Thursday'); },
  plan(id) { toast('Scheduled for 11:30'); },
  /* quick add */
  addType(k) { S.add.type = k; S.focus = '#addText'; render(); },
  saveAdd() {
    const p = parsedAdd(); const a = addParsedHtml(); if (!a.ok) return;
    let msg = 'Saved';
    if (p.type === 'expense') { if (!p.ex) return toast('Add an amount, like “chai 20”'); S.expenses.push({ id: ++S.nid, title: p.ex.title, cat: p.ex.cat, pay: p.ex.pay, amt: p.ex.amt }); msg = `Saved ${inr(p.ex.amt)} · ${p.ex.cat}`; }
    else if (p.type === 'task') { S.tasks.unshift({ id: ++S.nid, title: p.text[0].toUpperCase() + p.text.slice(1), meta: 'Inbox', time: '—', project: 0, worked: 0, est: 15, created: 'Dec 21' }); msg = 'Task saved to Inbox'; }
    else if (p.type === 'water') { S.water = Math.min(8, S.water + 1); msg = 'Glass logged'; }
    else msg = 'Saved to your inbox';
    S.overlay = null; render(); toast(msg);
  },
  /* skip */
  reason(r) { S.skipSel = r; render(); },
  shortVersion(id) { const t = byId(id); t.missed = false; t.done = true; t.meta = 'Minimum version'; S.overlay = null; render(); toast('Counted: the 5-minute version'); },
  skipToday(id) {
    const t = byId(id), r = S.skipSel || 'Other'; S.skip[r] = (S.skip[r] || 0) + 1; S.skipped++; t.missed = false; t.tomorrow = true;
    S.overlay = null; render(); toast(`Skipped · reason saved: ${r}`);
  },
  /* lock */
  lockDone() { const t = S.tasks.find(x => x.title === 'Evening walk'); t.missed = false; t.done = true; S.overlay = null; render(); toast('Evening walk done'); },
  lockShrink() { ACT.start('5'); },
  lockSnooze() { S.overlay = null; render(); toast('Snoozed for 10 minutes'); },
  lockSkip() { ACT.open('skip:4'); },
  /* reset */
  leftover(a) { const [id, c] = a.split('|'); S.leftChoice[id] = c; render(); },
  resetNext() { S.overlay = 'reset2'; render(); },
  resetBack() { S.overlay = 'reset1'; render(); },
  energy(n) { S.energy = +n; render(); },
  closeDay() {
    leftovers().forEach(t => { const c = S.leftChoice[t.id] || 'Tomorrow'; if (c === 'Park') t.parked = true; else if (c === 'Drop') S.tasks.splice(S.tasks.indexOf(t), 1); else t.tomorrow = true; });
    S.overlay = 'resetDone'; render();
  },
  weeklyChange(k) { S.weekly.change = k; render(); },
  weeklyGoal(g) { const a = S.weekly.goals, i = a.indexOf(g); if (i > -1) a.splice(i, 1); else { a.push(g); if (a.length > 3) a.shift(); } render(); },
  finishWeekly() { S.overlay = null; render(); toast('Weekly Reset done. Next week is set.'); },
  startFresh() { S.tasks.forEach(t => { if (!t.done) { t.parked = true; t.missed = false; } }); S.overlay = null; S.tab = 'home'; render(); toast('Fresh start: open tasks are parked, nothing deleted'); },
  /* focus */
  dur(m) { S.dur = +m; render(); },
  start(m) {
    const secs = +m * 60; const t = big3().find(x => !x.done);
    S.session = { total: secs, left: secs, running: true, ended: false, task: t ? t.title : 'Finish the pitch draft' };
    S.overlay = 'session'; render();
  },
  pauseSession() { S.session.running = !S.session.running; render(); },
  moreSession() { S.session.total = 300; S.session.left = 300; S.session.ended = false; S.session.running = true; render(); },
  skipAhead() { const s = S.session; s.left = Math.max(0, s.left - 60); if (s.left === 0) { s.ended = true; s.running = false; } render(); },
  park() { const i = document.getElementById('parkText'); const v = i && i.value.trim(); if (!v) return; S.thoughts.unshift(v); S.focus = '#parkText'; render(); toast('Thought parked'); },
  finishSession() {
    const s = S.session; const min = Math.max(0, Math.round((s.total - s.left) / 60));
    if (min > 0) { S.focusMin += min; S.sessions.unshift({ title: s.task, when: 'Just now', min }); }
    S.overlay = null; S.session = null; render(); toast(min > 0 ? `Logged ${min} min of focus` : 'Session ended');
  },
  /* purchase pause */
  pauseTag(t) { S.pauseTag = t; render(); },
  skipTimer() { S.pauseLeft = 0; render(); },
  skipBuy() { S.pauseDone = true; S.pauseSaved += 4999; S.overlay = null; render(); toast('Nice. ₹4,999 stays with you'); },
  moveSave() { S.pauseDone = true; S.saved += 4999; S.overlay = null; render(); toast('₹4,999 moved to Weekend trip fund'); },
  stillWant() { S.pauseDone = true; S.expenses.push({ id: ++S.nid, title: 'Headphones', cat: 'Shopping', pay: 'Card', amt: 4999 }); S.overlay = null; render(); toast('Added to expenses. You decided with a clear head.'); },
  /* entry */
  signin() { S.overlay = 'onboarding'; render(); },
  goal(g) { const a = S.goals, i = a.indexOf(g); if (i > -1) a.splice(i, 1); else { a.push(g); if (a.length > 3) a.shift(); } render(); },
  finishOnboarding() { S.overlay = null; S.tab = 'home'; render(); toast('Your starter pack is ready'); },
};

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  if (el.dataset.act === 'scrim' && e.target !== el) return;
  const fn = ACT[el.dataset.act]; if (fn) fn(el.dataset.arg, el, e);
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'addText') {
    S.add.text = t.value; const a = addParsedHtml();
    const box = document.getElementById('addParsed'); if (box) box.innerHTML = a.head;
    const sv = document.getElementById('addSave'); if (sv) { sv.textContent = a.save; sv.disabled = !a.ok; }
    const p = parsedAdd(); document.querySelectorAll('.tile').forEach((x, i) => x.classList.toggle('on', ADD_TYPES[i][0] === p.type));
  } else if (t.dataset.input === 'tmr') S.tomorrow[+t.dataset.idx] = t.value;
  else if (t.dataset.input === 'win') S.win = t.value;
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.dataset && e.target.dataset.enter) { e.preventDefault(); ACT[e.target.dataset.enter](); }
  else if (e.key === 'Escape' && S.overlay && !['onboarding', 'signin'].includes(S.overlay)) ACT.close();
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ACT.open('add'); }
});
document.getElementById('modeSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { S.mode = b.dataset.mode; render(); } });
document.getElementById('resetDemo').addEventListener('click', () => { const m = S.mode; S = seed(); S.mode = m; render(); });
function buildJump() { document.getElementById('jump').innerHTML = JUMP.map(([g, items]) => `<optgroup label="${g}">${items.map(([id, l]) => `<option value="${id}">${l}</option>`).join('')}</optgroup>`).join(''); }
buildJump();
document.getElementById('jump').addEventListener('change', e => jumpTo(e.target.value));
window.addEventListener('resize', fit);
S.mode = 'mobile';
render();
