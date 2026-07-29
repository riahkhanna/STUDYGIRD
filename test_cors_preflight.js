const https = require('https');

function request(options, body) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(data) });
        } catch(e) {
          resolve({ status: res.statusCode, headers: res.headers, body: data });
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function debugLiveLoginCors() {
  console.log('--- DEBUGGING LIVE RENDER LOGIN & CORS OPTIONS ---');
  const host = 'studygird.onrender.com';

  // 1. Test OPTIONS Preflight Request from Netlify Origin
  console.log('1. Sending OPTIONS Preflight to /api/auth/login with Origin: https://studygrid.netlify.app');
  const optionsRes = await request({
    host,
    port: 443,
    path: '/api/auth/login',
    method: 'OPTIONS',
    headers: {
      'Origin': 'https://studygrid.netlify.app',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type'
    }
  });
  console.log('   - OPTIONS Status Code:', optionsRes.status);
  console.log('   - Access-Control-Allow-Origin:', optionsRes.headers['access-control-allow-origin']);
  console.log('   - Access-Control-Allow-Headers:', optionsRes.headers['access-control-allow-headers']);
  console.log('   - Access-Control-Allow-Methods:', optionsRes.headers['access-control-allow-methods']);

  // 2. Test POST Login Request with Origin header
  console.log('2. Sending POST Login to /api/auth/login with invalid password to check error handling...');
  const postRes = await request({
    host,
    port: 443,
    path: '/api/auth/login',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Origin': 'https://studygrid.netlify.app'
    }
  }, { email: 'nonexistent_test_user@test.com', password: 'wrongpassword' });
  console.log('   - POST Status Code:', postRes.status);
  console.log('   - POST Response Body:', postRes.body);
  console.log('   - Access-Control-Allow-Origin header:', postRes.headers['access-control-allow-origin']);
}

debugLiveLoginCors().catch(console.error);
