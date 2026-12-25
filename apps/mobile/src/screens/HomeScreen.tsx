import { sendDue, commuteLeave, fromMinutes, rainSoon, travelTotals, bigThree, clockLabel, confirmLabel, dayLabel, dayType, daysBetween, durationLabel, essentials, focusLabel, isWorking, workedMin, greeting, habitsToday, inr, localDay, longDate, moduleLabel, nextAlert, volumeLabel, workWeek, dueLine, needsAttention, type Task } from '@reset/core';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Columns, useContentWidth } from '../components/Columns';
import { Noticed } from '../components/Noticed';
import { RunningWork } from '../components/RunningWork';
import { Button, Card, Icon, Overline, ScreenTitle } from '../components/ui';
import { useStore } from '../data/store';
import { useSleepNow } from '../data/useSleepNow';
import { color, font, radius, space } from '../theme';

function dueText(t: Task, today: string): string {
  const parts: string[] = [];
  if (t.dueDate && t.dueDate < today) {
    const n = daysBetween(t.dueDate, today);
    parts.push(`Overdue by ${n} ${n === 1 ? 'day' : 'days'}`);
  } else if (t.dueDate === today) parts.push('Due today');
  if (t.estimateMin) parts.push(`about ${t.estimateMin} min`);
  return parts.join(' · ');
}

export function HomeScreen({ onAdd, onOpenTasks, onWhy, onReset, onFocus, onMoney, onWeekly, onNotifications, onComingUp, onSettings, onHealth, onOffice, onTravel, onWork, onDue, onFeedback }: { onAdd: () => void; onOpenTasks: () => void; onWhy: (id: string) => void; onReset: () => void; onFocus: () => void; onMoney: () => void; onWeekly: () => void; onNotifications: () => void; onComingUp: () => void; onSettings: () => void; onOffice: () => void; onTravel: () => void; onWork: () => void; onDue: () => void; onFeedback: () => void; onHealth: (place: 'water' | 'sleep' | 'walk') => void }) {
  const store = useStore();
  const now = new Date();
  const width = useContentWidth();
  const big = store.badDay ? essentials(store.tasks, store.today) : bigThree(store.tasks, { badDay: false, today: store.today });
  const doneBig = big.filter((t) => t.status === 'done').length;
  const hero = store.whatNow;
  const sleep = useSleepNow(() => onHealth('sleep'));
  // In the evening the top card becomes the Daily Reset, until the day is closed.
  const [showNext, setShowNext] = useState(false);
  const closing = now.getHours() >= 18 && !store.dayRecord && !showNext;
  const alert = store.notifSettings.enabled ? nextAlert(store.upcoming, now) : null;
  const habits = habitsToday(store.tasks, store.today).filter((t) => !big.some((b) => b.id === t.id) && (!store.badDay || t.essential));
  const show = store.modules;
  const snooze = alert?.snoozeMin ?? store.notifSettings.snoozeMin;
  const record = store.officeLog[store.today];
  const kind = dayType(store.today, record, store.details.officeDays, store.leaveDays);
  // Hidden on leave days, holidays and days off.
  const showOffice = show.office && (kind === null || isWorking(kind));
  const minutesIn = record?.in ? (now.getHours() * 60 + now.getMinutes() - (Number(record.in.slice(0, 2)) * 60 + Number(record.in.slice(3))) + 1440) % 1440 : 0;
  const officeLine = record?.out ? (workedMin(record) !== null ? `Worked ${durationLabel(workedMin(record)!)}` : `Out ${record.out}`)
    : record?.in ? `In ${record.in} · ${durationLabel(minutesIn)} so far`
    : store.details.officeStart ? `Starts ${store.details.officeStart}` : 'Not in yet';

  const trip = store.trip;
  const leave = store.details.officeStart && kind !== 'wfh' && !record?.in && (kind === null || isWorking(kind)) ? commuteLeave(store.trips, store.travel, store.details.officeStart) : null;
  const travelled = travelTotals(store.trips.filter((t) => localDay(new Date(t.leftAt)) === store.today));
  const travelLine = trip ? `On the way since ${clockLabel(trip.leftAt)}`
    : leave && !travelled.minutes ? `Leave by ${fromMinutes(leave.at)}`
    : travelled.minutes ? `${travelled.minutes} min today` : 'No trips yet';
  const rain = rainSoon(store.weather, now);
  const billLine = dueLine(store.dues, store.today);
  const billsWaiting = store.dues.some((d) => needsAttention(d, store.today));
  const week = workWeek(store.workEntries, store.tasks, store.projects, store.today, store.workRun, now);
  const todaySec = week.days.find((d) => d.day === store.today)?.seconds ?? 0;
  const workLine = todaySec >= 60 ? `${focusLabel(Math.floor(todaySec / 60))} today` : 'Nothing timed today';

  const tick = (t: Task) => (
    <Pressable key={t.id} onPress={() => store.toggleDone(t.id)} style={s.row} accessibilityRole="checkbox" accessibilityState={{ checked: t.status === 'done' }} accessibilityLabel={t.title}>
      <View style={[s.box, t.status === 'done' && s.boxOn]}>{t.status === 'done' ? <Icon name="check" size={14} tint="#fff" /> : null}</View>
      <View style={{ flex: 1 }}>
        <Text style={[s.rowText, t.status === 'done' && s.done]}>{t.title}</Text>
        {t.status !== 'done' && dueText(t, store.today) ? <Text style={s.small}>{dueText(t, store.today)}</Text> : null}
      </View>
    </Pressable>
  );

  const shortcut = (icon: 'check-square' | 'credit-card' | 'target', label: string, onPress: () => void) => (
    <Pressable style={s.shortcut} onPress={onPress} accessibilityRole="button" accessibilityLabel={`Shortcut: ${label}`}>
      <Icon name={icon} size={20} />
      <Text style={s.small}>{label}</Text>
    </Pressable>
  );

  const big3 = (
    <>
      <View style={s.rowBetween}>
        <Text style={s.h2} accessibilityRole="header">{store.badDay ? 'Essentials' : "Today's Big 3"}</Text>
        <Text style={s.small}>{[store.streak ? `${store.streak}-day streak` : null, big.length ? `${doneBig} of ${big.length} done` : null].filter(Boolean).join(' · ')}</Text>
      </View>
      <Card style={{ paddingVertical: space.sm }}>
        {big.length ? (
          big.map(tick)
        ) : (
          <View style={{ padding: space.md, gap: space.sm }}>
            <Text style={s.rowText}>{store.badDay ? 'Only essentials show here. Mark a task essential from the Tasks screen.' : 'Pick up to three things that matter today.'}</Text>
            {!store.badDay ? <Button kind="soft" label="Add one" onPress={onAdd} /> : null}
          </View>
        )}
        {habits.length ? (
          <>
            <Text style={[s.small, { paddingTop: space.sm }]}>Habits today</Text>
            {habits.map(tick)}
          </>
        ) : null}
        <Pressable onPress={onOpenTasks} accessibilityRole="button" accessibilityLabel="See all tasks" style={{ paddingHorizontal: space.md, paddingVertical: space.sm }}>
          <Text style={s.link}>See all tasks</Text>
        </Pressable>
      </Card>

    </>
  );

  return (
    <ScrollView style={s.page} contentContainerStyle={[s.content, width]}>
      <ScreenTitle
        overline={longDate(now)}
        title={store.details.name ? `${greeting(now.getHours())}, ${store.details.name}` : greeting(now.getHours())}
        right={
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Pressable onPress={onNotifications} accessibilityRole="button" accessibilityLabel={store.unread ? `Notifications, ${store.unread} unread` : 'Notifications'} style={s.bell}>
              <Icon name="bell" size={20} />
              {store.unread > 0 ? <View style={s.badge}><Text style={s.badgeText}>{store.unread > 9 ? '9+' : store.unread}</Text></View> : null}
            </Pressable>
            <Pressable onPress={onSettings} accessibilityRole="button" accessibilityLabel="Settings" style={s.bell}>
              <Icon name="settings" size={20} />
            </Pressable>
          </View>
        }
      />

      <Columns
        main={<>
      <View style={s.hero}>
        <Overline light>{closing ? 'Close the day' : store.badDay ? 'Bad Day Mode' : 'What now'}</Overline>
        {closing ? (
          <>
            <Text style={s.heroTitle} accessibilityRole="header">Ready to close the day?</Text>
            <Text style={s.heroSub}>Daily Reset takes about 2 minutes. Open items move on, nothing is lost.</Text>
            <View style={s.heroActions}>
              <Button kind="onDark" icon="moon" label="Start Daily Reset" onPress={onReset} />
              <Button kind="ghostOnDark" label="What's next instead" onPress={() => setShowNext(true)} />
            </View>
          </>
        ) : hero ? (
          <>
            <Text style={s.heroTitle} accessibilityRole="header">{store.badDay ? 'Just the essentials today' : hero.title}</Text>
            {store.badDay ? (
              <>
                <Text style={s.heroSub}>Streaks and routines are protected. Do one small thing.</Text>
                <Text style={s.heroSub}>Start with: {hero.title}</Text>
              </>
            ) : dueText(hero, store.today) ? <Text style={s.heroSub}>{dueText(hero, store.today)}</Text> : null}
            {hero.minimumVersion ? <Text style={s.heroSub}>Smallest version: {hero.minimumVersion}</Text> : null}
            <View style={s.heroActions}>
              <Button kind="onDark" icon="play" label="Just start · 5 min" onPress={async () => { await store.startTask(hero.id); await store.startFocus(hero.title, hero.id, 5); }} />
              <Button kind="ghostOnDark" label="Show another" onPress={store.showAnother} />
            </View>
          </>
        ) : (
          <>
            <Text style={s.heroTitle}>{store.badDay ? 'Just the essentials today' : 'Nothing planned yet'}</Text>
            <Text style={s.heroSub}>{store.badDay ? 'Streaks and routines are protected. Nothing essential is waiting, and rest counts.' : 'Add one small thing to begin.'}</Text>
            <View style={s.heroActions}>
              {store.badDay
                ? <Button kind="ghostOnDark" label="Choose essentials" onPress={onOpenTasks} />
                : <Button kind="onDark" icon="plus" label="Add a task" onPress={onAdd} />}
            </View>
          </>
        )}
      </View>

      {show.work ? <RunningWork /> : null}
      {big3}
      <Noticed />

        </>}
        side={<>
      {!store.badDay && store.missed.length > 0 ? (
        <Card tone="warn">
          <View style={s.row}>
            <Icon name="alert-circle" size={20} tint="#7A5410" />
            <View style={{ flex: 1 }}>
              <Text style={s.warnTitle}>{store.missed.length} missed today</Text>
            </View>
            <Pressable onPress={onReset} accessibilityRole="button" accessibilityLabel="Review in Daily Reset" hitSlop={8}>
              <Text style={[s.link, { color: '#7A5410' }]}>Review</Text>
            </Pressable>
          </View>
          {store.missed.map((t) => (
            <Pressable key={t.id} onPress={() => onWhy(t.id)} accessibilityRole="button" accessibilityLabel={`Why was ${t.title} missed?`} style={s.missRow}>
              <Text style={s.warnSub}>{t.title}</Text>
              <Text style={[s.warnSub, { textDecorationLine: 'underline', fontWeight: '600' }]}>Why?</Text>
            </Pressable>
          ))}
        </Card>
      ) : null}

      {show.water || show.focus || show.money ? (
        <View style={s.tiles}>
          {show.water ? (
            <Pressable style={s.tile} onPress={() => store.addWater()} accessibilityRole="button" accessibilityLabel={`Water ${volumeLabel(store.waterMl)} of ${volumeLabel(store.waterTarget.ml)}. Add ${volumeLabel(store.waterSettings.cupMl)}`}>
              <Text style={s.small}>Water</Text><Text style={s.tileValue}>{volumeLabel(store.waterMl)}</Text><Text style={s.small}>of {volumeLabel(store.waterTarget.ml)}</Text><Text style={s.small}>tap to add</Text>
            </Pressable>
          ) : null}
          {show.focus ? (
            <Pressable style={s.tile} onPress={onFocus} accessibilityRole="button" accessibilityLabel={`Focus ${focusLabel(store.focusToday)} of ${focusLabel(store.focusGoal)}. Open Focus`}>
              <Text style={s.small}>Focus</Text><Text style={s.tileValue}>{focusLabel(store.focusToday)}</Text><Text style={s.small}>of {focusLabel(store.focusGoal)}</Text>
            </Pressable>
          ) : null}
          {show.money ? (
            <Pressable style={s.tile} onPress={onMoney} accessibilityRole="button" accessibilityLabel={`Spent ${inr(store.spentToday)} of ${inr(store.money.dailyLimit)} today. Open Money`}>
              <Text style={s.small}>Spent</Text><Text style={s.tileValue}>{inr(store.spentToday)}</Text><Text style={s.small}>of {inr(store.money.dailyLimit)}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <View style={s.tiles}>
        {shortcut('check-square', 'Tasks', onOpenTasks)}
        {show.money ? shortcut('credit-card', 'Money', onMoney) : null}
        {show.focus ? shortcut('target', 'Focus', onFocus) : null}
      </View>

      <Card style={s.rowBetween}>
        <View style={{ flex: 1 }}>
          <Text style={s.rowText}>Bad Day Mode</Text>
          <Text style={s.small}>Essentials only, streaks protected</Text>
        </View>
        <Switch value={store.badDay} onValueChange={store.setBadDay} trackColor={{ true: color.accent, false: color.off }} accessibilityLabel="Bad Day Mode" />
      </Card>

      {store.weather && store.weather.day === store.today ? (
        <Text style={s.small} accessibilityLabel={`Weather in ${store.weather.town}`}>
          {store.weather.town} · {store.weather.temp}°C, up to {store.weather.maxTemp}°C{rain !== null ? ` · rain likely (${rain}%)` : ''} · Weather by Open-Meteo
        </Text>
      ) : null}

      {alert ? (
        <Card style={{ gap: space.sm }}>
          <Pressable onPress={onComingUp} accessibilityRole="button" accessibilityLabel={`Next alert: ${alert.title} at ${clockLabel(alert.at)}. See what is coming up`} style={s.row}>
            <Icon name="clock" size={20} />
            <View style={{ flex: 1 }}>
              <Text style={s.rowText}>{alert.title}</Text>
              <Text style={s.small}>Next · {dayLabel(localDay(new Date(alert.at)), store.today)} {clockLabel(alert.at)} · {moduleLabel(alert.kind)}</Text>
            </View>
            <Icon name="chevron-right" size={18} tint={color.text2} />
          </Pressable>
          {confirmLabel(alert.kind) ? (
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <View style={{ flex: 1 }}><Button kind="soft" label={`Snooze ${snooze} min`} onPress={() => store.answer(alert, 'snooze')} /></View>
              <View style={{ flex: 1 }}><Button kind="soft" label="Turn off" onPress={() => store.answer(alert, 'skip')} /></View>
            </View>
          ) : null}
        </Card>
      ) : null}

      {show.walking || show.travel || show.sleep || show.work || show.due || showOffice ? (
        <Card style={{ paddingVertical: space.sm, gap: 0 }}>
          {show.walking ? (
            <View style={s.row}>
              <Pressable style={s.health} onPress={() => onHealth('walk')} accessibilityRole="button" accessibilityLabel={`Walking ${store.steps.steps} of ${store.stepGoal} steps. Open Walking`}>
                <Icon name="activity" size={20} />
                <View>
                  <Text style={s.rowText}>Walking</Text>
                  <Text style={s.small}>{store.walkStartedAt ? `Walking since ${clockLabel(store.walkStartedAt)}` : `${store.steps.steps.toLocaleString('en-IN')} of ${store.stepGoal.toLocaleString('en-IN')} steps`}</Text>
                </View>
              </Pressable>
              <Button kind="soft" label={store.walkStartedAt ? 'Stop' : 'Start'} onPress={() => void (store.walkStartedAt ? store.stopWalk() : store.startWalk())} />
            </View>
          ) : null}
          {show.travel ? (
            <View style={s.row}>
              <Pressable style={s.health} onPress={onTravel} accessibilityRole="button" accessibilityLabel={`Travel. ${travelLine}. Open Travel`}>
                <Icon name="navigation" size={20} />
                <View>
                  <Text style={s.rowText}>Travel</Text>
                  <Text style={s.small}>{travelLine}</Text>
                </View>
              </Pressable>
              <Button kind="soft" label={trip ? 'Arrived' : 'Go'} onPress={trip ? () => void store.arrive() : onTravel} />
            </View>
          ) : null}
          {show.sleep ? (
            <View style={s.row}>
              <Pressable style={s.health} onPress={() => onHealth('sleep')} accessibilityRole="button" accessibilityLabel="Open Sleep">
                <Icon name="moon" size={20} />
                <View>
                  <Text style={s.rowText}>Sleep</Text>
                  <Text style={s.small}>{sleep.line}</Text>
                </View>
              </Pressable>
              {sleep.action ? <Button kind="soft" label={sleep.action.label} onPress={sleep.action.run} /> : null}
            </View>
          ) : null}
          {show.due ? (
            <View style={s.row}>
              <Pressable style={s.health} onPress={onDue} accessibilityRole="button" accessibilityLabel={`Bills and dates. ${billLine}. Open Bills and dates`}>
                <Icon name="calendar" size={20} tint={billsWaiting ? '#7A5410' : undefined} />
                <View style={{ flex: 1 }}>
                  <Text style={s.rowText}>Bills & dates</Text>
                  <Text style={[s.small, billsWaiting && { color: '#7A5410', fontWeight: '600' }]}>{billLine}</Text>
                </View>
              </Pressable>
              <Button kind="soft" label={store.dues.length ? 'Open' : 'Add'} onPress={onDue} />
            </View>
          ) : null}
          {show.work ? (
            <View style={s.row}>
              <Pressable style={s.health} onPress={onWork} accessibilityRole="button" accessibilityLabel={`Work timer. ${workLine}. Open Work timer`}>
                <Icon name="clock" size={20} />
                <View>
                  <Text style={s.rowText}>Work timer</Text>
                  <Text style={s.small}>{workLine}</Text>
                </View>
              </Pressable>
              <Button kind="soft" label="Open" onPress={onWork} />
            </View>
          ) : null}
          {showOffice ? (
            <View style={s.row}>
              <Pressable style={s.health} onPress={onOffice} accessibilityRole="button" accessibilityLabel={`Office. ${officeLine}. Open Office`}>
                <Icon name="briefcase" size={20} />
                <View>
                  <Text style={s.rowText}>Office</Text>
                  <Text style={s.small}>{officeLine}</Text>
                </View>
              </Pressable>
              {!record?.in ? <Button kind="soft" label="In" onPress={() => store.clockIn()} />
                : !record.out ? <Button kind="soft" label="Out" onPress={() => store.clockOut()} /> : null}
            </View>
          ) : null}
        </Card>
      ) : null}

      {sendDue(store.feedback, store.today) ? (
        <Card style={{ gap: space.sm }}>
          <Text style={s.rowText}>Send your feedback for the week?</Text>
          <Text style={s.small}>What you used and what you said. You see it all before it goes.</Text>
          <Button label="See and send" onPress={onFeedback} />
          <Button kind="soft" label="Not now" onPress={() => void store.remindFeedback(2)} />
        </Card>
      ) : null}

      {store.weeklyIsDue ? (
        <Card style={{ gap: space.sm }}>
          <Text style={s.rowText}>Your week is ready to review</Text>
          <Text style={s.small}>Weekly Reset takes about 3 minutes. See what worked and pick one change.</Text>
          <Button label="Start Weekly Reset" onPress={onWeekly} />
        </Card>
      ) : null}

      {store.weeklyPlan && (store.weeklyPlan.change || store.weeklyPlan.goals.length > 0) ? (
        <Card style={{ gap: space.sm }}>
          <Overline>This week</Overline>
          {store.weeklyPlan.change && store.weeklyPlan.change.id !== 'keep' ? <Text style={s.rowText}>{store.weeklyPlan.change.label}</Text> : null}
          {store.weeklyPlan.goals.length > 0 ? <Text style={s.small}>Focus: {store.weeklyPlan.goals.join(' · ')}</Text> : null}
        </Card>
      ) : null}

      {!store.weeklyPlan && store.profileGoals.length > 0 ? (
        <Card style={{ gap: space.sm }}>
          <Overline>Your focus</Overline>
          <Text style={s.small}>Focus: {store.profileGoals.join(' · ')}</Text>
        </Card>
      ) : null}

      {store.dayRecord ? (
        <Card style={s.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={s.rowText}>Day closed</Text>
            <Text style={s.small}>Tomorrow's plan is set. Rest well.</Text>
          </View>
          <Pressable onPress={onReset} accessibilityRole="button" accessibilityLabel="See tomorrow's plan"><Text style={s.link}>See plan</Text></Pressable>
        </Card>
      ) : null}
        </>}
      />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: { padding: space.lg, paddingTop: space.xl, gap: space.md, paddingBottom: 32, maxWidth: 720, width: '100%', alignSelf: 'center' },
  hero: { backgroundColor: color.accent, borderRadius: radius.xl, padding: space.xl, gap: space.sm },
  heroTitle: { color: '#fff', fontSize: 22, fontWeight: '600' },
  heroSub: { color: 'rgba(255,255,255,0.75)', fontSize: font.small },
  heroActions: { flexDirection: 'row', gap: space.sm, marginTop: space.sm, flexWrap: 'wrap' },
  h2: { fontSize: font.h2, fontWeight: '600', color: color.text },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
  box: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: color.border, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: color.ok, borderColor: color.ok },
  rowText: { fontSize: font.body, color: color.text },
  done: { color: color.text2, textDecorationLine: 'line-through' },
  small: { fontSize: font.small, color: color.text2 },
  link: { fontSize: font.small, color: color.text, textDecorationLine: 'underline', fontWeight: '500' },
  missRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 40 },
  warnTitle: { fontWeight: '600', color: '#7A5410' },
  warnSub: { color: '#7A5410', fontSize: font.small },
  tiles: { flexDirection: 'row', gap: space.sm },
  health: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 },
  tile: { flex: 1, backgroundColor: color.surface, borderRadius: radius.lg, padding: space.md, gap: 2, borderWidth: 1, borderColor: color.border },
  shortcut: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: space.md, backgroundColor: color.surface, borderRadius: radius.md, borderWidth: 1, borderColor: color.border },
  bell: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: color.bad, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  tileValue: { fontSize: 20, fontWeight: '700', color: color.text },
});
