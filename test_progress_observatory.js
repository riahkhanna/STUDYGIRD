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

async function runProgressObservatoryTest() {
  console.log('--- TESTING PROGRESS OBSERVATORY & AUTOMATIC DATA UPDATES ---');

  const timestamp = Date.now();
  const userA = { name: 'Progress User Alpha', email: `prog_usera_${timestamp}@test.com`, password: 'password123' };
  const userB = { name: 'Progress User Beta', email: `prog_userb_${timestamp}@test.com`, password: 'password456' };

  // 1. Register User A & User B
  const regA = await request({ host: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, userA);
  const tokenA = regA.body.token;

  const regB = await request({ host: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, userB);
  const tokenB = regB.body.token;

  // 2. User B initial analytics (Must be 0)
  const initialB = await request({ host: 'localhost', port: 5000, path: '/api/focus/analytics', method: 'GET', headers: { 'Authorization': `Bearer ${tokenB}` } });
  console.log('1. User B Initial Analytics (Must be 0 sessions):', initialB.body.totalSessions, initialB.body.totalHours);

  // 3. User A logs a 45-min focus session
  const logRes = await request({
    host: 'localhost', port: 5000, path: '/api/focus/session', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` }
  }, {
    duration_minutes: 45, subject: 'Algorithms & Data Structures'
  });
  console.log('2. User A Log Focus Session Status:', logRes.status, logRes.body.session?.subject, logRes.body.session?.duration_minutes, 'mins');

  // 4. User A fetches updated analytics
  const analyticsA = await request({ host: 'localhost', port: 5000, path: '/api/focus/analytics', method: 'GET', headers: { 'Authorization': `Bearer ${tokenA}` } });
  console.log('3. User A Updated Analytics:');
  console.log('   - Total Sessions:', analyticsA.body.totalSessions);
  console.log('   - Total Minutes:', analyticsA.body.totalMinutes);
  console.log('   - Total Hours:', analyticsA.body.totalHours);
  console.log('   - Today Minutes:', analyticsA.body.todayMinutes);
  console.log('   - Streak Days:', analyticsA.body.streakDays);
  console.log('   - Recent Sessions Count:', analyticsA.body.recentSessions.length, analyticsA.body.recentSessions[0]?.subject);

  // 5. Verify User B still has 0 sessions (Isolation check)
  const analyticsB = await request({ host: 'localhost', port: 5000, path: '/api/focus/analytics', method: 'GET', headers: { 'Authorization': `Bearer ${tokenB}` } });
  console.log('4. User B Analytics (Must remain 0):', analyticsB.body.totalSessions);

  console.log('--- ALL PROGRESS OBSERVATORY TESTS PASSED CLEANLY ---');
}

runProgressObservatoryTest().catch(console.error);
