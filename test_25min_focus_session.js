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

async function test25MinFocusSession() {
  console.log('====================================================');
  console.log('EXECUTING 25-MINUTE FOCUS SESSION ACCEPTANCE SUITE');
  console.log('====================================================');

  const host = '127.0.0.1';
  const port = 5000;
  const timestamp = Date.now();
  const user = { name: '25Min Tester', email: `test25_${timestamp}@test.com`, password: 'password123' };

  // 1. Register User
  const reg = await request({ host, port, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, user);
  const token = reg.body.token;

  // 2. Check Initial Analytics (Fresh Account)
  console.log('\nSTEP 1 & 2: Checking initial fresh user analytics...');
  const initAnalytics = await request({ host, port, path: '/api/focus/analytics', method: 'GET', headers: { 'Authorization': `Bearer ${token}` } });
  console.log('Initial GET /api/focus/analytics Response:');
  console.dir(initAnalytics.body, { depth: null });

  // 3. Post 25-minute Focus Session (Simulating 25 min focus completion)
  console.log('\nSTEP 3: Sending POST /api/focus/session (duration_minutes: 25)...');
  const sessionRes = await request({
    host, port, path: '/api/focus/session', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  }, { duration_minutes: 25, subject: 'Maths 25-Min Session' });

  console.log('POST /api/focus/session Status (201):', sessionRes.status);
  console.dir(sessionRes.body, { depth: null });

  // 4. Fetch Analytics After 25-Minute Session
  console.log('\nSTEP 4 & 8: Fetching GET /api/focus/analytics after 25-min session...');
  const afterAnalytics = await request({ host, port, path: '/api/focus/analytics', method: 'GET', headers: { 'Authorization': `Bearer ${token}` } });
  console.log('GET /api/focus/analytics Response:');
  console.dir(afterAnalytics.body, { depth: null });

  console.log('\n--- DASHBOARD DISPLAY MAPPING VERIFICATION ---');
  console.log(`STREAK:   ${afterAnalytics.body.streakDays}d   [Expected: 1d]`);
  console.log(`HOURS:    ${afterAnalytics.body.todayHours}h  [Expected: 0.4h] (${afterAnalytics.body.todayMinutes} mins)`);
  console.log(`SESSIONS: ${afterAnalytics.body.todaySessions}    [Expected: 1]`);

  if (
    afterAnalytics.body.streakDays !== 1 ||
    parseFloat(afterAnalytics.body.todayHours) !== 0.4 ||
    afterAnalytics.body.todaySessions !== 1
  ) {
    throw new Error('25-minute focus session acceptance test failed!');
  }

  console.log('\n====================================================');
  console.log('25-MINUTE FOCUS SESSION ACCEPTANCE TEST PASSED 100%');
  console.log('====================================================');
}

test25MinFocusSession().catch(err => {
  console.error(err);
  process.exit(1);
});
