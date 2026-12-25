import {
  monthLabel, DAY_TYPES, dayLabel, dayType, daysLabel, durationLabel, earlyMin, isWorking, lateMin, monthDays, monthSummary, shiftMonth, weekdayOf, workedMin,
  type DayType, type OfficeDay,
} from '@reset/core';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { TimePicker } from '../../components/TimeStepper';
import { Button, Card, Icon, Overline, Pills } from '../../components/ui';
import { useStore } from '../../data/store';
import { color, font, radius, space } from '../../theme';

const TINT: Record<DayType, { bg: string; fg: string }> = {
  office: { bg: color.accent, fg: '#fff' },
  wfh: { bg: color.okSoft, fg: color.ok },
  'half-day': { bg: color.warnSoft, fg: '#7A5410' },
  leave: { bg: color.badSoft, fg: color.bad },
  holiday: { bg: color.badSoft, fg: color.bad },
  weekoff: { bg: color.muted, fg: color.text2 },
};
const typeName = (t: DayType | null) => DAY_TYPES.find((d) => d.value === t)?.label ?? 'Not marked';

/** What was late, early and worked, in one line. */
function dayLine(type: DayType | null, r: OfficeDay | undefined, graceMin: number): string {
  const parts: string[] = [];
  if (r?.in) parts.push(`In ${r.in}`);
  if (r?.out) parts.push(`Out ${r.out}`);
  const late = lateMin(type, r, graceMin);
  const early = earlyMin(type, r, graceMin);
  if (late) parts.push(`Late by ${durationLabel(late)}`);
  if (early) parts.push(`Left early by ${durationLabel(early)}`);
  const worked = workedMin(r);
  if (worked !== null) parts.push(`Worked ${durationLabel(worked)}`);
  return parts.join(' · ');
}

/** Change one day: what it was, the two times and the break. Mounted per day, so it starts from that day. */
function DayEditor({ day, onClose }: { day: string; onClose: () => void }) {
  const store = useStore();
  const saved = store.officeLog[day];
  const type = dayType(day, saved, store.details.officeDays, store.leaveDays);
  const [picked, setPicked] = useState<DayType | null>(type);
  const [inAt, setIn] = useState<string | null>(saved?.in ?? null);
  const [outAt, setOut] = useState<string | null>(saved?.out ?? null);
  const [breakMin, setBreak] = useState(saved?.breakMin ?? 0);
  const [note, setNote] = useState(saved?.note ?? '');
  const working = picked === null || isWorking(picked);
  const save = async () => {
    // Times only belong to a day someone worked.
    const times = working ? { in: inAt, out: outAt, breakMin } : { in: null, out: null, breakMin: 0 };
    await store.saveOfficeDay(day, { ...times, note: note.trim(), type: picked ?? (times.in || times.out ? 'office' : null) });
    onClose();
  };
  const time = (label: string, value: string | null, fallback: string, onChange: (v: string | null) => void) => value === null
    ? <Button kind="soft" icon="plus" label={`Add ${label.toLowerCase()} time`} onPress={() => onChange(fallback)} />
    : (
      <View style={{ gap: space.sm }}>
        <TimePicker label={label} value={value} onChange={onChange} />
        <Pressable onPress={() => onChange(null)} accessibilityRole="button" accessibilityLabel={`Remove ${label.toLowerCase()} time`}><Text style={s.link}>Remove this time</Text></Pressable>
      </View>
    );

  return (
    <Card>
      <Overline>{dayLabel(day, store.today)}</Overline>
      <Pills label="Kind of day" value={picked} onChange={setPicked} options={DAY_TYPES.map((d) => ({ value: d.value, label: d.label }))} />
      {working ? (
        <>
          {time('In', inAt, store.details.officeStart ?? '09:30', setIn)}
          {time('Out', outAt, store.details.officeEnd ?? '18:30', setOut)}
          <Text style={s.small}>Break</Text>
          <Pills label="Break" value={breakMin} onChange={setBreak} options={[0, 30, 45, 60, 90].map((m) => ({ value: m, label: m ? `${m} min` : 'None' }))} />
        </>
      ) : null}
      {picked === 'leave' ? <Text style={s.small}>On a leave day all reminders rest, streaks are paused and nothing counts as missed.</Text> : null}
      <TextInput value={note} onChangeText={setNote} placeholder="Note (optional)" placeholderTextColor={color.text2} style={s.input} accessibilityLabel="Note for this day" />
      <Button label="Save day" onPress={save} />
      <Button kind="soft" label="Cancel" onPress={onClose} />
      {saved ? <Button kind="soft" icon="trash-2" label="Clear this day" onPress={async () => { await store.clearOfficeDay(day); onClose(); }} /> : null}
    </Card>
  );
}

/** Attendance and leave: today, the month as a calendar or a list, and the office hours. */
export function Attendance({ onDetails }: { onDetails: () => void }) {
  const store = useStore();
  const d = store.details;
  const [month, setMonth] = useState(store.today.slice(0, 7));
  const [editing, setEditing] = useState<string | null>(null);
  const [asList, setAsList] = useState(false);
  const record = store.officeLog[store.today];
  const type = dayType(store.today, record, d.officeDays, store.leaveDays);
  const sum = monthSummary(month, store.officeLog, d.officeDays, store.leaveDays, store.today, d.graceMin);
  const days = monthDays(month);
  // Weeks start on Monday.
  const blanks = (weekdayOf(days[0]!) + 6) % 7;
  const open = (day: string) => setEditing(day);
  // The list shows the days that say something: marked, timed, noted or on leave. Newest first.
  const listed = days.filter((day) => {
    const r = store.officeLog[day];
    return r?.type || r?.in || r?.out || r?.note || store.leaveDays.includes(day);
  }).reverse();

  const counts: Array<[string, string]> = [
    ['Days worked', String(sum.worked)],
    ['Office', String(sum.office)],
    ['Home', String(sum.wfh)],
    ['Half days', String(sum.halfDay)],
    ['Leave', String(sum.leave)],
    ['Holidays', String(sum.holiday)],
    ['Week offs', String(sum.weekoff)],
    ['Late days', String(sum.lateDays)],
    ['Left early', String(sum.earlyDays)],
    ['Time at work', sum.workedMin ? durationLabel(sum.workedMin) : '0 min'],
  ];

  return (
    <>
      <Card>
        <Overline>{`Today · ${typeName(type)}`}</Overline>
        <Pills label="Today is" value={type} onChange={(v) => store.saveOfficeDay(store.today, { type: v })} options={DAY_TYPES.map((t) => ({ value: t.value, label: t.label }))} />
        {type === null || isWorking(type) ? (
          <>
            {dayLine(type, record, d.graceMin) ? <Text style={s.body} accessibilityLiveRegion="polite">{dayLine(type, record, d.graceMin)}</Text> : null}
            {record?.note ? <Text style={s.small}>{record.note}</Text> : null}
            <View style={s.inOut}>
              <View style={{ flex: 1 }}><Button kind={record?.in ? 'soft' : 'primary'} icon="log-in" label={record?.in ? `In at ${record.in}` : 'In'} onPress={() => { if (!record?.in) void store.clockIn(); else open(store.today); }} /></View>
              <View style={{ flex: 1 }}><Button kind={record?.in && !record.out ? 'primary' : 'soft'} icon="log-out" label={record?.out ? `Out at ${record.out}` : 'Out'} onPress={() => { if (!record?.out) void store.clockOut(); else open(store.today); }} /></View>
            </View>
            <Pressable onPress={() => open(store.today)} accessibilityRole="button" accessibilityLabel="Fix today's times"><Text style={s.link}>Fix times or add a break</Text></Pressable>
          </>
        ) : (
          <Text style={s.small}>{type === 'leave' ? 'Leave day: streaks are paused, reminders rest and nothing counts as missed.' : 'No office reminders today.'}</Text>
        )}
      </Card>

      {editing ? <DayEditor key={editing} day={editing} onClose={() => setEditing(null)} /> : null}

      <Card style={{ gap: space.sm }}>
        <View style={s.monthRow}>
          <Pressable onPress={() => { setMonth(shiftMonth(month, -1)); setEditing(null); }} accessibilityRole="button" accessibilityLabel="Previous month" style={s.arrow}><Icon name="chevron-left" size={20} /></Pressable>
          <Text style={s.h2} accessibilityRole="header">{monthLabel(month)}</Text>
          <Pressable onPress={() => { setMonth(shiftMonth(month, 1)); setEditing(null); }} accessibilityRole="button" accessibilityLabel="Next month" style={s.arrow}><Icon name="chevron-right" size={20} /></Pressable>
        </View>
        <Pills label="Show as" value={asList ? 'list' : 'calendar'} onChange={(v) => setAsList(v === 'list')} options={[{ value: 'calendar', label: 'Calendar' }, { value: 'list', label: 'List' }]} />
        {asList ? (
          listed.length === 0 ? <Text style={s.small}>Nothing marked in this month yet.</Text> : listed.map((day) => {
            const r = store.officeLog[day];
            const t = dayType(day, r, d.officeDays, store.leaveDays);
            const line = [dayLine(t, r, d.graceMin), r?.note].filter(Boolean).join(' · ');
            return (
              <Pressable key={day} onPress={() => open(day)} accessibilityRole="button" accessibilityLabel={`${day}: ${typeName(t)}${line ? `, ${line}` : ''}`} style={s.listRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.body}>{dayLabel(day, store.today)}</Text>
                  {line ? <Text style={s.small}>{line}</Text> : null}
                </View>
                <View style={[s.tag, t ? { backgroundColor: TINT[t].bg } : null]}><Text style={[s.small, t ? { color: TINT[t].fg } : null]}>{typeName(t)}</Text></View>
              </Pressable>
            );
          })
        ) : (
        <>
        <View style={s.grid}>
          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((w) => <Text key={w} style={[s.cell, s.weekday]}>{w}</Text>)}
          {Array.from({ length: blanks }, (_, i) => <View key={`b${i}`} style={s.cell} />)}
          {days.map((day) => {
            const r = store.officeLog[day];
            const t = dayType(day, r, d.officeDays, store.leaveDays);
            // Days still to come only show what has been planned.
            const shown = day > store.today && !r && t !== 'leave' ? null : t;
            const late = lateMin(t, r, d.graceMin) > 0 || earlyMin(t, r, d.graceMin) > 0;
            const tint = shown ? TINT[shown] : null;
            return (
              <View key={day} style={s.cell}>
                <Pressable onPress={() => open(day)} accessibilityRole="button" accessibilityLabel={`${day}: ${shown ? typeName(shown) : 'Not marked'}${late ? ', late or early' : ''}`} style={[s.dayBox, tint && { backgroundColor: tint.bg }, day === store.today && s.todayBox]}>
                  <Text style={[s.dayNum, tint && { color: tint.fg }]}>{Number(day.slice(8))}</Text>
                  <Text style={[s.dayCode, tint && { color: tint.fg }]}>{shown ? DAY_TYPES.find((x) => x.value === shown)!.short : ' '}</Text>
                  {late ? <View style={s.lateDot} /> : null}
                </Pressable>
              </View>
            );
          })}
        </View>
        <Text style={s.small}>O office · H home · ½ half day · L leave · Ho holiday · W week off. A dot means late or left early. Tap a day to change it.</Text>
        </>
        )}
      </Card>

      <Card style={{ gap: space.sm }}>
        <Overline>{month === store.today.slice(0, 7) ? 'This month so far' : monthLabel(month)}</Overline>
        {counts.map(([label, value]) => (
          <View key={label} style={s.countRow} accessible accessibilityLabel={`${label}: ${value}`}>
            <Text style={s.small}>{label}</Text>
            <Text style={s.body}>{value}</Text>
          </View>
        ))}
        {sum.unmarked ? <Text style={s.warn}>{sum.unmarked} office {sum.unmarked === 1 ? 'day has' : 'days have'} nothing recorded. They are blank above.</Text> : null}
      </Card>

      <Card>
        <Overline>Office hours</Overline>
        <Text style={s.body}>{d.officeStart && d.officeEnd ? `${d.officeStart} to ${d.officeEnd}, ${daysLabel(d.officeDays)}` : 'Not set yet. Late and early are not worked out.'}</Text>
        <Button kind="soft" label={d.officeStart ? 'Change days and hours' : 'Set office hours'} onPress={onDetails} />
        <Text style={s.small}>Grace before late or early counts</Text>
        <Pills label="Grace" value={d.graceMin} onChange={(v) => store.setDetails({ graceMin: v })} options={[0, 5, 10, 15, 30].map((m) => ({ value: m, label: m ? `${m} min` : 'None' }))} />
        <View style={s.remind}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>Remind me to tap In and Out</Text>
            <Text style={s.small}>At your office hours, on working days</Text>
          </View>
          <Switch value={d.officeReminder} onValueChange={(v) => store.setDetails({ officeReminder: v })} trackColor={{ true: color.accent, false: color.off }} accessibilityLabel="Office reminders" />
        </View>
        {d.officeReminder && !d.officeStart ? <Text style={s.small}>Set office hours first.</Text> : null}
        {d.officeReminder && !store.notifSettings.enabled ? <Text style={s.small}>Notifications are off, so these will not arrive.</Text> : null}
      </Card>
    </>
  );
}

const s = StyleSheet.create({
  input: { fontSize: font.body, color: color.text, backgroundColor: color.muted, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, minHeight: 44 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44, borderTopWidth: 1, borderTopColor: color.border, paddingVertical: space.xs },
  tag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: color.muted },
  body: { fontSize: font.body, color: color.text },
  small: { fontSize: font.small, color: color.text2 },
  warn: { fontSize: font.small, color: '#7A5410' },
  link: { fontSize: font.small, color: color.text, textDecorationLine: 'underline', fontWeight: '500' },
  h2: { fontSize: font.h2, fontWeight: '600', color: color.text },
  inOut: { flexDirection: 'row', gap: space.sm },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, padding: 2 },
  weekday: { textAlign: 'center', fontSize: 11, color: color.text2 },
  dayBox: { minHeight: 44, borderRadius: radius.md - 4, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: color.border },
  todayBox: { borderWidth: 2, borderColor: color.text },
  dayNum: { fontSize: 13, color: color.text },
  dayCode: { fontSize: 10, fontWeight: '700', color: color.text2 },
  lateDot: { position: 'absolute', top: 4, right: 4, width: 6, height: 6, borderRadius: 3, backgroundColor: color.warn },
  countRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 24 },
  remind: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
