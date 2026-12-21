/* RE:SET prototype · screen renderers. Globals S (state) and helpers live in app.js */

const I = {
  home:'<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  today:'<path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  tasks:'<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>',
  plus:'<path d="M5 12h14"/><path d="M12 5v14"/>',
  insights:'<line x1="18" x2="18" y1="20" y2="10"/><line x1="12" x2="12" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="14"/>',
  settings:'<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
  wallet:'<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  timer:'<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>',
  droplet:'<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
  book:'<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  moon:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  target:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  x:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  back:'<path d="m15 18-6-6 6-6"/>',
  chevron:'<path d="m9 18 6-6-6-6"/>',
  check:'<path d="M20 6 9 17l-5-5"/>',
  play:'<polygon points="6 3 20 12 6 21 6 3"/>',
  pause:'<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
  pencil:'<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  clock:'<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  alert:'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  bag:'<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  reset:'<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  flag:'<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
  inbox:'<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  lock:'<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  user:'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  cloud:'<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
  download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  mail:'<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  bulb:'<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
};
I.money = I.wallet; I.focus = I.timer; I.notifications = I.bell; I.notifset = I.bell;
const ic = (n, s = 20, sw = 2) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
const chip = (tone, l) => `<span class="chip ${tone}">${esc(l)}</span>`;
const btn = (l, act, arg, type = 'primary', cls = '') => `<button class="btn ${type} ${cls}" data-act="${act}"${arg !== undefined ? ` data-arg="${esc(arg)}"` : ''}>${l}</button>`;
const sw = (on, key) => `<button class="sw ${on ? 'on' : ''}" role="switch" aria-checked="${on}" data-act="tog" data-arg="${key}"></button>`;
const hms = s => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return `${h}h ${String(m).padStart(2, '0')}m`; };
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/* derived data */
const todayExp = () => S.expenses.reduce((a, e) => a + e.amt, 0);
const weekSpent = () => S.weekBase + todayExp();
const big3 = () => S.tasks.filter(t => t.big && !t.parked && !t.tomorrow && (!S.bad || t.ess));
const missedList = () => S.tasks.filter(t => t.missed && !t.done && !t.parked && !t.tomorrow);
const leftovers = () => S.tasks.filter(t => !t.done && !t.missed && !t.parked && !t.tomorrow && t.big);
const doneCount = () => S.tasks.filter(t => t.done).length;
const topReason = () => Object.entries(S.skip).sort((a, b) => b[1] - a[1])[0];
const focusLabel = () => `${Math.floor(S.focusMin / 60)}h ${String(S.focusMin % 60).padStart(2, '0')}m`;

function head(title, sub, right = '') {
  return `<div class="hd"><div><div class="over">${sub}</div><h1>${title}</h1></div><div class="row">${right}</div></div>`;
}
const backHead = (title, d) => d ? '' : `<div class="topbar" style="margin-bottom:-4px"><button class="icon-btn ghost" data-act="go" data-arg="home" aria-label="Back to Home">${ic('back', 24)}</button><span>${title}</span><span style="width:40px"></span></div>`;

function taskRow(t) {
  return `<div class="trow ${t.done ? 'done' : ''}">
    <button class="chk ${t.done ? 'on' : ''}" data-act="toggle" data-arg="${t.id}" aria-label="Mark ${esc(t.title)} ${t.done ? 'not done' : 'done'}">${t.done ? ic('check', 14, 3) : ''}</button>
    <div class="grow"><div class="tt">${esc(t.title)}</div><div class="tm">${esc(t.meta)}</div></div>
    ${t.missed && !t.done ? `<button class="link" data-act="open" data-arg="skip:${t.id}">Why?</button>` : ''}
    <span class="tmeta">${esc(t.time)}</span></div>`;
}

/* ============ TAB SCREENS ============ */
function screenHome(d) {
  const b3 = big3(), nowT = b3.find(t => !t.done);
  const done3 = b3.filter(t => t.done).length, miss = missedList();
  const hero = `<div class="dark col g12">
      <div class="over">${S.bad ? 'Bad Day Mode' : 'What now'}</div>
      <div><h2>${S.bad ? 'Just the essentials today' : nowT ? esc(nowT.title) : 'You are all set'}</h2>
      <div class="dim small" style="margin-top:4px">${S.bad ? 'Streaks and routines are protected. Do one small thing.' : nowT ? `${ic('alert', 14)} ${esc(nowT.meta)} · about ${esc(nowT.time)}` : 'Nothing urgent. Enjoy the rest of your day.'}</div></div>
      <div class="row"><button class="btn soft sm" data-act="start" data-arg="5">${ic('play', 16)} Just start · 5 min</button><button class="link dim" style="color:rgba(255,255,255,.8)" data-act="shuffle">Show another</button></div></div>`;
  const big = `<div class="card flush"><div class="row between" style="padding:14px 16px 6px"><h3>${S.bad ? 'Essentials' : "Today's Big 3"}</h3>${chip('', `${done3} of ${b3.length} done`)}</div>
      ${b3.map(taskRow).join('') || '<div class="trow"><span class="sub2">Nothing here. Add a task with +.</span></div>'}
      <div style="padding:10px 16px"><button class="link" data-act="go" data-arg="tasks">See all tasks</button></div></div>`;
  const strip = !S.bad && miss.length ? `<div class="attn"><span>${ic('alert', 18)}</span><div class="grow"><div class="title">${miss.length} missed today</div><div class="small">${miss.map(m => esc(m.title)).join(' · ')}</div></div><button class="link" data-act="open" data-arg="reset1">Review</button></div>` : '';
  const stats = `<div class="grid3">
      <button class="stat" data-act="water"><span class="l">Water</span><span class="v">${S.water} / 8</span><span class="l">tap to add</span></button>
      <button class="stat" data-act="go" data-arg="focus"><span class="l">Focus</span><span class="v">${focusLabel()}</span><span class="l">of 3h</span></button>
      <button class="stat" data-act="go" data-arg="money"><span class="l">Spent</span><span class="v">${inr(todayExp())}</span><span class="l">of ₹1,000</span></button></div>`;
  const spaces = `<div class="grid3"><button class="space" data-act="go" data-arg="tasks">${ic('tasks', 20)} Tasks</button><button class="space" data-act="go" data-arg="money">${ic('wallet', 20)} Money</button><button class="space" data-act="go" data-arg="focus">${ic('timer', 20)} Focus</button></div>`;
  const bad = `<div class="card row between"><div class="grow"><div style="font-weight:600">Bad Day Mode</div><div class="cap">Essentials only, streaks protected</div></div>${sw(S.bad, 'bad')}</div>`;
  const greet = head(`Good evening, ${S.name}`, 'Monday 21 December', `<button class="icon-btn" style="position:relative" data-act="go" data-arg="notifications" aria-label="Notifications, ${unreadCount()} unread">${ic('bell', 20)}${unreadCount() ? `<span class="badge">${unreadCount()}</span>` : ''}</button>`);
  const left = `${hero}${big}`, right = `${strip}${stats}${spaces}${bad}`;
  return `<div class="pad">${greet}<div class="cols"><div>${left}</div><div>${right}</div></div></div>`;
}

function screenToday(d) {
  const P = [[8, 9, 'Morning routine'], [9.5, 11.5, 'Focus · pitch draft', '2h planned'], [13, 14, 'Lunch'], [15, 15.5, 'Study guitar', '30 min'], [17, 17.75, 'Evening walk', '45 min']];
  const R = [[8, 8.92, 'Morning routine', 'ok'], [9.67, 10.83, 'Focus · 1h 10m', 'ok', 'Done · 1 interruption'], [13.08, 13.83, 'Lunch', 'ok'], [15.17, 15.33, 'Guitar · minimum', 'warn', '10 min version'], [17, 17.75, 'Evening walk · missed', 'bad', 'Tired']];
  const blk = (s, e, t, cls, sub) => `<div class="blk ${cls}" style="top:calc(${s - 8} * var(--hr));height:calc(${e - s} * var(--hr) - 3px)"><b>${t}</b>${sub || ''}</div>`;
  const hrs = Array.from({ length: 11 }, (_, i) => `<span style="top:calc(${i} * var(--hr))">${String(8 + i).padStart(2, '0')}:00</span>`).join('');
  const tl = `<div class="laneh"><span></span><span class="over">Planned</span><span class="over">Recorded</span></div>
    <div class="tl"><div class="hrs">${hrs}</div>
      <div class="lane">${P.map(p => blk(p[0], p[1], p[2], 'plan', p[3])).join('')}</div>
      <div class="lane">${R.map(r => blk(r[0], r[1], r[2], r[3], r[4])).join('')}</div></div>`;
  const banner = `<div class="attn"><span>${ic('alert', 18)}</span><div class="grow">Tomorrow: 9h planned in 7h free. Move something?</div><button class="link" data-act="fixplan">Fix</button></div>`;
  const side = d ? `<div class="card col g12"><h3>Not scheduled</h3>${S.tasks.filter(t => !t.done && !t.missed && !t.parked && !t.tomorrow).slice(0, 4).map(t => `<div class="row between"><div><div style="font-weight:500">${esc(t.title)}</div><div class="cap">${esc(t.time)}</div></div><button class="link" data-act="plan" data-arg="${t.id}">Plan it</button></div>`).join('')}</div>` : '';
  return `<div class="pad">${head('Today', 'Monday 21 December', `<div class="small" style="text-align:right"><div class="cap">Planned 7h 30m</div><div style="font-weight:600">Recorded 4h 10m</div></div>`)}
    ${banner}<div class="cols"><div><div class="card">${tl}</div></div><div>${side}${d ? '<div class="card"><div class="over">Reading the lanes</div><div class="small sub2" style="margin-top:6px">Grey is what you planned, coloured is what actually happened. Amber means you did the minimum version, which still counts.</div></div>' : ''}</div></div></div>`;
}

function screenTasks(d) {
  const f = S.taskFilter, all = S.tasks;
  const lists = {
    today: all.filter(t => !t.parked && !t.tomorrow && !t.done),
    tomorrow: all.filter(t => t.tomorrow),
    parked: all.filter(t => t.parked),
    done: all.filter(t => t.done),
  };
  const seg = ['today', 'tomorrow', 'parked', 'done'].map(k => `<button class="${f === k ? 'on' : ''}" data-act="filter" data-arg="${k}">${k[0].toUpperCase() + k.slice(1)} ${lists[k].length}</button>`).join('');
  const list = lists[f].length ? lists[f].map(taskRow).join('') : `<div class="trow"><span class="sub2">${f === 'parked' ? 'Nothing parked. Parked tasks wait here, nothing is deleted.' : 'Nothing here yet.'}</span></div>`;
  const side = `<div class="card col g12"><h3>This week</h3><div class="kv"><span class="sub2">Open today</span><b>${lists.today.length}</b></div><div class="kv"><span class="sub2">Done</span><b>${lists.done.length}</b></div><div class="kv"><span class="sub2">Parked</span><b>${lists.parked.length}</b></div><div class="hr"></div><div class="cap">Daily Reset at 21:00 moves leftovers for you.</div>${btn('Start Daily Reset', 'open', 'reset1', 'secondary')}</div>`;
  return `<div class="pad">${backHead('Tasks', d)}${head('Tasks', `${lists.today.length} open today`)}
    <div class="row"><input class="field" id="newTask" data-enter="addTask" placeholder="Add a task, press Enter" aria-label="New task"><button class="btn primary sm" data-act="addTask">Add</button></div>
    <div class="segc">${seg}</div>
    <div class="cols"><div><div class="card flush">${list}</div></div>${d ? `<div>${side}</div>` : ''}</div></div>`;
}

function screenMoney(d) {
  const w = weekSpent(), pct = Math.min(100, w / 6000 * 100);
  const cats = {}; S.expenses.forEach(e => cats[e.cat] = (cats[e.cat] || 0) + e.amt);
  const rows = S.expenses.map(e => `<div class="trow"><div class="iconbox">${ic(e.cat === 'Transport' ? 'target' : 'wallet', 18)}</div><div class="grow"><div class="tt">${esc(e.title)}</div><div class="tm">${esc(e.cat)} · ${esc(e.pay)}</div></div><b>${inr(e.amt)}</b></div>`).join('');
  const pause = !S.pauseDone ? `<button class="card row" style="width:100%;text-align:left" data-act="open" data-arg="pause"><div class="iconbox">${ic('bag', 20)}</div><div class="grow"><div style="font-weight:600">Noise-cancelling headphones</div><div class="cap">${inr(4999)} · cooling off, ${hms(S.pauseLeft)} left</div></div>${chip('warn', 'Paused')}</button>` : '';
  return `<div class="pad">${backHead('Money', d)}${head('Money', 'This week', `<button class="btn primary sm" data-act="open" data-arg="add:expense">${ic('plus', 16)} Add expense</button>`)}
    <div class="cols"><div>
      <div class="card col g12"><div class="row between"><div><div class="cap">Spent this week</div><div class="big">${inr(w)}</div></div>${chip(pct > 85 ? 'warn' : 'ok', `${Math.round(pct)}% of ${inr(6000)}`)}</div><div class="bar-t"><i class="${pct > 85 ? 'warn' : 'ok'}" style="width:${pct}%"></i></div><div class="cap">Today ${inr(todayExp())} of ${inr(1000)}</div></div>
      <div class="card flush"><div style="padding:14px 16px 4px"><h3>Today</h3></div>${rows || '<div class="trow sub2">No expenses yet. Try “chai 20” in Quick add.</div>'}</div>
    </div><div>
      ${pause}
      <div class="card col g8"><h3>By category today</h3>${Object.entries(cats).map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${inr(v)}</b></div>`).join('') || '<span class="sub2 small">Nothing yet</span>'}</div>
      <div class="card col g8"><div class="row between"><h3>Weekend trip fund</h3><span class="cap">${inr(S.saved)} of ${inr(10000)}</span></div><div class="bar-t"><i class="ok" style="width:${Math.min(100, S.saved / 100)}%"></i></div><div class="cap">Pauses have kept ${inr(S.pauseSaved)} in your pocket this month.</div></div>
    </div></div></div>`;
}

function screenFocus(d) {
  const sessions = S.sessions.map(s => `<div class="trow"><div class="iconbox">${ic('timer', 18)}</div><div class="grow"><div class="tt">${esc(s.title)}</div><div class="tm">${esc(s.when)}</div></div><b>${s.min} min</b></div>`).join('');
  const thoughts = S.thoughts.length ? S.thoughts.map(t => `<div class="trow"><div class="iconbox">${ic('pencil', 16)}</div><div class="grow">${esc(t)}</div></div>`).join('') : '<div class="trow sub2 small">Thoughts you park during a session land here.</div>';
  return `<div class="pad">${backHead('Focus', d)}${head('Focus', `${focusLabel()} today`)}
    <div class="cols"><div>
      <div class="dark col g12"><div class="over">Start small</div><h2>Finish the pitch draft</h2><div class="dim small">Just 5 minutes. Then decide: stop, or keep going.</div>
        <div class="pills">${[5, 15, 25, 45].map(m => `<button class="pill sm ${S.dur === m ? 'on' : ''}" style="${S.dur === m ? 'background:#fff;color:#171717;border-color:#fff' : 'background:transparent;color:#fff;border-color:rgba(255,255,255,.4)'}" data-act="dur" data-arg="${m}">${m} min</button>`).join('')}</div>
        <button class="btn soft" data-act="start" data-arg="${S.dur}" style="background:#fff;color:#171717">${ic('play', 18)} Start ${S.dur} min</button></div>
      <div class="card flush"><div style="padding:14px 16px 4px"><h3>Recent sessions</h3></div>${sessions}</div>
    </div><div><div class="card flush"><div style="padding:14px 16px 4px"><h3>Parked thoughts</h3></div>${thoughts}</div>
      <div class="card row"><div class="iconbox">${ic('bell', 18)}</div><div class="small sub2">During a session, non-urgent reminders are held and delivered when you finish.</div></div></div></div></div>`;
}

function screenInsights(d) {
  const spark = a => `<div class="spark">${a.map(h => `<i style="height:${h * 3 + 3}px"></i>`).join('')}</div>`;
  const m = (l, v, tone, dl, a) => `<div class="card col g8"><span class="cap">${l}</span><span style="font-size:26px;font-weight:700">${v}</span>${spark(a)}${chip(tone, dl)}</div>`;
  const tot = Object.values(S.skip).reduce((a, b) => a + b, 0), mx = Math.max(...Object.values(S.skip));
  const reasons = Object.entries(S.skip).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="row"><span style="width:92px;font-size:13px">${esc(k)}</span><div class="bar-t grow"><i style="width:${v / mx * 100}%;${v === mx ? '' : 'background:var(--text2)'}"></i></div><span class="cap" style="width:16px;text-align:right">${v}</span></div>`).join('');
  return `<div class="pad">${head('Insights', '21 Dec so far', `<div class="segc" style="width:150px"><button class="on">Week</button><button data-act="toast" data-arg="Month view is part of the next release">Month</button></div>`)}
    <div class="grid4">${m('Tasks done', '78%', 'ok', '+6 pts', [4, 6, 5, 7, 6, 8, 7])}${m('Routines kept', '82%', '', 'steady', [6, 6, 7, 5, 7, 7, 8])}${m('Focus time', '11h 40m', 'ok', '+1h 10m', [3, 5, 4, 7, 6, 5, 8])}${m('Spent', inr(weekSpent()), weekSpent() >= 4800 ? 'warn' : 'ok', `${Math.round(weekSpent() / 60)}% of ${inr(6000)}`, [3, 6, 4, 4, 8, 5, 3])}</div>
    <div class="cols"><div><div class="card col g12"><div class="row between"><h3>Why you skip</h3><span class="cap">${tot} skips this week</span></div>${reasons}</div></div>
    <div><div class="card row" style="align-items:flex-start"><div class="iconbox">${ic('insights', 20)}</div><div class="col g4"><span class="over">Pattern</span><b style="font-weight:600">On days you slept under 6 hours, you finished 28% fewer tasks.</b><span class="cap">Based on 9 of 14 days. A pattern, not a cause.</span></div></div>
      ${btn('Start Weekly Reset', 'open', 'weekly', 'primary')}</div></div></div>`;
}

function screenSettings(d) {
  const r = (icn, t, s, right) => `<div class="trow"><div class="iconbox">${ic(icn, 18)}</div><div class="grow"><div class="tt">${t}</div>${s ? `<div class="tm">${s}</div>` : ''}</div>${right || ''}</div>`;
  return `<div class="pad">${head('Settings', 'RE:SET')}
    <div class="card row"><div class="iconbox" style="width:48px;height:48px;border-radius:50%">${ic('user', 22)}</div><div class="grow"><b>${esc(S.name)}</b><div class="cap">abish@example.com · private beta</div></div><button class="link" data-act="open" data-arg="signin">Sign out</button></div>
    <div class="cols"><div>
      <div class="card flush"><div style="padding:14px 16px 2px"><h3>Modules</h3></div>
        ${r('folder', 'Work module', 'Optional. Tasks with a clock, projects, time reports, attendance', sw(S.set.work, 'work'))}
        ${S.set.work ? `<button class="trow" style="width:100%" data-act="go" data-arg="worktasks"><div class="iconbox">${ic('tasks', 18)}</div><div class="grow"><div class="tt">Open Work</div><div class="tm">Switch it off any time. Your data stays.</div></div>${ic('chevron', 18)}</button>` : ''}</div>
      <div class="card flush"><div style="padding:14px 16px 2px"><h3>Routine</h3></div>
        ${r('moon', 'Bad Day Mode', 'Essentials only, streaks protected', sw(S.bad, 'bad'))}
        <button class="trow" style="width:100%" data-act="go" data-arg="notifset"><div class="iconbox">${ic('bell', 18)}</div><div class="grow"><div class="tt">Notifications</div><div class="tm">Reminder ladder, quiet hours, what to notify</div></div>${ic('chevron', 18)}</button></div>
      <div class="card flush"><div style="padding:14px 16px 2px"><h3>Rituals</h3></div>
        ${r('reset', 'Daily Reset', 'Every evening at 21:00', `<button class="link" data-act="open" data-arg="reset1">Try</button>`)}
        ${r('flag', 'Weekly Reset', 'Sunday at 18:00', `<button class="link" data-act="open" data-arg="weekly">Try</button>`)}
        ${r('inbox', 'Fresh Start', 'Shown after several quiet days', `<button class="link" data-act="open" data-arg="fresh">Preview</button>`)}</div>
    </div><div>
      <div class="card flush"><div style="padding:14px 16px 2px"><h3>Privacy and data</h3></div>
        ${r('lock', 'App lock', 'Biometrics or device PIN', sw(S.set.lock, 'lock'))}
        ${r('cloud', 'Sync', S.set.sync ? 'Synced across your devices' : 'Local only. Works fully offline', sw(S.set.sync, 'sync'))}
        ${r('download', 'Export my data', 'JSON or CSV', `<button class="link" data-act="toast" data-arg="Export saved to Downloads">Export</button>`)}</div>
      <div class="card cap">No AI features. Your data stays on this device unless you turn on sync. Version 0.1 · private beta.</div>
    </div></div></div>`;
}

/* ============ OVERLAYS ============ */
function guessExpense(text) {
  const m = text.trim().match(/^(.+?)\s+(\d+(?:\.\d+)?)\s*(cash|upi|card)?$/i);
  if (!m) return null;
  const title = m[1].trim(), l = title.toLowerCase();
  const cat = /chai|tea|coffee|lunch|dinner|snack|biryani|juice/.test(l) ? 'Food and drink' : /auto|uber|ola|bus|metro|cab|fuel/.test(l) ? 'Transport' : /grocer|veg|milk|fruit/.test(l) ? 'Groceries' : 'Other';
  return { title: title[0].toUpperCase() + title.slice(1), amt: +m[2], pay: m[3] ? m[3].toUpperCase().replace('UPI', 'UPI').replace('CASH', 'Cash').replace('CARD', 'Card') : 'Cash', cat };
}
function parsedAdd() {
  const t = S.add.text.trim(), ex = guessExpense(t);
  let type = S.add.type || (ex ? 'expense' : /^(drank|water|glass)/i.test(t) ? 'water' : t ? 'task' : 'expense');
  return { type, ex, text: t };
}
const ADD_TYPES = [['expense', 'wallet', 'Expense'], ['task', 'today', 'Task'], ['water', 'droplet', 'Water'], ['activity', 'timer', 'Activity'], ['reading', 'book', 'Reading'], ['note', 'pencil', 'Inbox note']];
function addParsedHtml() {
  const p = parsedAdd();
  const label = { expense: 'Looks like an expense', task: 'Looks like a task', water: 'Looks like water', activity: 'Log an activity', reading: 'Log reading', note: 'Save to inbox' }[p.type];
  let chips = '';
  if (p.type === 'expense' && p.ex) chips = chip('ok', inr(p.ex.amt)) + chip('', p.ex.cat) + chip('', p.ex.pay) + chip('', 'Today');
  else if (p.type === 'task' && p.text) chips = chip('', 'Today') + chip('', 'Inbox');
  else if (p.type === 'expense') chips = '<span class="cap">Type something like “auto 150 cash”</span>';
  const saveLabel = { expense: 'Save expense', task: 'Save task', water: 'Add a glass', activity: 'Save activity', reading: 'Save reading', note: 'Save note' }[p.type];
  return { head: `<div class="over">${label}</div><div class="pills">${chips}</div>`, save: saveLabel, ok: p.type === 'water' || !!p.text };
}
function ovAdd(d) {
  const p = parsedAdd(), a = addParsedHtml();
  const tiles = ADD_TYPES.map(([k, i, l]) => `<button class="tile ${p.type === k ? 'on' : ''}" data-act="addType" data-arg="${k}">${ic(i, 22, 1.9)}${l}</button>`).join('');
  return { m: 'sheet', d: 'modal', w: 520, html: `<div class="handle only-m"></div>
    <div class="row between"><h2>Quick add</h2><button class="icon-btn ghost" data-act="close" aria-label="Close">${ic('x', 22)}</button></div>
    <input class="field" id="addText" style="font-size:20px;font-weight:600;border-color:var(--accent)" value="${esc(S.add.text)}" placeholder="chai 20" data-enter="saveAdd" autocomplete="off" aria-label="Quick add text">
    <div class="cap" style="margin-top:-8px">Try “auto 150 cash”, “groceries 840 upi” or “call mom tomorrow”</div>
    <div class="col g8" id="addParsed">${a.head}</div>
    <div class="grid3">${tiles}</div>
    <button class="btn primary" id="addSave" data-act="saveAdd" ${a.ok ? '' : 'disabled'}>${a.save}</button>` };
}
function ovSkip(d) {
  const t = S.tasks.find(x => x.id == S.ov.arg) || S.tasks.find(x => x.title === 'Evening walk');
  const rs = ['Tired', 'Busy', 'Forgot', 'Not in the mood', 'Unwell', 'Plans changed', 'Other'];
  return { m: 'sheet', d: 'modal', w: 500, html: `<div class="handle only-m"></div>
    <div class="col g4"><div class="over">${esc(t.title)} · ${esc(t.meta.split('·').pop().trim())}</div><h1>What got in the way?</h1><div class="sub2">One tap. Your weekly review uses this to find what to change.</div></div>
    <div class="pills">${rs.map(r => `<button class="pill ${S.skipSel === r ? 'on' : ''}" data-act="reason" data-arg="${r}">${r}</button>`).join('')}</div>
    <div class="attn ok"><span>${ic('clock', 20)}</span><div><div class="title">Try the 5-minute version</div><div class="small">A short walk still counts and keeps your routine alive.</div></div></div>
    ${btn('Do the 5-minute version', 'shortVersion', t.id)}${btn('Skip today', 'skipToday', t.id, 'secondary')}` };
}
function ovLock(d) {
  const n1 = `<div class="notif"><div class="nh"><span class="appic">${ic('target', 13, 2.4)}</span><span class="grow">RE:SET</span><span>10 min ago</span></div><b>Evening walk</b><span class="small sub2">Time to move. 45 minutes planned.</span></div>`;
  const n2 = `<div class="notif"><div class="nh"><span class="appic">${ic('target', 13, 2.4)}</span><span class="grow">RE:SET</span><span>now</span></div><b>Evening walk</b><span class="small sub2">Still on for this? Do it, shrink it to 5 minutes, or tell us why not.</span>
    <div class="nact"><button class="p" data-act="lockDone">Done</button><button data-act="lockShrink">Shrink</button><button data-act="lockSnooze">Snooze 10</button><button data-act="lockSkip">Skip</button></div></div>`;
  if (d) return { d: 'toast', html: n2 };
  return { m: 'lockfull', html: `<div class="col g12" style="padding:28px 16px 32px;flex:1">
    <div class="small center" style="opacity:.75;font-weight:500;margin-top:28px">Monday 21 December</div><div class="lockt">17:40</div><div style="height:24px"></div>
    <div class="col g8"><div class="over" style="color:rgba(255,255,255,.6)">17:30 · First reminder</div>${n1}</div>
    <div class="col g8"><div class="over" style="color:rgba(255,255,255,.6)">17:40 · Follow-up (+10 min)</div>${n2}</div>
    <div class="spacer"></div><div class="cap center" style="color:rgba(255,255,255,.6)">Next: 18:00 marks it missed. Maximum 3 notifications per activity.</div>
    <button class="link" style="color:#fff;text-align:center" data-act="close">Back to the app</button></div>` };
}
function ovReset1(d) {
  const done = doneCount(), miss = missedList().length, lo = leftovers();
  const chs = ['Tomorrow', 'Reschedule', 'Park', 'Drop'];
  const left = lo.length ? lo.map(t => `<div class="card col g8"><b style="font-weight:600">${esc(t.title)}</b><div class="segc">${chs.map(c => `<button class="${(S.leftChoice[t.id] || 'Tomorrow') === c ? 'on' : ''}" data-act="leftover" data-arg="${t.id}|${c}">${c}</button>`).join('')}</div></div>`).join('') : '<div class="card sub2 small">Nothing left open. Nicely done.</div>';
  const meter = (l, v, p, cls) => `<div class="col g4"><div class="row between small"><span class="sub2">${l}</span><span>${v}</span></div><div class="bar-t"><i class="${cls}" style="width:${p}%"></i></div></div>`;
  return { m: 'full', d: 'modal', w: 560, html: `<div class="topbar"><button class="icon-btn ghost" data-act="close" aria-label="Close">${ic('x', 24)}</button><span>Daily Reset</span></div>
    <div class="prog"><i class="on"></i><i></i></div>
    <div class="col g4"><h1>How did today go?</h1><div class="sub2">Monday 21 December · about 2 minutes</div></div>
    <div class="card col g16"><div class="grid3" style="text-align:center"><div><div class="big" style="color:var(--ok)">${done}</div><div class="cap">Done</div></div><div><div class="big" style="color:var(--text2)">${S.skipped}</div><div class="cap">Skipped</div></div><div><div class="big" style="color:var(--bad)">${miss}</div><div class="cap">Missed</div></div></div><div class="hr"></div>
      ${meter('Focus', `${focusLabel()} of 3h planned`, Math.min(100, S.focusMin / 180 * 100), '')}${meter('Spent', `${inr(todayExp())} of ₹1,000`, Math.min(100, todayExp() / 10), 'ok')}</div>
    <div class="col g8"><div class="over">Still open · ${lo.length}</div><div class="leftover">${left}</div></div>
    <div class="spacer"></div>${btn('Next · Set up tomorrow', 'resetNext')}` };
}
function ovReset2(d) {
  const en = [1, 2, 3, 4, 5].map(n => `<button class="pill" style="flex:1;border-radius:12px;${S.energy === n ? 'background:var(--accent);color:#fff;border-color:var(--accent)' : ''}" data-act="energy" data-arg="${n}">${n}</button>`).join('');
  const pri = S.tomorrow.map((t, i) => `<div class="row"><span class="num ${t ? '' : 'ph'}">${i + 1}</span><input class="field" style="padding:10px 12px" data-input="tmr" data-idx="${i}" value="${esc(t)}" placeholder="Add a priority" aria-label="Priority ${i + 1}"></div>`).join('');
  return { m: 'full', d: 'modal', w: 560, html: `<div class="topbar"><button class="icon-btn ghost" data-act="resetBack" aria-label="Back">${ic('back', 24)}</button><span>Daily Reset</span></div>
    <div class="prog"><i class="on"></i><i class="on"></i></div>
    <div class="col g4"><h1>Set up tomorrow</h1><div class="sub2">Choose three priorities and your first move.</div></div>
    <div class="card col g12"><div class="over">Today's win</div><textarea class="field" data-input="win" aria-label="Today's win" placeholder="One thing that went well">${esc(S.win)}</textarea><div class="hr"></div><div class="over">Energy today</div><div class="row g8">${en}</div><div class="row between cap"><span>Low</span><span>High</span></div></div>
    <div class="card col g12"><div class="over">Tomorrow's Big 3</div>${pri}</div>
    <div class="attn ok"><span>${ic('play', 18, 2.2)}</span><div><div class="over" style="color:var(--ok)">Your first move</div><div style="font-weight:600">Open the pitch doc and write the intro (5 min)</div></div></div>
    <div class="spacer"></div>${btn('Close the day', 'closeDay')}<div class="cap center">Open items move to Parked or tomorrow. Nothing is deleted.</div>` };
}
function ovResetDone(d) {
  return { m: 'full', d: 'modal', w: 480, html: `<div class="col center g16" style="padding:40px 0 10px"><div class="mark"><i>${ic('check', 30, 2.4)}</i></div>
    <h1>Day closed</h1><div class="sub2">Your plan for tomorrow is set and your streak is safe. Rest well.</div>
    <div class="card" style="width:100%;text-align:left">${S.tomorrow.filter(Boolean).map((t, i) => `<div class="row" style="padding:6px 0"><span class="num">${i + 1}</span><span>${esc(t)}</span></div>`).join('')}</div></div>
    <div class="spacer"></div>${btn('Back to Home', 'close')}` };
}
function ovWeekly(d) {
  const [tr, tn] = topReason();
  const tip = { Tired: 'Evening routines are skipped most when you are tired.', Busy: 'Busy days squeeze the long tasks first.', Forgot: 'Forgotten items usually have no fixed time.' }[tr] || 'This reason came up most often.';
  const ch = [['Shrink the walk to 20 min', 'shrink'], ['Move it to the morning', 'morning'], ['Keep it as it is', 'keep']];
  const goals = ['Focus and work', 'Money', 'Health and energy', 'Study and reading', 'Sleep and routine'];
  return { m: 'full', d: 'modal', w: 600, html: `<div class="topbar"><button class="icon-btn ghost" data-act="close" aria-label="Close">${ic('x', 24)}</button><span>Weekly Reset</span></div>
    <div class="col g4"><h1>Your week in short</h1><div class="sub2">14 to 21 December</div></div>
    <div class="grid3"><div class="card col g4"><span class="cap">Tasks done</span><b style="font-size:22px">78%</b>${chip('ok', '+6 pts')}</div><div class="card col g4"><span class="cap">Routines kept</span><b style="font-size:22px">82%</b>${chip('', 'steady')}</div><div class="card col g4"><span class="cap">Focus</span><b style="font-size:22px">11h 40m</b>${chip('ok', '+1h 10m')}</div></div>
    <div class="card row" style="align-items:flex-start"><div class="iconbox">${ic('bulb', 20)}</div><div class="col g4"><span class="over">Biggest blocker</span><b style="font-weight:600">${esc(tr)} · ${tn} skips</b><span class="small sub2">${tip}</span></div></div>
    <div class="col g8"><div class="over">One change for next week</div>${ch.map(([l, k]) => `<button class="opt ${S.weekly.change === k ? 'on' : ''}" data-act="weeklyChange" data-arg="${k}"><span class="dotr">${S.weekly.change === k ? ic('check', 12, 3.5) : ''}</span>${l}</button>`).join('')}</div>
    <div class="col g8"><div class="over">Next week's focus · pick up to 3</div><div class="pills">${goals.map(g => `<button class="pill sm ${S.weekly.goals.includes(g) ? 'on' : ''}" data-act="weeklyGoal" data-arg="${g}">${g}</button>`).join('')}</div></div>
    <div class="spacer"></div>${btn('Finish Weekly Reset', 'finishWeekly')}` };
}
function ovFresh(d) {
  const rows = [['inbox', `${S.tasks.filter(t => !t.done && !t.parked).length} open tasks move to Parked`, 'Kept for later. Nothing is deleted.'], ['flag', 'A new streak begins', 'Your full history stays safe.'], ['target', 'Pick the 1 to 3 habits that matter', 'Everything else can wait.'], ['reset', 'Targets start at 50%', 'Then 75% next week, then 100%.']];
  return { m: 'full', d: 'modal', w: 520, html: `<div class="topbar"><button class="icon-btn ghost" data-act="close" aria-label="Close">${ic('x', 24)}</button><span></span></div>
    <div class="col center g16"><div class="mark"><i>${ic('reset', 30)}</i></div><h1>Welcome back. Let's make today easy.</h1><div class="sub2">It's been 4 days. Nothing is lost and nothing is judged. Here's how we restart.</div></div>
    <div class="card flush">${rows.map(([i, t, s]) => `<div class="trow"><div class="iconbox">${ic(i, 20, 1.9)}</div><div><div class="tt">${t}</div><div class="tm">${s}</div></div></div>`).join('')}</div>
    <div class="spacer"></div>${btn('Start fresh', 'startFresh')}${btn('Not now', 'close', undefined, 'secondary')}` };
}
function ovSession(d) {
  const s = S.session, C = 2 * Math.PI * 120, frac = s.left / s.total;
  return { m: 'full', d: 'modal', w: 560, html: `<div class="topbar"><button class="icon-btn ghost" data-act="finishSession" aria-label="End session">${ic('x', 24)}</button><span>Focus session</span></div>
    <div class="col center g4"><div class="over">Focusing on</div><h2>${esc(s.task)}</h2>${chip('', `Just start · ${Math.round(s.total / 60)} minutes`)}</div>
    <div class="ring"><svg viewBox="0 0 264 264" width="264" height="264"><circle cx="132" cy="132" r="120" fill="none" stroke="var(--border)" stroke-width="12"/><circle id="ringArc" cx="132" cy="132" r="120" fill="none" stroke="var(--accent)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - frac)}"/></svg>
      <div class="tm"><b id="tm">${mmss(s.left)}</b><span class="sub2">${s.ended ? 'Time is up' : `of ${mmss(s.total)}`}</span></div></div>
    <div class="center sub2" id="sNote">${s.ended ? 'Nice work. Stop here, or keep going.' : 'When the timer ends, you decide: stop, or keep going.'}</div>
    ${s.ended ? `<div class="row g12">${btn('Keep going · 5 more', 'moreSession', undefined, 'secondary')}${btn('Finish', 'finishSession')}</div>` :
      `<div class="row g12"><button class="icon-btn" style="width:56px;height:56px" data-act="pauseSession" aria-label="${s.running ? 'Pause' : 'Resume'}">${ic(s.running ? 'pause' : 'play', 22)}</button>${btn('Finish session', 'finishSession')}</div>`}
    <div class="row g8"><input class="field" id="parkText" data-enter="park" placeholder="Park a thought for later" aria-label="Park a thought"><button class="icon-btn" data-act="park" aria-label="Park thought">${ic('pencil', 20)}</button></div>
    <div class="cap center">${S.thoughts.length ? `${S.thoughts.length} thought${S.thoughts.length > 1 ? 's' : ''} parked · ` : ''}Reminders are held, urgent ones still come through. <button class="link" data-act="skipAhead">Skip ahead 1 min (demo)</button></div>
    <div class="spacer"></div>` };
}
function ovPause(d) {
  const left = S.pauseLeft, ended = left <= 0;
  const tags = ['Need', 'Want', 'Impulse'].map(t => `<button class="pill sm ${S.pauseTag === t ? 'on' : ''}" data-act="pauseTag" data-arg="${t}">${t}</button>`).join('');
  return { m: 'full', d: 'modal', w: 560, html: `<div class="topbar"><button class="icon-btn ghost" data-act="close" aria-label="Back">${ic('back', 24)}</button><span>Purchase Pause</span></div>
    <div class="card col g12"><div class="row"><div class="iconbox" style="width:48px;height:48px">${ic('bag', 22, 1.9)}</div><div class="grow"><b style="font-weight:600">Noise-cancelling headphones</b><div class="cap">Paused today, 9:15 AM</div></div><b style="font-size:17px">${inr(4999)}</b></div><div class="hr"></div><div class="row"><span class="small sub2">This is a</span>${tags}</div></div>
    <div class="dark col g8"><div class="over">${ended ? 'Cooling off complete' : 'Cooling off'}</div><h1 id="pl">${ended ? 'You can decide now' : hms(left) + ' left'}</h1><div class="bar-t" style="background:rgba(255,255,255,.2)"><i id="plbar" style="background:#fff;width:${Math.min(100, (1 - left / 86400) * 100)}%"></i></div><div class="small dim">We'll remind you tomorrow at 9:15 AM to decide.</div></div>
    <div class="card flush"><div style="padding:14px 16px 4px"><h3>Ask yourself</h3></div>
      <div class="trow between"><span class="grow">Still want it tomorrow?</span>${chip('', ended ? 'Yes' : 'Not answered')}</div>
      <div class="trow"><span class="grow">Is it in budget?</span>${chip('warn', '82% of wants')}</div>
      <div class="trow"><span class="grow">What would I give up?</span>${chip('', 'Weekend trip fund')}</div>
      <div style="padding:12px 16px" class="col g8"><div class="bar-t"><i style="width:32%"></i><i class="warn" style="left:32%;width:50%;border-radius:0"></i></div><div class="cap">Wants budget ${inr(10000)}: ${inr(3200)} used, ${inr(8199)} if you buy.</div></div></div>
    <div class="spacer"></div><div class="small center" style="color:var(--ok)">Pauses saved you ${inr(S.pauseSaved)} this month</div>
    ${btn(`Skip it · keep ${inr(4999)}`, 'skipBuy')}${btn('Move to savings goal', 'moveSave', undefined, 'secondary')}
    <button class="btn soft" data-act="stillWant" ${ended ? '' : 'disabled'}>${ended ? 'I still want it' : 'I still want it (after cooling off)'}</button>
    ${ended ? '' : '<div class="cap center"><button class="link" data-act="skipTimer">Skip the timer (demo)</button></div>'}` };
}
function ovOnboarding(d) {
  const gs = [['target', 'Focus and work', 'Tasks, deep work'], ['wallet', 'Money', 'Spending, budgets'], ['droplet', 'Health and energy', 'Water, movement, meals'], ['book', 'Study and reading', 'Sessions, progress'], ['moon', 'Sleep and routine', 'Bedtime, wake-up'], ['arrow', 'Just get started', 'Three simple basics']];
  const cards = gs.map(([i, t, s]) => { const on = S.goals.includes(t); return `<button class="opt goal ${on ? 'on' : ''}" data-act="goal" data-arg="${t}">${on ? `<span class="tick">${ic('check', 12, 3.5)}</span>` : ''}<div class="iconbox">${ic(i === 'arrow' ? 'play' : i, 20)}</div><b style="font-weight:600">${t}</b><span class="cap">${s}</span></button>`; }).join('');
  return { m: 'full', d: 'page', html: `<div class="${d ? 'pagecard card' : 'col g16'}" style="${d ? 'width:620px' : ''}"><div class="prog"><i class="on"></i><i></i><i></i></div><div class="over">Step 1 of 3</div>
    <div class="col g4"><h1>What do you want to fix first?</h1><div class="sub2">Pick up to three. We'll switch on only what you need, and you can add the rest later.</div></div>
    <div class="grid2">${cards}</div><div class="cap center">${S.goals.length} of 3 selected</div>${btn('Continue', 'finishOnboarding')}<button class="link center" style="text-align:center" data-act="finishOnboarding">Skip for now</button></div>` };
}
function ovSignin(d) {
  return { m: 'full', d: 'page', html: `<div class="${d ? 'pagecard card' : 'col g16'}" style="${d ? '' : 'padding-top:40px'}"><div class="col center g8"><div class="mark" style="width:72px;height:72px"><i style="width:48px;height:48px">${ic('target', 24)}</i></div><h1>RE:SET</h1><div class="sub2">Take control. Stay consistent.</div></div>
    <div class="col g12"><input class="field" type="email" placeholder="Email" aria-label="Email" value="abish@example.com"><input class="field" type="password" placeholder="Password" aria-label="Password" value="prototype"></div>
    ${btn('Sign in', 'signin')}<div class="cap center">or</div>${btn('<b style="font-weight:700">G</b> Continue with Google', 'signin', undefined, 'secondary')}
    <div class="cap center">New here? <button class="link" data-act="signin">Create an account</button></div><div class="cap center">Prototype only: no real sign-in happens.</div></div>` };
}
const OVERLAYS = { add: ovAdd, skip: ovSkip, lock: ovLock, reset1: ovReset1, reset2: ovReset2, resetDone: ovResetDone, weekly: ovWeekly, fresh: ovFresh, session: ovSession, pause: ovPause, onboarding: ovOnboarding, signin: ovSignin };
/* ============ NOTIFICATIONS ============ */
const unreadCount = () => S.notifs.filter(n => n.unread).length;
const N_ICON = { reminder: 'bell', missed: 'alert', pause: 'bag', reset: 'reset', weekly: 'flag', task: 'tasks' };
function screenNotifs(d) {
  const groups = ['Today', 'Yesterday', 'Earlier'];
  const list = groups.map(g => {
    const items = S.notifs.filter(n => n.day === g); if (!items.length) return '';
    return `<div class="col g8"><div class="over">${g}</div><div class="card flush">${items.map(n => `<button class="trow nrow" style="width:100%" data-act="notif" data-arg="${n.id}">
      <div class="iconbox" style="${n.type === 'missed' ? 'background:var(--warn-soft);color:var(--warn-text)' : ''}">${ic(N_ICON[n.type] || 'bell', 18)}</div>
      <div class="grow"><div class="tt" style="${n.unread ? 'font-weight:600' : ''}">${esc(n.title)}</div><div class="tm" style="white-space:normal">${esc(n.body)}</div></div>
      <div class="col g4" style="align-items:flex-end"><span class="tmeta">${n.when}</span>${n.unread ? '<span class="udot"></span>' : ''}</div></button>`).join('')}</div></div>`;
  }).join('');
  const quiet = S.nset.quiet ? `<div class="card row">${ic('moon', 18)}<div class="small sub2 grow">Quiet hours are on (${S.nset.from} to ${S.nset.to}). Reminders wait until morning.</div></div>` : '';
  return `<div class="pad">${backHead('Notifications', d)}${head('Notifications', `${unreadCount()} unread`, `<button class="link" data-act="markAll">Mark all read</button><button class="icon-btn" data-act="go" data-arg="notifset" aria-label="Notification settings">${ic('settings', 18)}</button>`)}
    ${list || '<div class="card sub2">You are all caught up.</div>'}${quiet}</div>`;
}
function screenNotifSettings(d) {
  const n = S.nset;
  const r = (icn, t, s, right) => `<div class="trow"><div class="iconbox">${ic(icn, 18)}</div><div class="grow"><div class="tt">${t}</div>${s ? `<div class="tm" style="white-space:normal">${s}</div>` : ''}</div>${right || ''}</div>`;
  const nt = (k) => sw(n[k], 'n:' + k);
  const step = (t, s, on) => `<div class="row" style="align-items:flex-start"><span class="num ${on ? '' : 'ph'}">${t}</span><div><div style="font-weight:600">${s[0]}</div><div class="cap">${s[1]}</div></div></div>`;
  const ladder = `<div class="card col g12"><div class="row between"><h3>Reminder ladder</h3>${nt('escalation')}</div>
    <div class="cap">Neutral wording, never guilt. Each activity gets at most ${n.max} notifications.</div>
    <div class="col g12" style="opacity:${n.escalation ? 1 : .45}">${step('1', ['Reminder', 'At the planned time'], 1)}${step('2', ['Follow-up', '+10 min · Done, Shrink, Snooze, Skip'], 1)}${step('3', ['Last nudge', '+30 min · offers the 2-minute version'], 1)}${step('4', ['Marked missed', 'Quietly, with a one-tap “why?” for your review'], 0)}</div>
    <div class="row between"><span class="small">Max per activity</span><div class="segc" style="width:150px">${[1, 2, 3].map(m => `<button class="${n.max === m ? 'on' : ''}" data-act="maxN" data-arg="${m}">${m}</button>`).join('')}</div></div></div>`;
  return `<div class="pad">${backHead('Notification settings', d).replace('data-arg="home"', 'data-arg="notifications"')}${head('Notification settings', 'Reminders and rituals', `<button class="btn primary sm" data-act="open" data-arg="lock">Send test reminder</button>`)}
    <div class="cols"><div>
      <div class="card flush"><div class="trow"><div class="iconbox">${ic('bell', 18)}</div><div class="grow"><div class="tt" style="font-weight:600">Allow notifications</div><div class="tm">${n.all ? 'On, this device only' : 'Off. You will still see everything in the app.'}</div></div>${nt('all')}</div></div>
      <div class="card flush" style="opacity:${n.all ? 1 : .5}"><div style="padding:14px 16px 2px"><h3>What to notify me about</h3></div>
        ${r('bell', 'Task and routine reminders', 'At the planned time', nt('reminders'))}
        ${r('alert', 'Missed items', 'One quiet summary, not a pile of alerts', nt('missed'))}
        ${r('reset', 'Daily Reset', 'Evening at 21:00', nt('ritual'))}
        ${r('flag', 'Weekly Reset', 'Sunday at 18:00', nt('weekly'))}
        ${r('bag', 'Purchase Pause', 'When the cooling-off ends', nt('purchase'))}</div>
    </div><div>
      ${ladder}
      <div class="card flush"><div style="padding:14px 16px 2px"><h3>Calm</h3></div>
        ${r('moon', 'Quiet hours', `${n.from} to ${n.to}. Held until morning`, nt('quiet'))}
        ${r('timer', 'Hold during focus', 'Urgent ones still come through', nt('hold'))}
        ${r('bell', 'Sound and haptics', 'Soft chime, gentle vibration', nt('haptic'))}</div>
    </div></div></div>`;
}
const TABS = { notifications: screenNotifs, notifset: screenNotifSettings, home: screenHome, today: screenToday, tasks: screenTasks, money: screenMoney, focus: screenFocus, insights: screenInsights, settings: screenSettings };
