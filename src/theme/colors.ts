/** Sales Pulse 365 palette. Keys match the design tokens used across screens. */
export const colors = {
  deep: '#1B8174',
  green: '#1A7F71',
  green2: '#26A699',
  gold: '#D9981F',
  goldSoft: '#FFF0D1',
  bg: '#F3F1EA',
  card: '#FFFFFF',
  ink: '#16241D',
  mute: '#6B7A71',
  line: '#E4DDCB',
  ok: '#17603B',
  okBg: '#E3F1E8',
  warn: '#7A5200',
  warnBg: '#FFF0D1',
  bad: '#9A2417',
  badBg: '#FDEDEA',
  blue: '#2457A6',
  blueBg: '#E6EEF9',
  /** Soft card tints, used in rotation by KPI tiles. */
  tint: ['#F6FAF7', '#FFF8EA', '#EEF4FB', '#FDF1EE'],

  // Extras used by the shared components
  white: '#FFFFFF',
  goldInk: '#2B1D00',
  headerSub: '#D9F1EC',
  fieldBorder: '#CFC7B0',
  placeholder: '#A39C86',
  pressed: '#F4F0E4',
  neutralPill: '#EEE9DA',
  tabInactive: '#8A9A94',
  tabBorder: '#E3ECEA',
  overlay: 'rgba(0,0,0,0.67)',
  /** Header gradient: the deep teal, lit slightly from the top-left. */
  headerGradient: ['#209486', '#1B8174', '#156B60'],
} as const;

export type ColorName = keyof typeof colors;
