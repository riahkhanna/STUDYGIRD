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

async function testFocusAnalyticsAcceptance() {
  console.log('====================================================');
  console.log('EXECUTING FOCUS & STUDY ANALYTICS ACCEPTANCE SUITE');
  console.log('====================================================');

  const host = '127.0.0.1';
  const port = 5000;
  const timestamp = Date.now();
  const user = { name: 'Analytics Tester', email: `ana_${timestamp}@test.com`, password: 'password123' };

  // 1. Register User
  const reg = await request({ host, port, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, user);
  const token = reg.body.token;

  // Initial Analytics Check (Fresh User)
  console.log('\n--- FRESH USER ANALYTICS CHECK ---');
  const initialAnalytics = await request({ host, port, path: '/api/focus/analytics', method: 'GET', headers: { 'Authorization': `Bearer ${token}` } });
  console.log('Initial State:', {
    todayMinutes: initialAnalytics.body.todayMinutes,
    todaySessions: initialAnalytics.body.todaySessions,
    todayHoursFormatted: initialAnalytics.body.todayHoursFormatted,
    streakDays: initialAnalytics.body.streakDays
  });

  if (initialAnalytics.body.todayMinutes !== 0 || initialAnalytics.body.streakDays !== 0) {
    throw new Error('Fresh user analytics should be 0!');
  }

  // TEST 1: Log 1 minute focus session today
  console.log('\n--- TEST 1: Logging 1 minute Focus Session ---');
  const log1 = await request({
    host, port, path: '/api/focus/session', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  }, { duration_minutes: 1, subject: 'Maths Focus' });

  console.log('Logged Session 1 Status:', log1.status);

  const analyticsAfter1 = await request({ host, port, path: '/api/focus/analytics', method: 'GET', headers: { 'Authorization': `Bearer ${token}` } });
  console.log('Analytics After Session 1:', {
    todayMinutes: analyticsAfter1.body.todayMinutes,
    todaySessions: analyticsAfter1.body.todaySessions,
    todayHoursFormatted: analyticsAfter1.body.todayHoursFormatted,
    streakDays: analyticsAfter1.body.streakDays
  });

  if (analyticsAfter1.body.todayMinutes !== 1 || analyticsAfter1.body.todaySessions !== 1 || analyticsAfter1.body.streakDays !== 1) {
    throw new Error('Test 1 failed! Expected todayMinutes=1, todaySessions=1, streakDays=1');
  }

  // TEST 3: Log another focus session (30 mins) on same day
  console.log('\n--- TEST 3: Logging second Focus Session (30 mins) on same day ---');
  const log2 = await request({
    host, port, path: '/api/focus/session', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  }, { duration_minutes: 30, subject: 'Physics Revision' });

  const analyticsAfter2 = await request({ host, port, path: '/api/focus/analytics', method: 'GET', headers: { 'Authorization': `Bearer ${token}` } });
  console.log('Analytics After Session 2 (Same Day):', {
    todayMinutes: analyticsAfter2.body.todayMinutes,
    todaySessions: analyticsAfter2.body.todaySessions,
    todayHoursFormatted: analyticsAfter2.body.todayHoursFormatted,
    streakDays: analyticsAfter2.body.streakDays
  });

  if (analyticsAfter2.body.todayMinutes !== 31 || analyticsAfter2.body.todaySessions !== 2 || analyticsAfter2.body.streakDays !== 1) {
    throw new Error('Test 3 failed! Expected todayMinutes=31, todaySessions=2, streakDays=1');
  }

  console.log('\n====================================================');
  console.log('ALL FOCUS ANALYTICS ACCEPTANCE TESTS PASSED PERFECTLY!');
  console.log('====================================================');
}

testFocusAnalyticsAcceptance().catch(err => {
  console.error(err);
  process.exit(1);
});
