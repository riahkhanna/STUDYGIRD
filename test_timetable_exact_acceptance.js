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

const formatDateKey = (dObj) => {
  const d = new Date(dObj);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

async function testTimetableAcceptance() {
  console.log('====================================================');
  console.log('EXECUTING TIMETABLE & CALENDAR ACCEPTANCE SUITE');
  console.log('====================================================');

  const host = '127.0.0.1';
  const port = 5000;
  const timestamp = Date.now();
  const user = { name: 'Timetable Tester', email: `tt_${timestamp}@test.com`, password: 'password123' };

  // 1. Register User
  const reg = await request({ host, port, path: '/api/auth/register', method: 'POST', headers: { 'Content-Type': 'application/json' } }, user);
  const token = reg.body.token;

  // 2. Create EVENT 1 (Class: Maths on 29/07/2026 at 7 PM)
  console.log('\n--- CREATING EVENT 1: Type = Class, Subject = Maths, Date = 29/07/2026, Time = 19:00 ---');
  const classPayload = {
    subject: 'Maths',
    room: 'Hall A',
    class_date: '2026-07-29',
    start_time: '19:00',
    end_time: '20:30',
    repeat_type: 'NONE',
    event_type: 'class'
  };

  const createClassRes = await request({
    host, port, path: '/api/timetable', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  }, classPayload);

  console.log('Class Creation Status (201):', createClassRes.status);
  console.dir(createClassRes.body, { depth: null });

  // 3. Create EVENT 2 (Exam: Physics on 05/08/2026 at 10 AM)
  console.log('\n--- CREATING EVENT 2: Type = Exam, Subject = Physics, Date = 05/08/2026, Time = 10:00 ---');
  const examPayload = {
    subject: 'Physics',
    exam_name: 'Physics Exam',
    exam_date: '2026-08-05',
    exam_time: '10:00',
    room: 'Hall B',
    notes: 'Bring calculator',
    event_type: 'exam'
  };

  const createExamRes = await request({
    host, port, path: '/api/exams', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  }, examPayload);

  console.log('Exam Creation Status (201):', createExamRes.status);
  console.dir(createExamRes.body, { depth: null });

  // 4. Inspect DB Record Counts
  const getClasses = await request({ host, port, path: '/api/timetable', method: 'GET', headers: { 'Authorization': `Bearer ${token}` } });
  const getExams = await request({ host, port, path: '/api/exams', method: 'GET', headers: { 'Authorization': `Bearer ${token}` } });

  console.log('\n--- DATABASE RECORD COUNT INSPECTION ---');
  console.log('Total Classes DB Rows (Must be 1):', getClasses.body.length);
  console.log('Total Exams DB Rows (Must be 1):', getExams.body.length);

  if (getClasses.body.length !== 1 || getExams.body.length !== 1) {
    throw new Error('Database contains incorrect record count!');
  }

  // 5. Verify Day-by-Day Event Visibility & Side Calendar Dots
  const testDates = [
    { label: '29 July 2026 (Wed)', dateStr: '2026-07-29', expectClass: true, expectExam: false, expectDot: 'YELLOW' },
    { label: '30 July 2026 (Thu)', dateStr: '2026-07-30', expectClass: false, expectExam: false, expectDot: 'NONE' },
    { label: '31 July 2026 (Fri)', dateStr: '2026-07-31', expectClass: false, expectExam: false, expectDot: 'NONE' },
    { label: '01 August 2026 (Sat)', dateStr: '2026-08-01', expectClass: false, expectExam: false, expectDot: 'NONE' },
    { label: '02 August 2026 (Sun)', dateStr: '2026-08-02', expectClass: false, expectExam: false, expectDot: 'NONE' },
    { label: '03 August 2026 (Mon)', dateStr: '2026-08-03', expectClass: false, expectExam: false, expectDot: 'NONE' },
    { label: '04 August 2026 (Tue)', dateStr: '2026-08-04', expectClass: false, expectExam: false, expectDot: 'NONE' },
    { label: '05 August 2026 (Wed)', dateStr: '2026-08-05', expectClass: false, expectExam: true, expectDot: 'GREEN' },
  ];

  console.log('\n--- DAY-BY-DAY VISIBILITY & CALENDAR DOT VERIFICATION ---');

  const isClassOnDate = (c, targetDateStr) => {
    const parts = targetDateStr.split('-');
    const dObj = new Date(parts[0], parts[1] - 1, parts[2]);
    const dayOfWeek = dObj.getDay();

    if (c.repeat_type === 'WEEKLY') {
      return c.day_of_week === dayOfWeek;
    }
    if (c.class_date) {
      return c.class_date === targetDateStr;
    }
    return c.day_of_week === dayOfWeek && (!c.class_date || c.class_date === targetDateStr);
  };

  testDates.forEach(td => {
    const activeClasses = getClasses.body.filter(c => isClassOnDate(c, td.dateStr));
    const activeExams = getExams.body.filter(e => e.exam_date === td.dateStr);

    const hasClass = activeClasses.length > 0;
    const hasExam = activeExams.length > 0;

    let dot = 'NONE';
    if (hasClass && hasExam) dot = 'YELLOW+GREEN';
    else if (hasClass) dot = 'YELLOW';
    else if (hasExam) dot = 'GREEN';

    console.log(`[${td.label}] -> Class: ${hasClass ? 'VISIBLE (Maths)' : 'HIDDEN'} | Exam: ${hasExam ? 'VISIBLE (Physics)' : 'HIDDEN'} | Side Dot: 🟡/🟢 [${dot}]`);

    if (hasClass !== td.expectClass || hasExam !== td.expectExam || dot !== td.expectDot) {
      console.error(`FAILED: Expected Class=${td.expectClass}, Exam=${td.expectExam}, Dot=${td.expectDot} on ${td.dateStr}`);
      throw new Error(`Acceptance verification failed on ${td.dateStr}`);
    }
  });

  console.log('\n====================================================');
  console.log('ALL EXACT ACCEPTANCE TEST VERIFICATIONS PASSED PERFECTLY!');
  console.log('====================================================');
}

testTimetableAcceptance().catch(err => {
  console.error(err);
  process.exit(1);
});
