import { addDays, clockLabel, dayLabel, formatDuration, localDay, monthLabel, planVsTracked, shiftMonth, weekStart, workMonth, workWeek } from '@reset/core';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Chip, Icon, NumberField, Overline, Pills } from '../../components/ui';
import { useStore } from '../../data/store';
import { color, font, radius, space } from '../../theme';
import { spent } from './TasksTab';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** A week by day or a month by week: planned against actual, by project and task, and the stretches that were kept. */
export function TimeTab() {
  const store = useStore();
  const [span, setSpan] = useState<'week' | 'month'>('week');
  const [back, setBack] = useState(0); // Weeks or months before this one.
  const [open, setOpen] = useState<string | null>(null);
  const [forTask, setForTask] = useState('');
  const [minutes, setMinutes] = useState<number | null>(null);

  const byMonth = span === 'month';
  const month = shiftMonth(store.today.slice(0, 7), byMonth ? -back : 0);
  const monthly = byMonth ? workMonth(store.workEntries, store.tasks, store.projects, month, store.workRun, new Date()) : null;
  const period = monthly ?? workWeek(store.workEntries, store.tasks, store.projects, addDays(weekStart(store.today), -7 * back), store.workRun, new Date());
  const plan = planVsTracked(period, store.tasks);
  // A month has too many days for a bar each, so it shows its weeks.
  const bars = monthly
    ? monthly.weeks.map((w) => ({
      key: w.from, seconds: w.seconds, now: w.from <= store.today && store.today <= w.to,
      label: `${Number(w.from.slice(8))}–${Number(w.to.slice(8))}`,
    }))
    : period.days.map((d, i) => ({ key: d.day, seconds: d.seconds, now: d.day === store.today, label: DAYS[i]! }));
  const most = Math.max(1, ...bars.map((b) => b.seconds));
  const unit = byMonth ? 'Month' : 'Week';
  const heading = byMonth
    ? back === 0 ? 'This month' : monthLabel(month)
    : back === 0 ? 'This week' : back === 1 ? 'Last week' : `${back} weeks ago`;
  const openTasks = [...store.lists.today, ...store.lists.tomorrow];
  const recent = store.workEntries.filter((e) => { const d = localDay(new Date(e.startedAt)); return d >= period.from && d <= period.to; }).reverse().slice(0, 12);
  const title = (id: string, fallback: string) => store.tasks.find((t) => t.id === id)?.title ?? fallback;
  const estimate = (id: string | null) => store.tasks.find((t) => t.id === id)?.estimateMin ?? null;
  const share = plan.plannedMin ? Math.round((plan.trackedSec / 60 / plan.plannedMin) * 100) : 0;

  return (
    <>
      <Pills label="Time by" value={span} onChange={(v) => { setSpan(v); setBack(0); setOpen(null); }} options={[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />
      <Card style={{ gap: space.md }}>
        <View style={s.line}>
          <Pressable onPress={() => setBack(back + 1)} accessibilityRole="button" accessibilityLabel={`${unit} before`} style={s.go}><Icon name="chevron-left" size={18} /></Pressable>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Overline>{heading}</Overline>
            <Text style={s.total} accessibilityLabel={`Tracked ${spent(period.total)}`}>{spent(period.total)}</Text>
          </View>
          <Pressable onPress={() => setBack(back - 1)} disabled={back === 0} accessibilityRole="button" accessibilityLabel={`${unit} after`} style={[s.go, back === 0 && { opacity: 0.3 }]}><Icon name="chevron-right" size={18} /></Pressable>
        </View>
        <View style={s.bars}>
          {bars.map((b) => (
            <View key={b.key} style={s.barCol} accessible accessibilityLabel={`${b.label} ${spent(b.seconds)}`}>
              <Text style={s.tiny}>{b.seconds >= 60 ? spent(b.seconds) : ' '}</Text>
              <View style={s.track}><View style={[s.bar, { height: `${Math.round((b.seconds / most) * 100)}%` }]} /></View>
              <Text style={[s.small, b.now && { color: color.text, fontWeight: '700' }]}>{b.label}</Text>
            </View>
          ))}
        </View>
        {plan.plannedMin ? (
          <View style={{ gap: space.xs }}>
            <Overline>Planned and actual</Overline>
            <View style={s.line}>
              <Text style={[s.body, { flex: 1 }]}>{formatDuration(plan.plannedMin)} planned for {plan.tasks} {plan.tasks === 1 ? 'task' : 'tasks'}, {spent(plan.trackedSec)} tracked on {plan.tasks === 1 ? 'it' : 'them'}</Text>
              <Chip label={`${share}%`} tone={share >= 80 ? 'ok' : 'warn'} />
            </View>
            {share < 80 ? <Text style={s.small}>Less than planned so far. That is information, not a verdict.</Text> : null}
          </View>
        ) : <Text style={s.small}>Give tasks a planned time to compare it with the time you track.</Text>}
      </Card>

      {period.projects.length ? (
        <Card style={{ gap: space.sm }}>
          <Overline>By project</Overline>
          {period.projects.map((p) => {
            const key = p.id ?? 'none';
            const shown = open === key;
            return (
              <View key={key} style={{ gap: space.xs }}>
                <Pressable onPress={() => setOpen(shown ? null : key)} accessibilityRole="button" accessibilityState={{ expanded: shown }} aria-expanded={shown} accessibilityLabel={`${p.name}, ${spent(p.seconds)}. ${shown ? 'Hide' : 'Show'} tasks`} style={s.line}>
                  <Icon name={shown ? 'chevron-down' : 'chevron-right'} size={16} tint={color.text2} />
                  <Text style={[s.body, { flex: 1 }]} numberOfLines={1}>{p.name}</Text>
                  <Text style={s.body}>{spent(p.seconds)}</Text>
                </Pressable>
                {shown ? period.tasks.filter((t) => (t.projectId ?? null) === p.id).map((t) => (
                  <View key={t.id} style={[s.line, s.inner]}>
                    <Text style={[s.small, { flex: 1 }]} numberOfLines={1}>{t.name}</Text>
                    <Text style={s.small}>{spent(t.seconds)}</Text>
                  </View>
                )) : null}
              </View>
            );
          })}
          <Overline>By task</Overline>
          {period.tasks.map((t) => (
            <View key={t.id} style={s.line}>
              <Text style={[s.body, { flex: 1 }]} numberOfLines={1}>{t.name}</Text>
              <Text style={s.body}>{spent(t.seconds)}{estimate(t.id) ? ` of ${formatDuration(estimate(t.id)!)}` : ''}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      {recent.length ? (
        <Card style={{ gap: space.sm }}>
          <Overline>Recorded</Overline>
          {recent.map((e) => (
            <View key={e.id} style={s.line}>
              <View style={{ flex: 1 }}>
                <Text style={s.body} numberOfLines={1}>{title(e.taskId, e.title)}</Text>
                <Text style={s.small}>{dayLabel(localDay(new Date(e.startedAt)), store.today)} {clockLabel(e.startedAt)} · {spent(e.seconds)}</Text>
              </View>
              <Pressable onPress={() => void store.removeWorkEntry(e.id)} accessibilityRole="button" accessibilityLabel={`Remove time on ${title(e.taskId, e.title)} at ${clockLabel(e.startedAt)}`} style={s.go}>
                <Icon name="x" size={18} tint={color.text2} />
              </Pressable>
            </View>
          ))}
        </Card>
      ) : null}

      {openTasks.length ? (
        <Card style={{ gap: space.sm }}>
          <Overline>Forgot to start it?</Overline>
          <Pills label="Task" value={forTask} options={openTasks.map((t) => ({ value: t.id, label: t.title }))} onChange={setForTask} />
          <NumberField label="Minutes worked, up to now" value={minutes} unit="min" min={1} max={960} onSave={setMinutes} />
          <Button kind="soft" label="Add this time" disabled={!forTask || !minutes} onPress={() => { void store.addWorkTime(forTask, minutes!); setMinutes(null); setForTask(''); }} />
        </Card>
      ) : null}
    </>
  );
}

const s = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 36 },
  inner: { paddingLeft: space.xl, minHeight: 28 },
  body: { fontSize: font.body, color: color.text },
  small: { fontSize: font.small, color: color.text2 },
  tiny: { fontSize: 10, color: color.text2 },
  total: { fontSize: font.title, fontWeight: '700', color: color.text },
  go: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
  bars: { flexDirection: 'row', gap: space.sm },
  barCol: { flex: 1, alignItems: 'center', gap: space.xs },
  track: { height: 80, width: '100%', backgroundColor: color.muted, borderRadius: 6, justifyContent: 'flex-end', overflow: 'hidden' },
  bar: { width: '100%', backgroundColor: color.accent, borderRadius: 6 },
});
