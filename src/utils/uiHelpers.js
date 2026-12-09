/**
 * Shared UI helpers for deterministic roommate avatar colors and timeline grouping.
 */

export function getAvatarClass(name = '') {
  const str = String(name || 'U').trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return `rk-av-${hash % 6}`;
}

export function getDateGroupLabel(dateStr) {
  if (!dateStr) return 'Earlier';
  const today = new Date();
  const todayIso = today.toISOString().slice(0, 10);
  const yest = new Date(today);
  yest.setDate(yest.getDate() - 1);
  const yestIso = yest.toISOString().slice(0, 10);

  const normalized = String(dateStr).slice(0, 10);
  if (normalized === todayIso) return 'Today';
  if (normalized === yestIso) return 'Yesterday';

  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return 'Earlier';
  return parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}
