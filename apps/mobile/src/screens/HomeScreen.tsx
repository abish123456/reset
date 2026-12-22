import { FOCUS_GOAL_MIN, bigThree, daysBetween, essentials, focusLabel, greeting, inr, longDate, type Task } from '@reset/core';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Button, Card, Icon, Overline, ScreenTitle } from '../components/ui';
import { WATER_GOAL, useStore } from '../data/store';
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

export function HomeScreen({ onAdd, onOpenTasks, onWhy, onReset, onFocus, onMoney, onWeekly, onNotifications }: { onAdd: () => void; onOpenTasks: () => void; onWhy: (id: string) => void; onReset: () => void; onFocus: () => void; onMoney: () => void; onWeekly: () => void; onNotifications: () => void }) {
  const store = useStore();
  const now = new Date();
  const big = store.badDay ? essentials(store.tasks, store.today) : bigThree(store.tasks, { badDay: false, today: store.today });
  const doneBig = big.filter((t) => t.status === 'done').length;
  const hero = store.whatNow;

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <ScreenTitle
        overline={longDate(now)}
        title={`${greeting(now.getHours())}`}
        right={
          <Pressable onPress={onNotifications} accessibilityRole="button" accessibilityLabel={store.unread ? `Notifications, ${store.unread} unread` : 'Notifications'} style={s.bell}>
            <Icon name="bell" size={20} />
            {store.unread > 0 ? <View style={s.badge}><Text style={s.badgeText}>{store.unread > 9 ? '9+' : store.unread}</Text></View> : null}
          </Pressable>
        }
      />

      <View style={s.hero}>
        <Overline light>{store.badDay ? 'Bad Day Mode' : 'What now'}</Overline>
        {hero ? (
          <>
            <Text style={s.heroTitle} accessibilityRole="header">{hero.title}</Text>
            {dueText(hero, store.today) ? <Text style={s.heroSub}>{dueText(hero, store.today)}</Text> : null}
            {hero.minimumVersion ? <Text style={s.heroSub}>Smallest version: {hero.minimumVersion}</Text> : null}
            <View style={s.heroActions}>
              <Button kind="onDark" icon="play" label="Just start · 5 min" onPress={async () => { await store.startTask(hero.id); await store.startFocus(hero.title, hero.id, 5); }} />
              <Button kind="ghostOnDark" label="Show another" onPress={store.showAnother} />
            </View>
          </>
        ) : (
          <>
            <Text style={s.heroTitle}>{store.badDay ? 'Just the essentials today' : 'Nothing planned yet'}</Text>
            <Text style={s.heroSub}>{store.badDay ? 'Nothing essential is waiting. Rest counts, and everything else is safe.' : 'Add one small thing to begin.'}</Text>
            <View style={s.heroActions}>
              {store.badDay
                ? <Button kind="ghostOnDark" label="Choose essentials" onPress={onOpenTasks} />
                : <Button kind="onDark" icon="plus" label="Add a task" onPress={onAdd} />}
            </View>
          </>
        )}
      </View>

      <View style={s.rowBetween}>
        <Text style={s.h2} accessibilityRole="header">{store.badDay ? 'Essentials' : "Today's Big 3"}</Text>
        {big.length ? <Text style={s.small}>{doneBig} of {big.length} done</Text> : null}
      </View>
      <Card style={{ paddingVertical: space.sm }}>
        {big.length ? (
          big.map((t) => (
            <Pressable key={t.id} onPress={() => store.toggleDone(t.id)} style={s.row} accessibilityRole="checkbox" accessibilityState={{ checked: t.status === 'done' }} accessibilityLabel={t.title}>
              <View style={[s.box, t.status === 'done' && s.boxOn]}>{t.status === 'done' ? <Icon name="check" size={14} tint="#fff" /> : null}</View>
              <View style={{ flex: 1 }}>
                <Text style={[s.rowText, t.status === 'done' && s.done]}>{t.title}</Text>
                {t.status !== 'done' && dueText(t, store.today) ? <Text style={s.small}>{dueText(t, store.today)}</Text> : null}
              </View>
            </Pressable>
          ))
        ) : (
          <View style={{ padding: space.md, gap: space.sm }}>
            <Text style={s.rowText}>{store.badDay ? 'Only essentials show here. Mark a task essential from the Tasks screen.' : 'Pick up to three things that matter today.'}</Text>
            {!store.badDay ? <Button kind="soft" label="Add one" onPress={onAdd} /> : null}
          </View>
        )}
        <Pressable onPress={onOpenTasks} accessibilityRole="button" accessibilityLabel="See all tasks" style={{ paddingHorizontal: space.md, paddingVertical: space.sm }}>
          <Text style={s.link}>See all tasks</Text>
        </Pressable>
      </Card>

      {!store.badDay && store.missed.length > 0 ? (
        <Card tone="warn">
          <View style={s.row}>
            <Icon name="alert-circle" size={20} tint="#7A5410" />
            <View style={{ flex: 1 }}>
              <Text style={s.warnTitle}>{store.missed.length} missed today</Text>
            </View>
          </View>
          {store.missed.map((t) => (
            <Pressable key={t.id} onPress={() => onWhy(t.id)} accessibilityRole="button" accessibilityLabel={`Why was ${t.title} missed?`} style={s.missRow}>
              <Text style={s.warnSub}>{t.title}</Text>
              <Text style={[s.warnSub, { textDecorationLine: 'underline', fontWeight: '600' }]}>Why?</Text>
            </Pressable>
          ))}
          <Button kind="soft" label="Review in Daily Reset" onPress={onReset} />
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
      ) : now.getHours() >= 18 ? (
        <Card style={{ gap: space.sm }}>
          <Text style={s.rowText}>Ready to close the day?</Text>
          <Text style={s.small}>Daily Reset takes about 2 minutes. Open items move on, nothing is lost.</Text>
          <Button label="Start Daily Reset" onPress={onReset} />
        </Card>
      ) : null}

      <View style={s.tiles}>
        <Pressable style={s.tile} onPress={() => store.addWater()} accessibilityRole="button" accessibilityLabel={`Water ${store.water} of ${WATER_GOAL}. Tap to add a glass`}>
          <Text style={s.small}>Water</Text>
          <Text style={s.tileValue}>{store.water} / {WATER_GOAL}</Text>
          <Text style={s.small}>tap to add</Text>
        </Pressable>
        <Pressable style={s.tile} onPress={onFocus} accessibilityRole="button" accessibilityLabel={`Focus ${focusLabel(store.focusToday)} of ${focusLabel(FOCUS_GOAL_MIN)}. Open Focus`}>
          <Text style={s.small}>Focus</Text><Text style={s.tileValue}>{focusLabel(store.focusToday)}</Text><Text style={s.small}>of {focusLabel(FOCUS_GOAL_MIN)}</Text>
        </Pressable>
        <Pressable style={s.tile} onPress={onMoney} accessibilityRole="button" accessibilityLabel={`Spent ${inr(store.spentToday)} of ${inr(store.money.dailyLimit)} today. Open Money`}><Text style={s.small}>Spent</Text><Text style={s.tileValue}>{inr(store.spentToday)}</Text><Text style={s.small}>of {inr(store.money.dailyLimit)}</Text></Pressable>
      </View>

      <Card style={s.rowBetween}>
        <View style={{ flex: 1 }}>
          <Text style={s.rowText}>Bad Day Mode</Text>
          <Text style={s.small}>Essentials only, streaks protected</Text>
        </View>
        <Switch value={store.badDay} onValueChange={store.setBadDay} trackColor={{ true: color.accent }} accessibilityLabel="Bad Day Mode" />
      </Card>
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
  tile: { flex: 1, backgroundColor: color.surface, borderRadius: radius.lg, padding: space.md, gap: 2, borderWidth: 1, borderColor: color.border },
  bell: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.surface, borderWidth: 1, borderColor: color.border, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: color.bad, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  tileValue: { fontSize: 20, fontWeight: '700', color: color.text },
});
