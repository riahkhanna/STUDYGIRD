const normalizeDateStr = (rawDate) => {
  if (!rawDate) return null;
  const str = String(rawDate).trim();
  if (!str) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }

  if (str.includes('/')) {
    const parts = str.split('/');
    if (parts.length === 3 && parts[2].length === 4) {
      const p1 = parts[0].padStart(2, '0');
      const p2 = parts[1].padStart(2, '0');
      const p3 = parts[2];
      return Number(p1) > 12 ? `${p3}-${p2}-${p1}` : `${p3}-${p2}-${p1}`;
    }
  }

  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  return null;
};

const getLocalDateStr = (dObj) => {
  const d = new Date(dObj);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getWeekDates = (currentDate) => {
  const d = new Date(currentDate);
  const day = d.getDay(); // 0 is Sunday
  const diffToMon = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.getFullYear(), d.getMonth(), diffToMon);

  return Array.from({ length: 7 }).map((_, i) => {
    const dayDate = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    return {
      dateObj: dayDate,
      dateStr: getLocalDateStr(dayDate),
      dayOfWeek: dayDate.getDay()
    };
  });
};

// TEST SCENARIO: User creates "Maths" task for Wednesday 29/07/2026
const testTask = {
  id: 'task-maths',
  title: 'Maths',
  due_date: '2026-07-29',
  due_time: '19:00'
};

const selectedDate = new Date(2026, 6, 29); // 29 July 2026
const week = getWeekDates(selectedDate);

console.log('=== STRICT DATE ISOLATION TEST ===');
console.log('Task Created:', testTask.title, 'Due Date:', testTask.due_date, 'Time:', testTask.due_time);
console.log('\nWeek Dates Generated:');
week.forEach(w => console.log(`- ${w.dateStr} (${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][w.dayOfWeek]})`));

console.log('\nEvaluating Task Presence Across Each Day of Week:');
week.forEach(w => {
  const tDate = normalizeDateStr(testTask.due_date);
  const colDate = normalizeDateStr(w.dateStr);
  const isMatch = Boolean(tDate && colDate && tDate === colDate);

  console.log(`- Column ${w.dateStr} (${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][w.dayOfWeek]}): ${isMatch ? 'MATCH (TASK VISIBLE)' : 'NO MATCH (HIDDEN)'}`);
});
