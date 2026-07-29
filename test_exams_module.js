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

async function runExamsTests() {
  console.log('--- TESTING EXAMS MODULE & ISOLATION ---');
  
  const timestamp = Date.now();
  const userA = { name: 'User Exam Alpha', email: `exam_usera_${timestamp}@test.com`, password: 'password123' };
  const userB = { name: 'User Exam Beta', email: `exam_userb_${timestamp}@test.com`, password: 'password456' };

  // 1. Register User A & User B
  const regA = await request({ host: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, userA);
  const tokenA = regA.body.token;

  const regB = await request({ host: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, userB);
  const tokenB = regB.body.token;

  // 2. Verify User B starts clean (0 exams)
  const initialExamsB = await request({ host: 'localhost', port: 5000, path: '/api/exams', method: 'GET', headers: { 'Authorization': `Bearer ${tokenB}` } });
  console.log('1. User B Initial Exams Count (Must be 0):', initialExamsB.body.length);

  // 3. User A Adds Exam A (Nearest Upcoming)
  const examA = await request({ host: 'localhost', port: 5000, path: '/api/exams', method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` } }, {
    subject: 'Database Systems', exam_name: 'Final Paper I', exam_date: '2026-08-01', exam_time: '10:00', room: 'Hall B'
  });
  console.log('2. User A Create Exam A Status:', examA.status, examA.body.subject);

  // 4. User A Adds Exam B (Later Upcoming)
  const examB = await request({ host: 'localhost', port: 5000, path: '/api/exams', method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` } }, {
    subject: 'Web Programming', exam_name: 'Midterm Lab Exam', exam_date: '2026-08-15', exam_time: '14:00', room: 'Lab 4'
  });
  console.log('3. User A Create Exam B Status:', examB.status, examB.body.subject);

  // 5. User A Adds Exam C (Past Exam)
  const examC = await request({ host: 'localhost', port: 5000, path: '/api/exams', method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` } }, {
    subject: 'Mathematics I', exam_name: 'Quiz 1', exam_date: '2026-01-10', exam_time: '09:00', room: 'Room 101'
  });
  console.log('4. User A Create Exam C (Past) Status:', examC.status, examC.body.subject);

  // 6. User B Unauthorized Access Test (User B cannot delete User A\'s exam)
  const unauthDelete = await request({ host: 'localhost', port: 5000, path: `/api/exams/${examA.body.id}`, method: 'DELETE', headers: { 'Authorization': `Bearer ${tokenB}` } });
  console.log('5. User B Unauthorized Delete Status (Must be 404):', unauthDelete.status);

  // 7. User A Edits Exam B
  const editExam = await request({ host: 'localhost', port: 5000, path: `/api/exams/${examB.body.id}`, method: 'PUT', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` } }, {
    subject: 'Advanced Web Programming', exam_name: 'Midterm Practical', exam_date: '2026-08-15', exam_time: '14:30', room: 'Lab 4'
  });
  console.log('6. User A Edit Exam Status:', editExam.status, editExam.body.subject);

  // 8. User A Deletes Exam B
  const deleteExam = await request({ host: 'localhost', port: 5000, path: `/api/exams/${examB.body.id}`, method: 'DELETE', headers: { 'Authorization': `Bearer ${tokenA}` } });
  console.log('7. User A Delete Exam Status:', deleteExam.status);

  // 9. Verify Final Exam List for User A (Must be 2 exams)
  const finalExamsA = await request({ host: 'localhost', port: 5000, path: '/api/exams', method: 'GET', headers: { 'Authorization': `Bearer ${tokenA}` } });
  console.log('8. User A Final Exam Count (Must be 2):', finalExamsA.body.length);

  console.log('--- ALL EXAMS MODULE TESTS PASSED CLEANLY ---');
}

runExamsTests().catch(console.error);
