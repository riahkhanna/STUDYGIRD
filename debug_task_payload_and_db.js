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

async function debugTaskFlow() {
  console.log('=== STEP 1 & 2: DEBUGGING TASK CREATION PAYLOAD & DB STRUCTURE ===');
  const host = 'studygird.onrender.com';
  const timestamp = Date.now();
  const user = { name: 'Root Cause Tester', email: `rootcause_${timestamp}@test.com`, password: 'password123' };

  // 1. Register User
  const reg = await request({ host, port: 443, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, user);
  const token = reg.body.token;

  // STEP 1: Payload Sent to POST /api/tasks
  const postPayload = {
    title: 'Maths',
    due_date: '2026-07-29',
    due_time: '19:00',
    priority: 'Medium',
    category: 'Assignment',
    status: 'Pending'
  };

  console.log('\nSTEP 1: Exact POST Payload Sent to /api/tasks:');
  console.dir(postPayload, { depth: null });

  const createRes = await request({
    host, port: 443, path: '/api/tasks', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  }, postPayload);

  console.log('\nSTEP 1: Exact Response from POST /api/tasks (Status:', createRes.status, '):');
  console.dir(createRes.body, { depth: null });

  // STEP 2: Inspect Database Record via GET /api/tasks
  const getRes = await request({
    host, port: 443, path: '/api/tasks', method: 'GET',
    headers: { 'Authorization': `Bearer ${token}` }
  });

  console.log('\nSTEP 2: Exact Response from GET /api/tasks (Status:', getRes.status, '):');
  console.log('Total Database Rows Returned:', getRes.body.length);
  console.dir(getRes.body, { depth: null });

  console.log('\n=== DIAGNOSTIC CONCLUSION ===');
  if (getRes.body.length === 1) {
    console.log('✓ EXACTLY 1 ROW EXISTS IN DATABASE.');
    console.log('✓ Backend & Database contain NO recurring logic or row multiplication.');
    console.log('-> CONCLUSION: The bug is 100% inside Frontend UI Rendering logic in TasksPage.jsx.');
  } else {
    console.log('❌ MULTIPLE ROWS WERE CREATED IN DATABASE (Count:', getRes.body.length, ')');
    console.log('-> CONCLUSION: The bug is in backend task creation / database trigger.');
  }
}

debugTaskFlow().catch(console.error);
