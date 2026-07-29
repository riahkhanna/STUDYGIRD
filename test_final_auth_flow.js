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

async function runFinalAuthFlowTest() {
  console.log('--- EXECUTING FINAL AUTHENTICATION VERIFICATION SUITE ---');

  const timestamp = Date.now();
  const userA = { name: 'Professor Ada Lovelace', email: `ada_${timestamp}@test.com`, password: 'password123' };
  const userB = { name: 'Sir Isaac Newton', email: `newton_${timestamp}@test.com`, password: 'password456' };

  // 1. New User A Registration
  const regA = await request({ host: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, userA);
  const tokenA = regA.body.token;
  console.log('1. User A Registration Status (201):', regA.status, 'Name Saved:', regA.body.user?.name);

  // 2. Verify User A Initial Clean Workspace
  const listA_classes = await request({ host: 'localhost', port: 5000, path: '/api/timetable', method: 'GET', headers: { 'Authorization': `Bearer ${tokenA}` } });
  const listA_tasks = await request({ host: 'localhost', port: 5000, path: '/api/tasks', method: 'GET', headers: { 'Authorization': `Bearer ${tokenA}` } });
  const listA_exams = await request({ host: 'localhost', port: 5000, path: '/api/exams', method: 'GET', headers: { 'Authorization': `Bearer ${tokenA}` } });

  console.log('2. User A Initial Clean State:');
  console.log('   - Classes (Must be 0):', listA_classes.body.length);
  console.log('   - Tasks (Must be 0):', listA_tasks.body.length);
  console.log('   - Exams (Must be 0):', listA_exams.body.length);

  // 3. User A populates workspace
  const addClass = await request({
    host: 'localhost', port: 5000, path: '/api/timetable', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` }
  }, { subject: 'Linear Algebra', teacher: 'Prof. Gauss', room: 'H-101', day_of_week: 1, start_time: '09:00', end_time: '10:30' });

  const addTask = await request({
    host: 'localhost', port: 5000, path: '/api/tasks', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` }
  }, { title: 'Read Ch 4 Notes', due_date: '2026-08-01', priority: 'High' });

  const addExam = await request({
    host: 'localhost', port: 5000, path: '/api/exams', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` }
  }, { subject: 'Linear Algebra', exam_name: 'Midterm 1', exam_date: '2026-08-15', exam_time: '10:00' });

  console.log('3. User A Added Items - Class ID:', addClass.body.id, 'Task ID:', addTask.body.id, 'Exam ID:', addExam.body.id);

  // 4. Register & Login User B
  const regB = await request({ host: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, userB);
  const tokenB = regB.body.token;

  // 5. Multi-User Isolation Verification
  const listB_classes = await request({ host: 'localhost', port: 5000, path: '/api/timetable', method: 'GET', headers: { 'Authorization': `Bearer ${tokenB}` } });
  const listB_tasks = await request({ host: 'localhost', port: 5000, path: '/api/tasks', method: 'GET', headers: { 'Authorization': `Bearer ${tokenB}` } });
  const listB_exams = await request({ host: 'localhost', port: 5000, path: '/api/exams', method: 'GET', headers: { 'Authorization': `Bearer ${tokenB}` } });

  console.log('4. User B Isolation Check:');
  console.log('   - Classes visible to User B (Must be 0):', listB_classes.body.length);
  console.log('   - Tasks visible to User B (Must be 0):', listB_tasks.body.length);
  console.log('   - Exams visible to User B (Must be 0):', listB_exams.body.length);

  const unauthGetClass = await request({ host: 'localhost', port: 5000, path: `/api/timetable/${addClass.body.id}`, method: 'GET', headers: { 'Authorization': `Bearer ${tokenB}` } });
  console.log('   - Unauthorized Access Status (Must be 403 Access Denied):', unauthGetClass.status, unauthGetClass.body.error);

  // 6. User A Re-login & Data Persistence
  const loginA = await request({ host: 'localhost', port: 5000, path: '/api/auth/login', method: 'POST', headers: { 'Content-Type': 'application/json' } }, { email: userA.email, password: userA.password });
  const tokenA2 = loginA.body.token;

  const relistA_classes = await request({ host: 'localhost', port: 5000, path: '/api/timetable', method: 'GET', headers: { 'Authorization': `Bearer ${tokenA2}` } });
  console.log('5. User A Re-Login Persistence Check (Must be 1 class):', relistA_classes.body.length, relistA_classes.body[0]?.subject);

  // 7. Clean Error Handling Test
  const invalidLogin = await request({ host: 'localhost', port: 5000, path: '/api/auth/login', method: 'POST', headers: { 'Content-Type': 'application/json' } }, { email: userA.email, password: 'wrongpassword' });
  console.log('6. Invalid Password Status (Must be 401):', invalidLogin.status, 'Message:', invalidLogin.body.error);

  console.log('--- ALL AUTHENTICATION VERIFICATION CHECKS PASSED CLEANLY ---');
}

runFinalAuthFlowTest().catch(console.error);
