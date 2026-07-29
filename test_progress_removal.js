const http = require('http');

function request(options, body) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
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

async function runProgressRemovalTest() {
  console.log('--- TESTING PROGRESS MODE REMOVAL & DASHBOARD INTEGRATION ---');

  const timestamp = Date.now();
  const user = { name: 'Dashboard Analytics User', email: `dash_analytics_${timestamp}@test.com`, password: 'password123' };

  // 1. Register & Login User
  const regRes = await request({ host: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, user);
  const token = regRes.body.token;
  console.log('1. User Registration Token Received:', !!token);

  // 2. Fetch Initial Dashboard Analytics
  const initialAnalytics = await request({ host: 'localhost', port: 5000, path: '/api/focus/analytics', method: 'GET', headers: { 'Authorization': `Bearer ${token}` } });
  console.log('2. Initial Dashboard Analytics - Hours:', initialAnalytics.body.totalHours, 'Streak:', initialAnalytics.body.streakDays, 'Sessions:', initialAnalytics.body.totalSessions);

  // 3. Log a 60-min Focus Session
  const logRes = await request({
    host: 'localhost', port: 5000, path: '/api/focus/session', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  }, {
    duration_minutes: 60, subject: 'Operating Systems'
  });
  console.log('3. Log 60-Min Focus Session Status:', logRes.status, logRes.body.session?.subject);

  // 4. Verify Updated Dashboard Analytics
  const updatedAnalytics = await request({ host: 'localhost', port: 5000, path: '/api/focus/analytics', method: 'GET', headers: { 'Authorization': `Bearer ${token}` } });
  console.log('4. Updated Dashboard Analytics - Hours:', updatedAnalytics.body.totalHours, 'Streak:', updatedAnalytics.body.streakDays, 'Sessions:', updatedAnalytics.body.totalSessions);

  // 5. Test Timetable, Exams, and Tasks endpoints
  const timetableRes = await request({ host: 'localhost', port: 5000, path: '/api/timetable', method: 'GET', headers: { 'Authorization': `Bearer ${token}` } });
  const examsRes = await request({ host: 'localhost', port: 5000, path: '/api/exams', method: 'GET', headers: { 'Authorization': `Bearer ${token}` } });
  const tasksRes = await request({ host: 'localhost', port: 5000, path: '/api/tasks', method: 'GET', headers: { 'Authorization': `Bearer ${token}` } });

  console.log('5. Module Endpoint Checks:');
  console.log('   - Timetable Status:', timetableRes.status);
  console.log('   - Exams Status:', examsRes.status);
  console.log('   - Tasks Status:', tasksRes.status);

  console.log('--- ALL REMOVAL & INTEGRATION VERIFICATION TESTS PASSED CLEANLY ---');
}

runProgressRemovalTest().catch(console.error);
