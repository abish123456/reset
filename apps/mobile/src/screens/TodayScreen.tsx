import { buildToday, dayType, focusMinutesOn, formatDuration, localDay, runSeconds, formatTime, isWorking, layoutBlocks, longDate, tomorrowLoad, type BlockTone, type LaidOutBlock } from '@reset/core';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Columns, useContentWidth } from '../components/Columns';
import { Card, Icon, Overline, ScreenTitle } from '../components/ui';
import { useStore } from '../data/store';
import { color, font, radius, space } from '../theme';

const HOUR_H = 56;
const GUTTER = 44;
const SHOW_UNSCHEDULED = 6;

const TONE: Record<BlockTone, { bg: string; border: string; fg: string }> = {
  plan: { bg: color.muted, border: color.border, fg: color.text },
  ok: { bg: color.okSoft, border: color.ok, fg: color.ok },
  warn: { bg: color.warnSoft, border: color.warn, fg: '#7A5410' },
  bad: { bg: color.badSoft, border: color.bad, fg: color.bad },
};

/** Plan vs reality: what you planned (grey) next to what happened (coloured). */
export function TodayScreen({ onPlan, onReviewTomorrow, onOffice, onTravel }: { onPlan: (taskId: string) => void; onReviewTomorrow: () => void; onOffice: () => void; onTravel: () => void }) {
  const store = useStore();
  const width = useContentWidth();
  const now = new Date();
  // The timer running now is drawn too, up to this minute.
  const running = store.workRun
    ? [{ id: 'running', taskId: store.workRun.taskId, title: store.tasks.find((t) => t.id === store.workRun!.taskId)?.title ?? 'Work timer', startedAt: store.workRun.startedAt, seconds: runSeconds(store.workRun, now) }]
    : [];
  const view = buildToday(store.tasks, store.skips, store.today, { focus: store.focusSessions, work: [...store.workEntries, ...running] });
  const planned = layoutBlocks(view.planned);
  const recorded = layoutBlocks(view.recorded);
  const load = tomorrowLoad(store.tasks, store.today);
  // Time really tracked today: focus sessions, the work timer and the one running now.
  const worked = store.workEntries.filter((e) => localDay(new Date(e.startedAt)) === store.today).reduce((n, e) => n + e.seconds, 0) + runSeconds(store.workRun, now);
  const recordedMin = focusMinutesOn(store.focusSessions, store.today) + Math.floor(worked / 60);
  // Short blocks have no room for it, so the day's total is at the top.
  const stops = store.focusSessions.filter((f) => localDay(new Date(f.startedAt)) === store.today).reduce((n, f) => n + (f.interruptions ?? 0), 0);
  const unscheduled = store.badDay ? view.unscheduled.filter((t) => t.essential) : view.unscheduled;

  const hours = (view.windowEnd - view.windowStart) / 60;
  const height = hours * HOUR_H;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const showNow = nowMin >= view.windowStart && nowMin <= view.windowEnd;
  const empty = view.planned.length === 0 && view.recorded.length === 0;
  const y = (min: number) => ((min - view.windowStart) / 60) * HOUR_H;
  const { officeStart, officeEnd, officeDays } = store.details;
  const record = store.officeLog[store.today];
  const kind = dayType(store.today, record, officeDays, store.leaveDays);
  const office = kind !== null && !isWorking(kind) ? 'No office today'
    : [officeStart && officeEnd ? `Office ${officeStart} to ${officeEnd}` : null, record?.in ? `In ${record.in}` : null, record?.out ? `Out ${record.out}` : null].filter(Boolean).join(' · ') || 'In and Out, and the month view';

  const lane = (blocks: LaidOutBlock[], press: boolean) => (
    <View style={[s.lane, { height }]}>
      {blocks.map((b) => {
        const t = TONE[b.tone];
        const h = Math.max(24, ((b.endMin - b.startMin) / 60) * HOUR_H - 3);
        const body = (
          <>
            <Text style={[s.blockTitle, { color: t.fg }]} numberOfLines={1}>{b.title}</Text>
            {b.sub && h >= 40 ? <Text style={[s.blockSub, { color: t.fg }]} numberOfLines={1}>{b.sub}</Text> : null}
          </>
        );
        const style = [s.block, { top: y(b.startMin), height: h, left: `${(b.col / b.cols) * 100}%` as `${number}%`, width: `${(100 / b.cols) - 1}%` as `${number}%`, backgroundColor: t.bg, borderColor: t.border }];
        const label = `${b.title}, ${formatTime(b.startMin)} to ${formatTime(b.endMin)}${b.sub ? `, ${b.sub}` : ''}`;
        return press ? (
          <Pressable key={b.id} onPress={() => onPlan(b.taskId)} style={style} accessibilityRole="button" accessibilityLabel={`${label}. Change the time`}>{body}</Pressable>
        ) : (
          <View key={b.id} style={style} accessible accessibilityLabel={label}>{body}</View>
        );
      })}
    </View>
  );

  return (
    <ScrollView style={s.page} contentContainerStyle={[s.content, width]}>
      <ScreenTitle
        overline={longDate(now)}
        title="Your day"
        right={
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={s.cap}>Planned {formatDuration(view.plannedMin)}</Text>
            {recordedMin ? <Text style={s.cap}>Recorded {formatDuration(recordedMin)}{stops ? ` · ${stops} interruption${stops === 1 ? '' : 's'}` : ''}</Text> : null}
            <Text style={s.strong}>{view.dayDone} of {view.dayTotal} done</Text>
          </View>
        }
      />

      {store.modules.office || store.modules.travel ? (
        <Card>
          {store.modules.office ? (
            <Pressable onPress={onOffice} accessibilityRole="button" accessibilityLabel={`Office and attendance. ${office}`} style={s.officeRow}>
              <Icon name="briefcase" size={20} />
              <View style={{ flex: 1 }}>
                <Text style={s.strong}>Office and attendance</Text>
                <Text style={s.cap}>{office}</Text>
              </View>
              <Icon name="chevron-right" size={18} tint={color.text2} />
            </Pressable>
          ) : null}
          {store.modules.travel ? (
            <Pressable onPress={onTravel} accessibilityRole="button" accessibilityLabel="Travel. Open Travel" style={s.officeRow}>
              <Icon name="navigation" size={20} />
              <View style={{ flex: 1 }}>
                <Text style={s.strong}>Travel</Text>
                <Text style={s.cap}>{store.trip ? 'A trip is going on' : 'Trips, usual times and when to leave'}</Text>
              </View>
              <Icon name="chevron-right" size={18} tint={color.text2} />
            </Pressable>
          ) : null}
        </Card>
      ) : null}

      {load.over ? (
        <Card tone="warn" style={s.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={s.warnTitle}>Tomorrow is full</Text>
            <Text style={s.warnSub}>{formatDuration(load.plannedMin)} planned, about {formatDuration(load.capacityMin)} fits. Move something?</Text>
          </View>
          <Pressable onPress={onReviewTomorrow} accessibilityRole="button" accessibilityLabel="Review tomorrow's tasks"><Text style={s.link}>Review</Text></Pressable>
        </Card>
      ) : null}

      <Columns
        main={<>
      <Card style={{ gap: space.sm }}>
        <View style={s.laneHead}>
          <View style={{ width: GUTTER }} />
          <View style={{ flex: 1 }}><Overline>Planned</Overline></View>
          <View style={{ flex: 1 }}><Overline>Recorded</Overline></View>
        </View>
        {empty ? <Text style={s.empty}>Nothing on the timeline yet. Give a task a time below and it appears here.</Text> : null}
        <View style={{ flexDirection: 'row', height, marginTop: 8 }}>
          <View style={{ width: GUTTER }}>
            {Array.from({ length: hours + 1 }, (_, i) => (
              <Text key={i} style={[s.hour, { top: i * HOUR_H - 7 }]}>{formatTime(view.windowStart + i * 60)}</Text>
            ))}
          </View>
          <View style={{ flex: 1, flexDirection: 'row', gap: space.sm }}>
            {Array.from({ length: hours + 1 }, (_, i) => <View key={i} pointerEvents="none" style={[s.gridLine, { top: i * HOUR_H }]} />)}
            {lane(planned, true)}
            {lane(recorded, false)}
            {showNow ? <View pointerEvents="none" style={[s.nowLine, { top: y(nowMin) }]} /> : null}
          </View>
        </View>
      </Card>

        </>}
        side={<>
      <Card style={{ gap: space.md }}>
        <Text style={s.h3} accessibilityRole="header">Not scheduled</Text>
        {unscheduled.length === 0 ? (
          <Text style={s.cap}>{store.badDay ? 'No essentials waiting for a time.' : 'Everything open today has a time. Nice.'}</Text>
        ) : (
          unscheduled.slice(0, SHOW_UNSCHEDULED).map((t) => (
            <View key={t.id} style={s.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={s.rowText}>{t.title}</Text>
                {t.estimateMin ? <Text style={s.cap}>{formatDuration(t.estimateMin)}</Text> : null}
              </View>
              <Pressable onPress={() => onPlan(t.id)} accessibilityRole="button" accessibilityLabel={`Plan ${t.title}`} hitSlop={8}>
                <Text style={s.link}>Plan it</Text>
              </Pressable>
            </View>
          ))
        )}
        {unscheduled.length > SHOW_UNSCHEDULED ? <Text style={s.cap}>{unscheduled.length - SHOW_UNSCHEDULED} more in Tasks.</Text> : null}
      </Card>

      <Card style={{ gap: 6 }}>
        <View style={s.row}><Icon name="info" size={16} tint={color.text2} /><Overline>Reading the lanes</Overline></View>
        <Text style={s.cap}>
          Grey is what you planned. Coloured is what happened, with focus and work-timer time: green is done, amber is the smallest version (still counts), red is missed or skipped.
          A finished task sits at the time you ticked it off.
        </Text>
      </Card>
        </>}
      />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  officeRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 40 },
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: space.xl, gap: space.md, paddingBottom: 32, maxWidth: 720, width: '100%', alignSelf: 'center' },
  cap: { fontSize: font.small, color: color.text2 },
  strong: { fontSize: font.body, fontWeight: '600', color: color.text },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  rowText: { fontSize: font.body, color: color.text, fontWeight: '500' },
  h3: { fontSize: font.h2, fontWeight: '600', color: color.text },
  link: { fontSize: font.small, color: color.text, textDecorationLine: 'underline', fontWeight: '600' },
  warnTitle: { fontWeight: '600', color: '#7A5410' },
  warnSub: { color: '#7A5410', fontSize: font.small },
  empty: { fontSize: font.small, color: color.text2, paddingVertical: space.sm },
  laneHead: { flexDirection: 'row', gap: space.sm },
  hour: { position: 'absolute', left: 0, fontSize: 11, color: color.text2, fontVariant: ['tabular-nums'] },
  gridLine: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: color.border },
  lane: { flex: 1, position: 'relative' },
  block: { position: 'absolute', borderRadius: 10, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 4, overflow: 'hidden', justifyContent: 'center' },
  blockTitle: { fontSize: 12, fontWeight: '600' },
  blockSub: { fontSize: 11, opacity: 0.9 },
  nowLine: { position: 'absolute', left: -4, right: 0, height: 2, backgroundColor: color.bad, borderRadius: 1 },
});
