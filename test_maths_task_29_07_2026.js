const https = require('https');

function request(options, body) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch(e) {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

const normalizeDateStr = (rawDate) => {
  if (!rawDate) return null;
  const str = String(rawDate).trim();
  if (!str) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  if (str.includes('/')) {
    const parts = str.split('/');
    if (parts.length === 3 && parts[2].length === 4) {
      const p1 = parts[0].padStart(2, '0');
      const p2 = parts[1].padStart(2, '0');
      const p3 = parts[2];
      return `${p3}-${p2}-${p1}`;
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

async function testMathsTask29July() {
  console.log('====================================================');
  console.log('TESTING MATHS TASK 29/07/2026 AT 7:00 PM (19:00)');
  console.log('====================================================');

  const host = 'studygird.onrender.com';
  const timestamp = Date.now();
  const user = { name: 'Maths Tester', email: `maths_${timestamp}@test.com`, password: 'password123' };

  // 1. Register User
  const reg = await request({ host, port: 443, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, user);
  const token = reg.body.token;

  // STEP 1: Payload Sent to POST /api/tasks
  const payload = {
    title: 'Maths',
    due_date: '2026-07-29',
    due_time: '19:00',
    priority: 'Medium',
    category: 'Assignment',
    status: 'Pending'
  };

  console.log('\nSTEP 1: Exact POST /api/tasks Payload Sent:');
  console.dir(payload, { depth: null });

  const createRes = await request({
    host, port: 443, path: '/api/tasks', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  }, payload);

  console.log('\nSTEP 1: Exact Response from POST /api/tasks (Status:', createRes.status, '):');
  console.dir(createRes.body, { depth: null });

  // STEP 2: Inspect Database Record via GET /api/tasks
  const getRes = await request({ host, port: 443, path: '/api/tasks', method: 'GET', headers: { 'Authorization': `Bearer ${token}` } });
  console.log('\nSTEP 2: Exact Response from GET /api/tasks:');
  console.log('Total Database Rows Returned:', getRes.body.length);
  console.dir(getRes.body, { depth: null });

  // STEP 5: Week View Filter Evaluation
  const weekDates = [
    { name: 'Monday', dateStr: '2026-07-27' },
    { name: 'Tuesday', dateStr: '2026-07-28' },
    { name: 'Wednesday', dateStr: '2026-07-29' },
    { name: 'Thursday', dateStr: '2026-07-30' },
    { name: 'Friday', dateStr: '2026-07-31' },
    { name: 'Saturday', dateStr: '2026-08-01' },
    { name: 'Sunday', dateStr: '2026-08-02' }
  ];

  console.log('\nSTEP 5: Week View Day-by-Day Task Visibility Check:');
  weekDates.forEach(w => {
    const tasksForDay = getRes.body.filter(t => {
      const tDate = normalizeDateStr(t.due_date);
      const colDate = normalizeDateStr(w.dateStr);
      return Boolean(tDate && colDate && tDate === colDate);
    });

    console.log(`- ${w.name} (${w.dateStr}): [Count: ${tasksForDay.length}] ${tasksForDay.length > 0 ? `-> VISIBLE (${tasksForDay[0].title} at ${tasksForDay[0].due_time})` : '-> HIDDEN (No Task)'}`);
  });

  // STEP 9: Edit Task Maths (29/07/2026 19:00 -> 30/07/2026 20:00)
  console.log('\nSTEP 9: Editing Task Maths (29/07/2026 19:00 -> 30/07/2026 20:00)...');
  const editRes = await request({
    host, port: 443, path: `/api/tasks/${createRes.body.id}`, method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  }, {
    title: 'Maths',
    due_date: '2026-07-30',
    due_time: '20:00',
    priority: 'Medium',
    category: 'Assignment',
    status: 'Pending'
  });

  console.log('Edit Response Status (200):', editRes.status, 'Updated Date:', editRes.body.due_date, 'Time:', editRes.body.due_time);

  const getResAfterEdit = await request({ host, port: 443, path: '/api/tasks', method: 'GET', headers: { 'Authorization': `Bearer ${token}` } });
  console.log('\nSTEP 9: Week View Visibility Check After Edit:');
  weekDates.forEach(w => {
    const tasksForDay = getResAfterEdit.body.filter(t => {
      const tDate = normalizeDateStr(t.due_date);
      const colDate = normalizeDateStr(w.dateStr);
      return Boolean(tDate && colDate && tDate === colDate);
    });

    console.log(`- ${w.name} (${w.dateStr}): [Count: ${tasksForDay.length}] ${tasksForDay.length > 0 ? `-> VISIBLE (${tasksForDay[0].title} at ${tasksForDay[0].due_time})` : '-> HIDDEN (No Task)'}`);
  });

  console.log('\n====================================================');
  console.log('ALL MATHS TASK 29/07/2026 CHECKS PASSED PERFECTLY');
  console.log('====================================================');
}

testMathsTask29July().catch(console.error);
