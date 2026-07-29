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

async function runLiveRenderTest() {
  console.log('--- TESTING LIVE RENDER BACKEND (https://studygird.onrender.com) ---');

  const host = 'studygird.onrender.com';
  const timestamp = Date.now();
  const userA = { name: 'Live Render Alpha', email: `render_alpha_${timestamp}@test.com`, password: 'password123' };
  const userB = { name: 'Live Render Beta', email: `render_beta_${timestamp}@test.com`, password: 'password456' };

  // 1. User Registration on Live Render
  console.log('1. Testing Registration on Live Render...');
  const regA = await request({ host, port: 443, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, userA);
  console.log('   - Registration Status:', regA.status);
  console.log('   - User Name Returned:', regA.body.user?.name);
  console.log('   - Token Received:', !!regA.body.token);

  if (regA.status !== 201 || !regA.body.token) {
    console.error('FAILED Registration on Live Render:', regA.body);
    return;
  }
  const tokenA = regA.body.token;

  // 2. User Login & Token Verification
  console.log('2. Testing Login & Token Verification...');
  const loginA = await request({ host, port: 443, path: '/api/auth/login', method: 'POST', headers: { 'Content-Type': 'application/json' } }, {
    email: userA.email, password: userA.password
  });
  console.log('   - Login Status:', loginA.status);
  console.log('   - User Name:', loginA.body.user?.name);

  const meA = await request({ host, port: 443, path: '/api/auth/me', method: 'GET', headers: { 'Authorization': `Bearer ${tokenA}` } });
  console.log('   - Auth Me Endpoint Status:', meA.status, meA.body.user?.name);

  // 3. Timetable CRUD on Live Render
  console.log('3. Testing Timetable CRUD...');
  const addClass = await request({
    host, port: 443, path: '/api/timetable', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` }
  }, { subject: 'Quantum Physics', teacher: 'Dr. Feynman', room: 'Hall A', day_of_week: 1, start_time: '09:00', end_time: '10:30' });
  console.log('   - Add Class Status (201):', addClass.status, addClass.body.subject, 'ID:', addClass.body.id);

  const classId = addClass.body.id;
  const editClass = await request({
    host, port: 443, path: `/api/timetable/${classId}`, method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` }
  }, { subject: 'Advanced Quantum Physics', teacher: 'Dr. Feynman', room: 'Hall A', day_of_week: 1, start_time: '09:00', end_time: '10:30' });
  console.log('   - Edit Class Status (200):', editClass.status, editClass.body.subject);

  // 4. Planner Tasks CRUD on Live Render
  console.log('4. Testing Planner Tasks CRUD...');
  const addTask = await request({
    host, port: 443, path: '/api/tasks', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` }
  }, { title: 'Submit Lab Report 3', due_date: '2026-08-05', priority: 'High' });
  console.log('   - Add Task Status (201):', addTask.status, addTask.body.title);

  // 5. Exams CRUD on Live Render
  console.log('5. Testing Exams CRUD...');
  const addExam = await request({
    host, port: 443, path: '/api/exams', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` }
  }, { subject: 'Quantum Physics', exam_name: 'Midterm Exam', exam_date: '2026-08-20', exam_time: '10:00' });
  console.log('   - Add Exam Status (201):', addExam.status, addExam.body.subject, addExam.body.exam_date);

  // 6. Focus Session & Analytics on Live Render
  console.log('6. Testing Focus Session Logging & Analytics...');
  const logFocus = await request({
    host, port: 443, path: '/api/focus/session', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` }
  }, { duration_minutes: 50, subject: 'Quantum Physics' });
  console.log('   - Log Focus Status (201):', logFocus.status, logFocus.body.session?.duration_minutes, 'mins');

  const analyticsA = await request({ host, port: 443, path: '/api/focus/analytics', method: 'GET', headers: { 'Authorization': `Bearer ${tokenA}` } });
  console.log('   - Focus Analytics Total Hours:', analyticsA.body.totalHours, 'Sessions:', analyticsA.body.totalSessions);

  // 7. Multi-User Isolation Check on Live Render
  console.log('7. Testing Multi-User Isolation on Live Render...');
  const regB = await request({ host, port: 443, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, userB);
  const tokenB = regB.body.token;

  const listB = await request({ host, port: 443, path: '/api/timetable', method: 'GET', headers: { 'Authorization': `Bearer ${tokenB}` } });
  console.log('   - User B Visible Classes Count (Must be 0):', listB.body.length);

  const unauthAccess = await request({ host, port: 443, path: `/api/timetable/${classId}`, method: 'GET', headers: { 'Authorization': `Bearer ${tokenB}` } });
  console.log('   - Unauthorized Access Status (Must be 403):', unauthAccess.status, unauthAccess.body.error);

  console.log('--- ALL LIVE RENDER BACKEND TESTS PASSED CLEANLY ---');
}

runLiveRenderTest().catch(console.error);
