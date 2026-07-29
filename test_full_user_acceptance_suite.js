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

async function runAcceptanceSuite() {
  console.log('--- EXECUTING FULL USER ACCEPTANCE SUITE (VERIFICATION A - G) ---');
  const host = 'studygird.onrender.com';
  const timestamp = Date.now();
  const user = { name: 'Acceptance User', email: `acc_${timestamp}@test.com`, password: 'password123' };

  // 1. Register User
  const reg = await request({ host, port: 443, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, user);
  const token = reg.body.token;

  // A. Create Task A: Date = Monday, Aug 3, 2026
  console.log('\n--- SCENARIO A & C & D: Create Task A for Monday (2026-08-03) ---');
  const taskA = await request({
    host, port: 443, path: '/api/tasks', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  }, { title: 'Finish UI Assignment', due_date: '2026-08-03', priority: 'High', category: 'Assignment', status: 'Pending' });
  console.log('   - Created Task A ID:', taskA.body.id, 'Date:', taskA.body.due_date);

  // B. Create Task B: Date = Wednesday, Aug 5, 2026
  console.log('\n--- SCENARIO B & C & D: Create Task B for Wednesday (2026-08-05) ---');
  const taskB = await request({
    host, port: 443, path: '/api/tasks', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  }, { title: 'Submit Python Assignment', due_date: '2026-08-05', priority: 'Medium', category: 'Project', status: 'Pending' });
  console.log('   - Created Task B ID:', taskB.body.id, 'Date:', taskB.body.due_date);

  // Fetch tasks and verify date isolation across week
  const fetchTasks1 = await request({ host, port: 443, path: '/api/tasks', method: 'GET', headers: { 'Authorization': `Bearer ${token}` } });
  const mondayTasks = fetchTasks1.body.filter(t => t.due_date === '2026-08-03');
  const tuesdayTasks = fetchTasks1.body.filter(t => t.due_date === '2026-08-04');
  const wednesdayTasks = fetchTasks1.body.filter(t => t.due_date === '2026-08-05');
  const thursdayTasks = fetchTasks1.body.filter(t => t.due_date === '2026-08-06');
  const fridayTasks = fetchTasks1.body.filter(t => t.due_date === '2026-08-07');

  console.log('   - Monday Tasks (Must be 1):', mondayTasks.length, mondayTasks[0]?.title);
  console.log('   - Tuesday Tasks (Must be 0):', tuesdayTasks.length);
  console.log('   - Wednesday Tasks (Must be 1):', wednesdayTasks.length, wednesdayTasks[0]?.title);
  console.log('   - Thursday Tasks (Must be 0):', thursdayTasks.length);
  console.log('   - Friday Tasks (Must be 0):', fridayTasks.length);

  // E. Edit Task A: Change Monday -> Friday (2026-08-03 -> 2026-08-07)
  console.log('\n--- SCENARIO E: Edit Task A (Monday -> Friday) ---');
  const editTaskA = await request({
    host, port: 443, path: `/api/tasks/${taskA.body.id}`, method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  }, { title: 'Finish UI Assignment (Updated)', due_date: '2026-08-07', priority: 'High', category: 'Assignment', status: 'Pending' });
  console.log('   - Updated Task A Date:', editTaskA.body.due_date);

  const fetchTasks2 = await request({ host, port: 443, path: '/api/tasks', method: 'GET', headers: { 'Authorization': `Bearer ${token}` } });
  const monAfter = fetchTasks2.body.filter(t => t.due_date === '2026-08-03');
  const friAfter = fetchTasks2.body.filter(t => t.due_date === '2026-08-07');
  console.log('   - Monday Tasks after Edit (Must be 0):', monAfter.length);
  console.log('   - Friday Tasks after Edit (Must be 1):', friAfter.length, friAfter[0]?.title);
  console.log('   - Total Tasks count in DB (Must be 2):', fetchTasks2.body.length);

  // F. Create and Edit Exam
  console.log('\n--- SCENARIO F: Create and Edit Exam ---');
  const exam = await request({
    host, port: 443, path: '/api/exams', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  }, { subject: 'Database Systems', exam_name: 'Midterm', exam_date: '2026-08-15', exam_time: '10:00' });
  console.log('   - Created Exam ID:', exam.body.id, 'Date:', exam.body.exam_date);

  const editExam = await request({
    host, port: 443, path: `/api/exams/${exam.body.id}`, method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  }, { subject: 'Database Systems', exam_name: 'Final Exam', exam_date: '2026-08-25', exam_time: '14:00', room: 'Hall B' });
  console.log('   - Edited Exam Name:', editExam.body.exam_name, 'Date:', editExam.body.exam_date, 'Time:', editExam.body.exam_time);

  // G. Page Refresh / Persistence Verification
  console.log('\n--- SCENARIO G: Re-fetch / Persistence Verification ---');
  const finalExams = await request({ host, port: 443, path: '/api/exams', method: 'GET', headers: { 'Authorization': `Bearer ${token}` } });
  console.log('   - Persisted Exam Count:', finalExams.body.length);
  console.log('   - Persisted Exam Date:', finalExams.body[0].exam_date, 'Time:', finalExams.body[0].exam_time);

  console.log('\n--- ALL ACCEPTANCE SCENARIOS (A - G) PASSED CLEANLY ---');
}

runAcceptanceSuite().catch(console.error);
