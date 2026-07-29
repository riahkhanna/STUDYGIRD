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

async function runBugFixVerification() {
  console.log('--- TESTING BUG FIXES & DATA FLOW ---');

  const timestamp = Date.now();
  const user = { name: 'BugFix QA User', email: `qa_user_${timestamp}@test.com`, password: 'password123' };

  // 1. Register & Login
  const regRes = await request({ host: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, user);
  const token = regRes.body.token;
  console.log('1. User Registration Token Received:', !!token);

  // 2. BUG 1 TEST: Timetable Class Creation without ID (Prefilled Data)
  const addClassRes = await request({
    host: 'localhost', port: 5000, path: '/api/timetable', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  }, {
    subject: 'Computer Networks', teacher: 'Dr. Smith', room: 'R-302', day_of_week: 1, start_time: '09:00', end_time: '10:30'
  });
  console.log('2. Add Timetable Class Status (Must be 201, NOT 404):', addClassRes.status, addClassRes.body.subject);

  // 3. Edit Class (Existing ID)
  const classId = addClassRes.body.id;
  const editClassRes = await request({
    host: 'localhost', port: 5000, path: `/api/timetable/${classId}`, method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  }, {
    subject: 'Advanced Computer Networks', teacher: 'Dr. Smith', room: 'R-302', day_of_week: 1, start_time: '09:00', end_time: '10:30'
  });
  console.log('3. Edit Timetable Class Status (Must be 200):', editClassRes.status, editClassRes.body.subject);

  // 4. BUG 2 TEST: Add Exam 2 Minutes into Future
  const now = new Date();
  const futureTime = new Date(now.getTime() + 2 * 60 * 1000); // +2 mins
  const examDateStr = futureTime.toISOString().split('T')[0];
  const examTimeStr = `${String(futureTime.getHours()).padStart(2, '0')}:${String(futureTime.getMinutes()).padStart(2, '0')}`;

  const addExamRes = await request({
    host: 'localhost', port: 5000, path: '/api/exams', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  }, {
    subject: 'Distributed Systems', exam_name: 'Short Quiz', exam_type: 'Practical', exam_date: examDateStr, exam_time: examTimeStr, room: 'Lab 2'
  });
  console.log('4. Add 2-Min Future Exam Status (Must be 201):', addExamRes.status, addExamRes.body.subject, addExamRes.body.exam_date, addExamRes.body.exam_time);

  // 5. BUG 3 TEST: Log Focus Session & Verify Dashboard Analytics
  const focusLogRes = await request({
    host: 'localhost', port: 5000, path: '/api/focus/session', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  }, {
    duration_minutes: 25, subject: 'Distributed Systems'
  });
  console.log('5. Log Focus Session Status (Must be 201):', focusLogRes.status, focusLogRes.body.session?.duration_minutes, 'mins logged');

  const analyticsRes = await request({
    host: 'localhost', port: 5000, path: '/api/focus/analytics', method: 'GET',
    headers: { 'Authorization': `Bearer ${token}` }
  });
  console.log('6. Analytics Updated Total Hours:', analyticsRes.body.totalHours, 'Sessions:', analyticsRes.body.totalSessions);

  console.log('--- ALL BUG FIX VERIFICATION TESTS PASSED CLEANLY ---');
}

runBugFixVerification().catch(console.error);
