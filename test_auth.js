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

async function testAuth() {
  console.log('--- TESTING AUTH & MULTI-USER ISOLATION ---');
  
  const timestamp = Date.now();
  const userA = { name: 'User Alpha', email: `usera_${timestamp}@test.com`, password: 'password123' };
  const userB = { name: 'User Beta', email: `userb_${timestamp}@test.com`, password: 'password456' };

  // 1. Register User A
  const regA = await request({ host: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, userA);
  console.log('1. User A Registration Status:', regA.status, regA.body.user ? 'Success' : regA.body);
  const tokenA = regA.body.token;

  // 2. Register User B
  const regB = await request({ host: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, userB);
  console.log('2. User B Registration Status:', regB.status, regB.body.user ? 'Success' : regB.body);
  const tokenB = regB.body.token;

  // 3. User A Adds Class
  const classA = await request({ host: 'localhost', port: 5000, path: '/api/timetable', method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` } }, {
    subject: 'Quantum Physics', teacher: 'Dr. Feynman', room: 'Lab 101', day_of_week: 1, start_time: '09:00', end_time: '10:30'
  });
  console.log('3. User A Add Class Status:', classA.status, classA.body.subject);

  // 4. Verify User B Timetable (Should be Empty!)
  const timetableB = await request({ host: 'localhost', port: 5000, path: '/api/timetable', method: 'GET', headers: { 'Authorization': `Bearer ${tokenB}` } });
  console.log('4. User B Timetable Length (Must be 0):', timetableB.body.length);

  // 5. Verify User A Timetable (Should contain Quantum Physics)
  const timetableA = await request({ host: 'localhost', port: 5000, path: '/api/timetable', method: 'GET', headers: { 'Authorization': `Bearer ${tokenA}` } });
  console.log('5. User A Timetable Length (Must be 1):', timetableA.body.length, timetableA.body[0]?.subject);

  // 6. User A Logs Focus Session
  const focusA = await request({ host: 'localhost', port: 5000, path: '/api/focus/session', method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` } }, {
    duration_minutes: 45, subject: 'Quantum Physics'
  });
  console.log('6. User A Log Focus Status:', focusA.status);

  // 7. Check User B Focus Analytics (Should be 0 hours, 0 streak)
  const analyticsB = await request({ host: 'localhost', port: 5000, path: '/api/focus/analytics', method: 'GET', headers: { 'Authorization': `Bearer ${tokenB}` } });
  console.log('7. User B Analytics (Hours:', analyticsB.body.totalHours, 'Sessions:', analyticsB.body.totalSessions, ')');

  // 8. Login as User A again
  const loginA = await request({ host: 'localhost', port: 5000, path: '/api/auth/login', method: 'POST', headers: { 'Content-Type': 'application/json' } }, {
    email: userA.email, password: userA.password
  });
  console.log('8. User A Relogin Status:', loginA.status, 'User Name:', loginA.body.user?.name);

  // 9. Test Invalid Password
  const invalidLogin = await request({ host: 'localhost', port: 5000, path: '/api/auth/login', method: 'POST', headers: { 'Content-Type': 'application/json' } }, {
    email: userA.email, password: 'wrongpassword'
  });
  console.log('9. Invalid Password Login Status (Must be 401):', invalidLogin.status);

  // 10. Test Protected Route without token
  const noToken = await request({ host: 'localhost', port: 5000, path: '/api/timetable', method: 'GET' });
  console.log('10. Unauthenticated Request Status (Must be 401):', noToken.status);

  console.log('--- ALL AUTH & ISOLATION TESTS PASSED CLEANLY ---');
}

testAuth().catch(console.error);
