import {
  habitsKept,
  PATTERN_DAYS, addDays, areaSummaries, blockerTip, buildInsights, focusLabel, inr, modeLabel, monthDetail, oneThing, periodDelta, readLog,
  type AreaId, type InsightPeriod,
} from '@reset/core';
import type { DayRecord } from '@reset/core';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Columns, useContentWidth } from '../components/Columns';
import { Button, Card, Chip, Icon, Overline, ScreenTitle } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

/** Bars, one per day. Heights are relative to the busiest day, so an all-zero run stays flat. */
function Spark({ values, label }: { values: number[]; label: string }) {
  const max = Math.max(...values, 1);
  return (
    <View style={s.spark} accessible accessibilityLabel={label}>
      {values.map((v, i) => (
        <View key={i} style={[s.bar, { height: v === 0 ? 2 : 4 + Math.round((v / max) * 28), backgroundColor: v === 0 ? color.border : color.accent, marginHorizontal: values.length > 14 ? 0.5 : 1.5 }]} />
      ))}
    </View>
  );
}

function Metric({ label, value, values, delta, up, sparkLabel, detail, per }: { label: string; value: string; values?: number[]; delta: string | null; up?: boolean; sparkLabel?: string; detail?: string; per?: string }) {
  return (
    <Card style={s.metric}>
      <Text style={s.small}>{label}</Text>
      <Text style={s.big} accessibilityLabel={`${label}: ${value}${per ? ` ${per}` : ''}`}>{value}{per ? <Text style={s.small}> {per}</Text> : null}</Text>
      {detail ? <Text style={s.small}>{detail}</Text> : null}
      {values ? <Spark values={values} label={sparkLabel ?? `${label} by day`} /> : null}
      {delta ? <Chip label={delta} tone={up ? 'ok' : undefined} /> : null}
    </Card>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.between} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={s.small}>{label}</Text>
      <Text style={s.strong}>{value}</Text>
    </View>
  );
}

/** Patterns, not verdicts. Everything says how much data it rests on. */
export function InsightsScreen({ onWeekly }: { onWeekly: () => void }) {
  const store = useStore();
  const [period, setPeriod] = useState<InsightPeriod>(7);
  const [records, setRecords] = useState<DayRecord[] | null>(null);
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  const width = useContentWidth();

  useEffect(() => {
    let alive = true;
    store.loadDayRecords().then((r) => { if (alive) setRecords(r); });
    store.loadSettings().then((all) => { if (alive) setSettings(all); });
    return () => { alive = false; };
    // Reload when a day gets closed or the data otherwise changes under us.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.dayRecord, store.tasks.length, store.drinks, store.nights, store.trips, store.officeLog, store.steps.steps]);

  const log = useMemo(() => readLog(settings, addDays(store.today, -(PATTERN_DAYS - 1)), store.today), [settings, store.today]);

  const data = useMemo(
    () => buildInsights({ tasks: store.tasks, skips: store.skips, focus: store.focusSessions, expenses: store.expenses, records: records ?? [], today: store.today, period, log }),
    [store.tasks, store.skips, store.focusSessions, store.expenses, records, store.today, period, log],
  );

  // A part switched off on Home is left out here too.
  const shown: Record<AreaId, boolean> = { water: store.modules.water, sleep: store.modules.sleep, steps: store.modules.walking, travel: store.modules.travel, work: store.modules.office };
  const areas = areaSummaries(log, store.today, period).filter((a) => shown[a.id]);
  const tip = period === 7 ? oneThing(areas) : null;
  const month = period === 30 ? monthDetail(settings, store.details.officeDays, store.leaveDays, store.today, period) : null;
  const spending = Object.entries(
    store.expenses.filter((e) => e.day >= data.start && e.day <= data.end).reduce<Record<string, number>>((sum, e) => ({ ...sum, [e.category]: (sum[e.category] ?? 0) + e.amount }), {}),
  ).sort((a, b) => b[1] - a[1]);

  // Repeating tasks: how often they were done out of how often they were due.
  const kept = habitsKept(store.tasks, data.start, data.end, store.today, store.protectedDays);
  const keptBefore = habitsKept(store.tasks, addDays(data.start, -period), addDays(data.start, -1), store.today, store.protectedDays);
  const pct = (k: { done: number; due: number }) => Math.round((k.done / k.due) * 100);
  const keptChange = kept.due && keptBefore.due ? pct(kept) - pct(keptBefore) : null;

  const top = data.skipReasons[0];
  const maxSkip = top?.count ?? 1;
  const dayWord = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.bg }} contentContainerStyle={[s.content, width]}>
      <ScreenTitle overline="Patterns, not verdicts" title="Insights" />

      <View style={s.seg} accessibilityRole="tablist">
        {([7, 30] as const).map((p) => (
          <Pressable key={p} onPress={() => setPeriod(p)} accessibilityRole="tab" accessibilityState={{ selected: period === p }} accessibilityLabel={p === 7 ? 'Week' : 'Month'} style={[s.segBtn, period === p && s.segOn]}>
            <Text style={[s.segText, period === p && { color: color.text }]}>{p === 7 ? 'Week' : 'Month'}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.small}>Last {dayWord(period)} · something recorded on {data.activeDays} of them</Text>

      <View style={s.grid}>
        <Metric label="Streak" value={dayWord(store.streak)} detail="Days in a row with something done. Leave and Bad Day Mode days do not break it." delta={null} />
        <Metric label="Tasks done" value={String(data.tasksDone.total)} values={data.tasksDone.perDay} delta={periodDelta(data.tasksDone.total, data.tasksDone.prev, period)} up={data.tasksDone.total > data.tasksDone.prev} />
        {kept.due ? <Metric label="Routines kept" value={`${pct(kept)}%`} detail={`${kept.done} of ${kept.due} done`} delta={keptChange === null ? null : keptChange === 0 ? 'steady' : `${keptChange > 0 ? '+' : ''}${keptChange} pts`} up={(keptChange ?? 0) > 0} /> : null}
        {store.modules.focus ? <Metric label="Focus time" value={focusLabel(data.focusMin.total)} values={data.focusMin.perDay} delta={periodDelta(data.focusMin.total, data.focusMin.prev, period, focusLabel)} up={data.focusMin.total > data.focusMin.prev} /> : null}
        {store.modules.money ? <Metric label="Spent" value={inr(data.spent.total)} values={data.spent.perDay} delta={periodDelta(data.spent.total, data.spent.prev, period, inr)} /> : null}
        <Metric label="Days closed" value={`${data.closedDays} of ${period}`} delta={data.closedDays === 0 ? 'Daily Reset closes a day' : null} />
      </View>

      {areas.length ? (
        <View style={{ gap: space.sm }}>
          <Overline>{period === 7 ? 'This week, on average' : 'This month, on average'}</Overline>
          <View style={s.grid}>
            {areas.map((a) => <Metric key={a.id} label={a.title} value={a.value} per={a.per} detail={a.detail} values={a.perDay} delta={a.change} up={a.better} />)}
          </View>
        </View>
      ) : null}

      {tip ? (
        <Card style={{ gap: space.sm }}>
          <Overline>One thing to try</Overline>
          <Text style={s.strong}>{tip}</Text>
        </Card>
      ) : null}

      <Columns
        main={<>
      {month && store.modules.office && month.attendance ? (
        <Card style={{ gap: space.sm }}>
          <Text style={s.strong}>Attendance and leave</Text>
          <Line label="At the office" value={dayWord(month.attendance.office)} />
          <Line label="Work from home" value={dayWord(month.attendance.wfh)} />
          {month.attendance.halfDay ? <Line label="Half days" value={String(month.attendance.halfDay)} /> : null}
          <Line label="Leave" value={dayWord(month.attendance.leave)} />
          {month.attendance.holiday ? <Line label="Holidays" value={dayWord(month.attendance.holiday)} /> : null}
        </Card>
      ) : null}

      {month && store.modules.sleep && month.sleepNights ? (
        <Card style={{ gap: space.sm }}>
          <Text style={s.strong}>Sleep times</Text>
          <Text style={s.small}>
            {month.consistency === null
              ? `${month.sleepNights} ${month.sleepNights === 1 ? 'night' : 'nights'} recorded. Three are needed to say how steady your times are.`
              : `Your bed and wake times were ${month.consistency} over ${month.sleepNights} nights.`}
          </Text>
        </Card>
      ) : null}

      {month && store.modules.travel && month.travel.byMode.length ? (
        <Card style={{ gap: space.sm }}>
          <Text style={s.strong}>Travel by mode</Text>
          {month.travel.byMode.map((m) => <Line key={m.mode} label={`${modeLabel(m.mode)} · ${m.trips} ${m.trips === 1 ? 'trip' : 'trips'}`} value={`${m.minutes} min`} />)}
        </Card>
      ) : null}

      {month && store.modules.money && spending.length ? (
        <Card style={{ gap: space.sm }}>
          <Text style={s.strong}>Spending by category</Text>
          {spending.map(([category, amount]) => <Line key={category} label={category} value={inr(amount)} />)}
        </Card>
      ) : null}

      <Card style={{ gap: space.md }}>
        <View style={s.between}>
          <Text style={s.strong}>Why you skip</Text>
          <Text style={s.small}>{data.skipTotal === 0 ? 'no skips' : `${data.skipTotal} ${data.skipTotal === 1 ? 'skip' : 'skips'}`}</Text>
        </View>
        {data.skipReasons.length === 0 ? (
          <Text style={s.small}>Nothing skipped in this period.</Text>
        ) : (
          data.skipReasons.map((r) => (
            <View key={r.reason} style={s.reasonRow} accessible accessibilityLabel={`${r.reason}: ${r.count}`}>
              <Text style={s.reason}>{r.reason}</Text>
              <View style={s.track}><View style={[s.fill, { width: `${(r.count / maxSkip) * 100}%`, backgroundColor: r.count === maxSkip ? color.accent : color.text2 }]} /></View>
              <Text style={s.count}>{r.count}</Text>
            </View>
          ))
        )}
        {top && data.skipTotal < 5 ? <Text style={s.small}>Only {data.skipTotal} {data.skipTotal === 1 ? 'skip' : 'skips'} so far. Treat this as a hint, not a pattern.</Text> : null}
        {top && data.skipTotal >= 5 ? <Text style={s.small}>{blockerTip(top.reason)}</Text> : null}
      </Card>

        </>}
        side={<>
      <View style={{ gap: space.sm }}>
        <Overline>Patterns</Overline>
        {data.patterns.length === 0 ? (
          <Card>
            <View style={s.row}>
              <View style={s.iconBox}><Icon name="bar-chart-2" size={20} /></View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={s.strong}>Not enough data for patterns yet</Text>
                <Text style={s.small}>Patterns show up once there is enough behind them to mean something, usually after a week or two of use. Something is recorded on {dayWord(data.patternDays)} so far. Closing the day with Daily Reset adds the energy you felt, which unlocks the energy pattern.</Text>
              </View>
            </View>
          </Card>
        ) : (
          data.patterns.map((p) => (
            <Card key={p.id}>
              <View style={s.row}>
                <View style={s.iconBox}><Icon name="activity" size={20} /></View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Overline>{p.title}</Overline>
                  <Text style={s.strong}>{p.text}</Text>
                  <Text style={s.small}>{p.basis}</Text>
                </View>
              </View>
            </Card>
          ))
        )}
      </View>

      <Button label="Start Weekly Reset" icon="flag" onPress={onWeekly} />
        </>}
      />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { padding: space.lg, paddingTop: space.xl, gap: space.md, paddingBottom: 32, maxWidth: 720, width: '100%', alignSelf: 'center' },
  seg: { flexDirection: 'row', backgroundColor: color.muted, borderRadius: radius.pill, padding: 3, alignSelf: 'flex-start' },
  segBtn: { minHeight: 36, minWidth: 84, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  segOn: { backgroundColor: color.surface },
  segText: { fontSize: 14, fontWeight: '600', color: color.text2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  metric: { flexGrow: 1, flexBasis: '45%', minWidth: 150, gap: space.sm },
  big: { fontSize: 26, fontWeight: '700', color: color.text },
  small: { fontSize: font.small, color: color.text2 },
  strong: { fontSize: font.body, fontWeight: '600', color: color.text },
  spark: { flexDirection: 'row', alignItems: 'flex-end', height: 36 },
  bar: { flex: 1, borderRadius: 2 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reasonRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  reason: { width: 104, fontSize: font.small, color: color.text },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: color.muted, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  count: { width: 20, textAlign: 'right', fontSize: font.small, color: color.text2 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  iconBox: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: color.muted, alignItems: 'center', justifyContent: 'center' },
});
