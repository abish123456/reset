import { dayLabel, monthDays, shiftMonth, shortDate, weekdayOf } from '@reset/core';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { color, font, radius, space } from '../theme';
import { Icon, type IconName } from './ui';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** One month at a time, with year jumps for things like a licence that lasts for years. */
export function DatePicker({ value, today, onChange }: { value: string; today: string; onChange: (day: string) => void }) {
  const [month, setMonth] = useState(value.slice(0, 7));
  const days = monthDays(month);
  const blanks = (weekdayOf(days[0]!) + 6) % 7; // Monday first.
  const arrow = (icon: IconName, label: string, by: number) => (
    <Pressable onPress={() => setMonth(shiftMonth(month, by))} accessibilityRole="button" accessibilityLabel={label} style={s.arrow}><Icon name={icon} size={20} /></Pressable>
  );
  return (
    <View style={{ gap: space.sm }}>
      <Text style={s.chosen}>{dayLabel(value, today) === 'Today' ? 'Today, ' : ''}{shortDate(value, today)}</Text>
      <View style={s.head}>
        {arrow('chevrons-left', 'Previous year', -12)}
        {arrow('chevron-left', 'Previous month', -1)}
        <Text style={s.month}>{MONTHS[Number(month.slice(5)) - 1]} {month.slice(0, 4)}</Text>
        {arrow('chevron-right', 'Next month', 1)}
        {arrow('chevrons-right', 'Next year', 12)}
      </View>
      <View style={s.grid}>
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((w) => <Text key={w} style={[s.cell, s.weekday]}>{w}</Text>)}
        {Array.from({ length: blanks }, (_, i) => <View key={`b${i}`} style={s.cell} />)}
        {days.map((day) => (
          <View key={day} style={s.cell}>
            <Pressable onPress={() => onChange(day)} accessibilityRole="button" accessibilityState={{ selected: day === value }} accessibilityLabel={`Date ${day}`} style={[s.day, day === today && s.today, day === value && s.on]}>
              <Text style={[s.num, day < today && { color: color.text2 }, day === value && { color: '#fff', fontWeight: '700' }]}>{Number(day.slice(8))}</Text>
            </Pressable>
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  chosen: { fontSize: font.body, fontWeight: '600', color: color.text },
  head: { flexDirection: 'row', alignItems: 'center' },
  arrow: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  month: { flex: 1, textAlign: 'center', fontSize: font.body, fontWeight: '600', color: color.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, padding: 2 },
  weekday: { textAlign: 'center', fontSize: 11, color: color.text2 },
  day: { minHeight: 40, borderRadius: radius.md - 4, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 1, borderColor: color.text },
  on: { backgroundColor: color.accent },
  num: { fontSize: 14, color: color.text },
});
