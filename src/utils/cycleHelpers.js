export function getCurrentCalendarMonthId(now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function createEmptyCurrentCycle(now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const id = `${year}-${String(month).padStart(2, '0')}`;
  const monthLabel = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  return {
    id,
    monthLabel,
    totalRent: 0,
    splitCount: 1,
    members: [],
    expenses: [],
    exitPool: { name: '', given: 0, loan: 0, allocations: {} },
    paymentStatus: {},
    partialPayments: {},
    auditLogs: [],
  };
}

export function getNextMonthIdAndLabel(currentId) {
  const [yStr, mStr] = (currentId || createEmptyCurrentCycle().id).split('-');
  let year = Number(yStr);
  let month = Number(mStr) + 1;
  if (month > 12) {
    month = 1;
    year += 1;
  }
  const nextId = `${year}-${String(month).padStart(2, '0')}`;
  const dateObj = new Date(year, month - 1, 1);
  const monthLabel = dateObj.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  return { nextId, monthLabel };
}

/**
 * Selects the current calendar month automatically on login/load when available;
 * falls back to latest cycle <= current month, or latest cycle in the room.
 */
export function pickDefaultCycleIdForToday(cycles = [], now = new Date()) {
  if (!Array.isArray(cycles) || cycles.length === 0) {
    return getCurrentCalendarMonthId(now);
  }
  const currentId = getCurrentCalendarMonthId(now);
  const exactCurrent = cycles.find((c) => c?.id === currentId);
  if (exactCurrent) return exactCurrent.id;

  const sorted = [...cycles].sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const pastOrCurrent = sorted.filter((c) => String(c.id) <= currentId);
  if (pastOrCurrent.length > 0) {
    return pastOrCurrent[pastOrCurrent.length - 1].id;
  }
  return sorted[sorted.length - 1].id;
}
