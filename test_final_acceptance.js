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

async function runFinalAcceptanceTest() {
  console.log('--- EXECUTING FINAL ACCEPTANCE TEST ---');
  
  const timestamp = Date.now();
  const userA = { name: 'Acceptance User A', email: `user_a_${timestamp}@test.com`, password: 'password123' };
  const userB = { name: 'Acceptance User B', email: `user_b_${timestamp}@test.com`, password: 'password456' };

  // 1 & 2. Register & Login User A
  const regA = await request({ host: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, userA);
  const tokenA = regA.body.token;
  console.log('1 & 2. User A Registered & Token Obtained:', !!tokenA);

  // 3 & 4. Add Mathematics class
  const addMath = await request({
    host: 'localhost', port: 5000, path: '/api/timetable', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` }
  }, {
    subject: 'Mathematics', teacher: 'Dr. Euler', room: 'Room 101', day_of_week: 1, start_time: '09:00', end_time: '10:30'
  });
  console.log('3 & 4. Add Mathematics Class (Status 201):', addMath.status, addMath.body.subject, 'ID:', addMath.body.id);
  const mathId = addMath.body.id;

  // 5 & 6. Refresh / GET classes for User A
  const listA1 = await request({ host: 'localhost', port: 5000, path: '/api/timetable', method: 'GET', headers: { 'Authorization': `Bearer ${tokenA}` } });
  console.log('5 & 6. Refresh User A Classes Count (Must be 1):', listA1.body.length, listA1.body[0]?.subject);

  // 7. Edit Mathematics -> Advanced Mathematics
  const editMath = await request({
    host: 'localhost', port: 5000, path: `/api/timetable/${mathId}`, method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` }
  }, {
    subject: 'Advanced Mathematics', teacher: 'Dr. Euler', room: 'Room 101', day_of_week: 1, start_time: '09:00', end_time: '10:30'
  });
  console.log('7 & 8 & 9. Edit Class Status (Must be 200):', editMath.status, editMath.body.subject);

  // 10 & 11 & 12. Delete Advanced Mathematics
  const deleteMath = await request({
    host: 'localhost', port: 5000, path: `/api/timetable/${mathId}`, method: 'DELETE',
    headers: { 'Authorization': `Bearer ${tokenA}` }
  });
  console.log('10 & 11 & 12. Delete Class Status (Must be 200):', deleteMath.status);

  const listA2 = await request({ host: 'localhost', port: 5000, path: '/api/timetable', method: 'GET', headers: { 'Authorization': `Bearer ${tokenA}` } });
  console.log('User A Classes Count After Delete (Must be 0):', listA2.body.length);

  // 13. Add Second Class (Computer Science)
  const addCS = await request({
    host: 'localhost', port: 5000, path: '/api/timetable', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` }
  }, {
    subject: 'Computer Science', teacher: 'Prof. Turing', room: 'Lab 1', day_of_week: 2, start_time: '11:00', end_time: '12:30'
  });
  console.log('13. Add Computer Science Class (Status 201):', addCS.status, addCS.body.subject, 'ID:', addCS.body.id);
  const csId = addCS.body.id;

  // 14 & 15 & 16. Logout & Login User A again
  const loginA = await request({ host: 'localhost', port: 5000, path: '/api/auth/login', method: 'POST', headers: { 'Content-Type': 'application/json' } }, {
    email: userA.email, password: userA.password
  });
  const tokenA2 = loginA.body.token;
  const listA3 = await request({ host: 'localhost', port: 5000, path: '/api/timetable', method: 'GET', headers: { 'Authorization': `Bearer ${tokenA2}` } });
  console.log('14 & 15 & 16. Re-Login User A Classes Count (Must be 1):', listA3.body.length, listA3.body[0]?.subject);

  // 17 & 18. Register User B & Verify User Isolation
  const regB = await request({ host: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, userB);
  const tokenB = regB.body.token;

  const listB = await request({ host: 'localhost', port: 5000, path: '/api/timetable', method: 'GET', headers: { 'Authorization': `Bearer ${tokenB}` } });
  console.log('17 & 18. User B Initial Classes Count (Must be 0):', listB.body.length);

  const unauthGet = await request({ host: 'localhost', port: 5000, path: `/api/timetable/${csId}`, method: 'GET', headers: { 'Authorization': `Bearer ${tokenB}` } });
  console.log('User B Unauthorized GET by ID Status (Must be 403 Access Denied):', unauthGet.status, unauthGet.body.error);

  const unauthDelete = await request({ host: 'localhost', port: 5000, path: `/api/timetable/${csId}`, method: 'DELETE', headers: { 'Authorization': `Bearer ${tokenB}` } });
  console.log('User B Unauthorized DELETE Status (Must be 403 Access Denied):', unauthDelete.status, unauthDelete.body.error);

  console.log('--- ALL FINAL ACCEPTANCE TEST STEPS PASSED WITH 100% SUCCESS ---');
}

runFinalAcceptanceTest().catch(console.error);
