// Which prayer reminders to set, each at the time of its own day. Tested by tests/logic.mjs.
export function planReminders(now, days, timesOf) {
  const list = [];
  for (let d = 0; d < days; d++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, 12);
    // a reminder already past would be shown at once
    for (const { key, time } of timesOf(date)) if (key !== 'sunrise' && time - now > 10000) list.push({ key, time });
  }
  return list;
}
