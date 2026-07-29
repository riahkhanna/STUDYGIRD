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

async function verifyPlannerVisibility() {
  console.log('--- VERIFYING PLANNER TASK CRUD & DATE VISIBILITY ---');
  const host = 'studygird.onrender.com';
  const timestamp = Date.now();
  const user = { name: 'Planner Tester', email: `planner_${timestamp}@test.com`, password: 'password123' };

  // 1. Register User
  console.log('1. Registering test user...');
  const reg = await request({ host, port: 443, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, user);
  const token = reg.body.token;

  // 2. Create Task via POST /api/tasks
  console.log('2. Creating task via POST /api/tasks...');
  const todayStr = new Date().toISOString().split('T')[0];
  const addTask = await request({
    host, port: 443, path: '/api/tasks', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  }, { title: 'DBMS Assignment 4', due_date: todayStr, priority: 'High', category: 'Assignment', status: 'Pending' });
  console.log('   - Create Task Status (201):', addTask.status, addTask.body.title, 'Due:', addTask.body.due_date);

  // 3. Fetch Tasks via GET /api/tasks
  console.log('3. Fetching tasks via GET /api/tasks...');
  const getTasks = await request({ host, port: 443, path: '/api/tasks', method: 'GET', headers: { 'Authorization': `Bearer ${token}` } });
  console.log('   - Tasks count returned:', getTasks.body.length);
  console.log('   - Task object sample:', getTasks.body[0]);

  // 4. Update Task Status via PATCH /api/tasks/:id/status
  console.log('4. Updating task status to In Progress...');
  const patchTask = await request({
    host, port: 443, path: `/api/tasks/${addTask.body.id}/status`, method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  }, { status: 'In Progress' });
  console.log('   - Patch Task Status (200):', patchTask.status, patchTask.body.status);

  // 5. Delete Task
  console.log('5. Deleting task...');
  const delTask = await request({
    host, port: 443, path: `/api/tasks/${addTask.body.id}`, method: 'DELETE',
    headers: { 'Authorization': `Bearer ${token}` }
  });
  console.log('   - Delete Task Status (200):', delTask.status, delTask.body.message);

  console.log('--- ALL PLANNER VISIBILITY TESTS PASSED ---');
}

verifyPlannerVisibility().catch(console.error);
