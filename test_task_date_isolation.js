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
  const monday = new Date(d.setDate(diffToMon));

  return Array.from({ length: 7 }).map((_, i) => {
    const dayDate = new Date(monday);
    dayDate.setDate(monday.getDate() + i);
    return {
      dateObj: dayDate,
      dateStr: getLocalDateStr(dayDate),
      dayOfWeek: dayDate.getDay()
    };
  });
};

// TEST SCENARIO
const today = new Date('2026-07-29T12:00:00'); // Wednesday
const week = getWeekDates(today);

console.log('Week dates generated:');
week.forEach(w => console.log(`- Day ${w.dayOfWeek}: ${w.dateStr}`));

const wednesdayTask = { id: 'task-1', title: 'Python Assignment', due_date: '2026-07-29' };
const mondayTask = { id: 'task-2', title: 'UI Assignment', due_date: '2026-07-27' };
const fridayTask = { id: 'task-3', title: 'Revise Exam', due_date: '2026-07-31' };

const allTasks = [wednesdayTask, mondayTask, fridayTask];

console.log('\nTesting Task Isolation per Day Column:');
week.forEach(w => {
  const tasksForColumn = allTasks.filter(t => t.due_date === w.dateStr);
  console.log(`Column ${w.dateStr} (Day ${w.dayOfWeek}): [${tasksForColumn.map(t => t.title).join(', ')}]`);
});
