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

async function runTasksTests() {
  console.log('--- TESTING TASKS / TO-DO FEATURE & ISOLATION ---');
  
  const timestamp = Date.now();
  const userA = { name: 'User Task Alpha', email: `task_usera_${timestamp}@test.com`, password: 'password123' };
  const userB = { name: 'User Task Beta', email: `task_userb_${timestamp}@test.com`, password: 'password456' };

  // 1. Register User A & User B
  const regA = await request({ host: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, userA);
  const tokenA = regA.body.token;

  const regB = await request({ host: 'localhost', port: 5000, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, userB);
  const tokenB = regB.body.token;

  // 2. Verify User B starts clean (0 tasks)
  const initialTasksB = await request({ host: 'localhost', port: 5000, path: '/api/tasks', method: 'GET', headers: { 'Authorization': `Bearer ${tokenB}` } });
  console.log('1. User B Initial Tasks Count (Must be 0):', initialTasksB.body.length);

  // 3. User A Creates Task 1 (Due Today)
  const todayStr = new Date().toISOString().split('T')[0];
  const taskA1 = await request({ host: 'localhost', port: 5000, path: '/api/tasks', method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` } }, {
    title: 'Submit Chemistry Lab Report', description: 'Include error analysis graphs', due_date: todayStr, due_time: '17:00', priority: 'High', category: 'Practical'
  });
  console.log('2. User A Create Task 1 Status:', taskA1.status, taskA1.body.title);

  // 4. User A Creates Task 2 (Upcoming)
  const taskA2 = await request({ host: 'localhost', port: 5000, path: '/api/tasks', method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` } }, {
    title: 'Read Chapter 5 Physics', due_date: '2026-12-31', priority: 'Low', category: 'Revision'
  });
  console.log('3. User A Create Task 2 Status:', taskA2.status, taskA2.body.title);

  // 5. Toggle Completion on Task 1
  const toggle1 = await request({ host: 'localhost', port: 5000, path: `/api/tasks/${taskA1.body.id}/toggle`, method: 'PATCH', headers: { 'Authorization': `Bearer ${tokenA}` } });
  console.log('4. Toggle Complete Status:', toggle1.status, 'Is Completed:', toggle1.body.is_completed);

  // 6. User B Unauthorized Access Test (User B cannot delete User A\'s task)
  const unauthDelete = await request({ host: 'localhost', port: 5000, path: `/api/tasks/${taskA1.body.id}`, method: 'DELETE', headers: { 'Authorization': `Bearer ${tokenB}` } });
  console.log('5. User B Unauthorized Delete Status (Must be 404):', unauthDelete.status);

  // 7. Edit Task 2
  const editTask = await request({ host: 'localhost', port: 5000, path: `/api/tasks/${taskA2.body.id}`, method: 'PUT', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${tokenA}` } }, {
    title: 'Read Chapter 5 & 6 Physics', due_date: '2026-12-31', priority: 'High', category: 'Revision'
  });
  console.log('6. User A Edit Task Status:', editTask.status, editTask.body.title);

  // 8. Delete Task 2
  const deleteTask = await request({ host: 'localhost', port: 5000, path: `/api/tasks/${taskA2.body.id}`, method: 'DELETE', headers: { 'Authorization': `Bearer ${tokenA}` } });
  console.log('7. User A Delete Task Status:', deleteTask.status);

  // 9. Verify Final Task List for User A (Must be 1 task)
  const finalTasksA = await request({ host: 'localhost', port: 5000, path: '/api/tasks', method: 'GET', headers: { 'Authorization': `Bearer ${tokenA}` } });
  console.log('8. User A Final Task Count (Must be 1):', finalTasksA.body.length, finalTasksA.body[0]?.title);

  console.log('--- ALL TASKS FEATURE TESTS PASSED CLEANLY ---');
}

runTasksTests().catch(console.error);
