export const PRESET_COLORS = [
  '#f43f5e', // Rose
  '#ec4899', // Pink
  '#d946ef', // Fuchsia
  '#8b5cf6', // Violet
  '#3b82f6', // Blue
  '#06b6d4', // Cyan
  '#10b981', // Emerald
  '#f59e0b', // Amber
];

export const NOTE_COLORS = [
  { name: 'Yellow', bg: 'bg-amber-100', text: 'text-amber-900', border: 'border-amber-200', raw: '#FEF3C7' },
  { name: 'Blue', bg: 'bg-blue-100', text: 'text-blue-900', border: 'border-blue-200', raw: '#DBEAFE' },
  { name: 'Green', bg: 'bg-emerald-100', text: 'text-emerald-900', border: 'border-emerald-200', raw: '#D1FAE5' },
  { name: 'Purple', bg: 'bg-purple-100', text: 'text-purple-900', border: 'border-purple-200', raw: '#F3E8FF' },
  { name: 'Rose', bg: 'bg-rose-100', text: 'text-rose-900', border: 'border-rose-200', raw: '#FFE4E6' },
  { name: 'Orange', bg: 'bg-orange-100', text: 'text-orange-900', border: 'border-orange-200', raw: '#FFEDD5' },
];

const ADJECTIVES = [
  'Creative', 'Witty', 'Bold', 'Bright', 'Nimble', 'Clever', 'Agile', 'Vibrant',
  'Crafty', 'Inventive', 'Genius', 'Expressive', 'Dynamic', 'Radiant', 'Curious'
];

const NOUNS = [
  'Creator', 'Innovator', 'Designer', 'Maker', 'Architect', 'Artist', 'Catalyst',
  'Thinker', 'Visualizer', 'Strategist', 'Planner', 'Builder', 'Wizard', 'Dreamer'
];

export function generateRandomName(): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  return `${adj} ${noun}`;
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
