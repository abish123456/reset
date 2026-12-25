/** Design tokens, copied from the Figma key screens and the HTML prototype. One place to change the look. */
export const color = {
  bg: '#F7F7F5',
  surface: '#FFFFFF',
  muted: '#F0F0EE',
  text: '#171717',
  text2: '#6B6B6B',
  accent: '#252525',
  off: '#C9C9C4', // the track of a switch that is off
  border: '#E8E8E5',
  ok: '#26845B',
  okSoft: '#E4F2EB',
  warn: '#D69A35',
  warnSoft: '#FBF1DC',
  bad: '#C94B4B',
  badSoft: '#F8E5E5',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { md: 14, lg: 20, xl: 28, pill: 999 } as const;
export const font = { body: 15, small: 13, title: 28, h2: 18 } as const;
