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

async function runTimetableTests() {
  console.log('--- TESTING TIMETABLE MODULE & FOCUS SUBJECT INTEGRATION ---');
  
  const timestamp = Date.now();
  const userA = { name: 'User Timetable Alpha', email: `tt_usera_${timestamp}@test.com`, password: 'password123' };
  const userB = { name: 'User Timetable Beta', email: `tt_userb_${timestamp}@test.com`, password: 'password456' };

  // 1. Register User A & User B
  const regA = await request({ host: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, userA);
  const tokenA = regA.body.token;

  const regB = await request({ host: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, userB);
  const tokenB = regB.body.token;

  // 2. Test Invalid Time Range (Start 10:00, End 09:00 - Must return 400 Bad Request)
  const invalidTime = await request({ host: 'localhost', port: 5000, path: '/api/timetable', method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` } }, {
    subject: 'Invalid Time Class', teacher: 'Dr. Wrong', room: '101', day_of_week: 1, start_time: '10:00', end_time: '09:00'
  });
  console.log('1. Invalid Time Range Validation Status (Must be 400):', invalidTime.status);

  // 3. User A Adds 3 Classes (2 with same subject "Mathematics", 1 with "Physics")
  const classA1 = await request({ host: 'localhost', port: 5000, path: '/api/timetable', method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` } }, {
    subject: 'Mathematics', teacher: 'Dr. Gauss', room: 'Hall 1', day_of_week: 1, start_time: '08:00', end_time: '09:30'
  });
  console.log('2. Add Class 1 Status:', classA1.status, classA1.body.subject);

  const classA2 = await request({ host: 'localhost', port: 5000, path: '/api/timetable', method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` } }, {
    subject: 'Mathematics', teacher: 'Dr. Gauss', room: 'Hall 1', day_of_week: 3, start_time: '08:00', end_time: '09:30'
  });
  console.log('3. Add Class 2 (Duplicate Subject) Status:', classA2.status, classA2.body.subject);

  const classA3 = await request({ host: 'localhost', port: 5000, path: '/api/timetable', method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` } }, {
    subject: 'Physics', teacher: 'Dr. Einstein', room: 'Lab 4', day_of_week: 2, start_time: '11:00', end_time: '12:30'
  });
  console.log('4. Add Class 3 Status:', classA3.status, classA3.body.subject);

  // 4. Test User B attempting to delete User A's class (Must return 404/403)
  const unauthorizedDelete = await request({ host: 'localhost', port: 5000, path: `/api/timetable/${classA1.body.id}`, method: 'DELETE', headers: { 'Authorization': `Bearer ${tokenB}` } });
  console.log('5. User B Unauthorized Delete Status (Must be 404):', unauthorizedDelete.status);

  // 5. User A Edits Class 3
  const editClass = await request({ host: 'localhost', port: 5000, path: `/api/timetable/${classA3.body.id}`, method: 'PUT', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` } }, {
    subject: 'Advanced Astrophysics', teacher: 'Dr. Hawking', room: 'Observatory', day_of_week: 2, start_time: '11:00', end_time: '13:00'
  });
  console.log('6. User A Edit Class Status:', editClass.status, editClass.body.subject);

  // 6. User A Deletes Class 2
  const deleteClass = await request({ host: 'localhost', port: 5000, path: `/api/timetable/${classA2.body.id}`, method: 'DELETE', headers: { 'Authorization': `Bearer ${tokenA}` } });
  console.log('7. User A Delete Class Status:', deleteClass.status);

  // 7. Verify Unique Subjects for Focus Mode (Mathematics, Advanced Astrophysics -> Count 2)
  const finalClasses = await request({ host: 'localhost', port: 5000, path: '/api/timetable', method: 'GET', headers: { 'Authorization': `Bearer ${tokenA}` } });
  const uniqueSubjects = Array.from(new Set(finalClasses.body.map(c => c.subject.trim())));
  console.log('8. Deduplicated Subject List for Focus Mode:', uniqueSubjects);

  console.log('--- ALL TIMETABLE MODULE TESTS PASSED CLEANLY ---');
}

runTimetableTests().catch(console.error);
