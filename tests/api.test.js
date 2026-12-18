import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import request from 'supertest'
import { temporaryDB } from '../server/temporary-db.js'
import { connect, User, Allocation } from '../server/models.js'
import { createApp } from '../server/app.js'
import { seed } from '../server/seed.js'

let db, app, admin, officer, student, roster, rooms, exams, subject
const login = (agent, name) =>
  agent
    .post('/api/auth/login')
    .send({ email: name + '@seatwise.test', password: 'SeatWise!26' })
    .expect(200)
const get = async (agent, path) => (await agent.get('/api/' + path).expect(200)).body
before(async () => {
  db = await temporaryDB()
  await connect(db.getUri('tests'))
  await seed()
  app = createApp({ origin: 'http://127.0.0.1:4000', secret: 'a'.repeat(45) })
  ;[admin, officer, student] = ['admin', 'officer', 'student'].map(() => request.agent(app))
  await login(admin, 'admin')
  await login(officer, 'officer')
  await login(student, 'student')
  roster = await get(officer, 'students')
  rooms = await get(admin, 'halls')
  exams = await get(officer, 'exams')
  subject = (await get(admin, 'subjects'))[0]._id
})
after(async () => {
  await mongoose.disconnect()
  await db?.stop()
})

test('deny anonymous and wrong-role actions, enforce JSON and origin', async () => {
  await request(app).get('/api/exams').expect(401)
  await student.get('/api/students').expect(403)
  await officer.post('/api/auth/register').send({}).expect(403)
  await officer.get('/api/student/ticket.pdf').expect(403)
  await admin.post('/api/halls').set('Origin', 'https://other.test').send({}).expect(403)
  await admin.post('/api/halls').type('form').send('name=X').expect(415)
  await admin.post('/api/halls').send({ name: 'bad', rows: -1 }).expect(400)
  await admin
    .post('/api/auth/register')
    .send({ role: 'admin', email: 'a@example.org', name: 'A', password: 'abcdefghij' })
    .expect(400)
})
test('published results omit identities, drafts hidden, tickets are PDFs', async () => {
  const response = await request(app).post('/api/lookup').send({ roll: '23cse001' }).expect(200)
  assert.equal(response.body.length, 1)
  assert.ok(response.body[0].seat)
  assert.ok(!JSON.stringify(response.body).includes('Ananya'))
  const table = await get(student, 'student/timetable')
  assert.equal(table.entries.length, 4)
  assert.equal(table.entries.filter((r) => r.seat).length, 1)
  const ticket = await student
    .get('/api/student/ticket.pdf')
    .expect('Content-Type', /pdf/)
    .expect(200)
  assert.equal(ticket.body.toString('ascii', 0, 4), '%PDF')
})
test('cannot edit published plan or bypass dependencies', async () => {
  const e = exams[0],
    url = '/api/exams/' + e._id
  for (const action of ['allocate', 'discard', 'publish', 'swap'])
    await officer
      .post(url + '/' + action)
      .send({ revision: e.revision, ...(action === 'swap' ? { first: 0, second: 1 } : {}) })
      .expect(409)
  await admin.delete(url).send({ revision: e.revision }).expect(409)
  await officer
    .delete('/api/halls/' + e.hallIds[0])
    .send({})
    .expect(409)
  await officer
    .delete('/api/students/' + e.studentIds[0])
    .send({})
    .expect(409)
})
test('detect student and room clashes separately, allow exact boundary, reject insufficient capacity', async () => {
  const e = exams[0]
  const data = {
    subjectId: subject,
    start: e.start,
    end: e.end,
    hallIds: [rooms.find((h) => !e.hallIds.includes(h._id))._id],
    studentIds: e.studentIds.slice(0, 4),
  }
  const create = (d) => officer.post('/api/exams').send(d)
  assert.match((await create(data).expect(409)).body.error, /Students/)
  const other = roster.find((s) => !e.studentIds.includes(s._id))
  assert.match(
    (await create({ ...data, hallIds: e.hallIds, studentIds: [other._id] }).expect(409)).body.error,
    /Halls/
  )
  const atEnd = { ...data, start: e.end, end: new Date(Date.parse(e.end) + 3600000).toISOString() }
  await create({ ...atEnd, studentIds: roster.map((s) => s._id) }).expect(409)
  await create({ ...atEnd, studentIds: [other._id, other._id] }).expect(400)
  const results = await Promise.all([create(atEnd), create(atEnd)])
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409])
})
test('generate a draft, block invalid swaps and stale edits, publish and lock', async () => {
  const e = exams[3],
    url = '/api/exams/' + e._id
  await officer
    .post(url + '/allocate')
    .send({ revision: 0 })
    .expect(200)
  const plan = async () => get(admin, 'exams/' + e._id + '/plan')
  const before = await plan()
  const seats = before.seats
  const first = 0,
    second = seats.findIndex(
      (s, i) =>
        i &&
        s.studentId &&
        roster.find((u) => u._id === s.studentId).department ===
          roster.find((u) => u._id === seats[0].studentId).department
    )
  const dept = (seat) => roster.find((u) => u._id === seat.studentId)?.department
  const conflict = seats.findIndex((s, i) => i > 1 && dept(s) === dept(seats[1]))
  assert.ok(conflict > 1)
  await officer
    .post(url + '/swap')
    .send({ first, second: conflict, revision: 1 })
    .expect(409)
  assert.deepEqual((await plan()).seats, seats)
  await officer
    .post(url + '/swap')
    .send({ first, second, revision: 1 })
    .expect(200)
  assert.equal((await plan()).seats[0].studentId, seats[second].studentId)
  await officer
    .post(url + '/publish')
    .send({ revision: 1 })
    .expect(409)
  await officer
    .post(url + '/publish')
    .send({ revision: 2 })
    .expect(200)
  await officer
    .post(url + '/discard')
    .send({ revision: 3 })
    .expect(409)
})
test('admin registers linked students. Revocation invalidates the session', async () => {
  const info = {
    name: 'Test Account',
    email: 'second@seatwise.test',
    role: 'student',
    studentId: roster[1]._id,
    password: 'SeatWise!26',
  }
  const response = await admin.post('/api/auth/register').send(info).expect(201)
  assert.ok(!response.body.passwordHash)
  const saved = await User.findById(response.body._id).select('+passwordHash')
  assert.notEqual(saved.passwordHash, info.password)
  const agent = request.agent(app)
  await login(agent, 'second')
  assert.equal((await get(agent, 'student/timetable')).student._id, roster[1]._id)
  await admin
    .delete('/api/users/' + saved.id)
    .send({})
    .expect(204)
  await agent.get('/api/student/timetable').expect(401)
})
test('staff exports and MongoDB aggregations', async () => {
  const url = '/api/exams/' + exams[0]._id + '/export/'
  const csv = await officer.get(url + 'csv').expect(200)
  assert.ok(csv.text.includes('23CSE001'))
  await officer
    .get(url + 'xlsx')
    .expect('Content-Type', /spreadsheet/)
    .expect(200)
  await officer
    .get(url + 'pdf')
    .expect('Content-Type', /pdf/)
    .expect(200)
  assert.equal((await get(officer, 'reports')).departments.length, 4)
  assert.ok((await get(admin, 'audit')).some((row) => row.action === 'Published plan'))
})
test('student downloads include pending exams and reject other roles', async () => {
  const resp = await student.get('/api/student/timetable.csv').expect(200)
  assert.ok(resp.text.includes('Pending'))
  assert.ok(resp.text.includes('Operating Systems'))
  await officer.get('/api/student/timetable.csv').expect(403)
})
test('campus create, update and delete enforce parent references', async () => {
  const created = async (kind, data) =>
    (
      await admin
        .post('/api/' + kind)
        .send(data)
        .expect(201)
    ).body._id
  const buildingId = await created('buildings', { name: 'West' })
  const floorId = await created('floors', { name: 'Floor 3', buildingId })
  const data = { floorId, rows: 3, cols: 8, name: 'W-303' }
  const hall = await created('halls', data)
  await officer.post('/api/halls').send(data).expect(409)
  await officer
    .put('/api/halls/' + hall)
    .send({ ...data, rows: 6 })
    .expect(200)
  assert.equal((await get(officer, 'halls/' + hall)).rows, 6)
  await officer
    .delete('/api/floors/' + floorId)
    .send({})
    .expect(409)
  for (const path of ['halls/' + hall, 'floors/' + floorId, 'buildings/' + buildingId])
    await officer
      .delete('/api/' + path)
      .send({})
      .expect(200)
})
test('a draft can be discarded, rescheduled, then deleted with a current revision', async () => {
  const exam = exams[1]
  const path = '/api/exams/' + exam._id
  await admin
    .post(path + '/discard')
    .send({ revision: exam.revision })
    .expect(200)
  const { start, end, subjectId, studentIds, hallIds } = exam
  await admin
    .put(path)
    .send({ start, end, subjectId, studentIds, hallIds, revision: exam.revision + 1 })
    .expect(200)
  await admin
    .delete(path)
    .send({ revision: exam.revision + 1 })
    .expect(409)
  await admin
    .delete(path)
    .send({ revision: exam.revision + 2 })
    .expect(200)
})
test('password change and logout invalidate existing sessions', async () => {
  const agent = request.agent(app)
  await login(agent, 'student')
  await student
    .post('/api/auth/password')
    .send({ current: 'SeatWise!26', password: 'A-different-demo-password' })
    .expect(200)
  await agent.get('/api/student/timetable').expect(401)
  await agent
    .post('/api/auth/login')
    .send({ email: 'student@seatwise.test', password: 'A-different-demo-password' })
    .expect(200)
  await agent.post('/api/auth/logout').send({}).expect(200)
  await agent.get('/api/student/timetable').expect(401)
})

test('hall rules survive form validation, plans, swaps, reports and exports', async () => {
  const hall = { name: 'Accessible lab', floorId: rooms[0].floorId, rows: 1, cols: 3 }
  const save = (blocked) => officer.post('/api/halls').send({ ...hall, blocked })
  for (const bad of [['A1', 'a1'], ['B1'], ['A4'], ['A0'], ['A1', 'A2', 'A3']])
    await save(bad).expect(400)
  const id = (await save(['a2']).expect(201)).body._id
  assert.deepEqual((await get(officer, 'halls/' + id)).blocked, ['A2'])
  const data = {
    subjectId: subject,
    hallIds: [id],
    start: '2040-05-01T04:30:00.000Z',
    end: '2040-05-01T07:30:00.000Z',
  }
  const create = (count) =>
    officer
      .post('/api/exams')
      .send({ ...data, studentIds: roster.slice(0, count).map((s) => s._id) })
  await create(3).expect(409)
  const exam = (await create(2).expect(201)).body._id
  const route = '/api/exams/' + exam
  await officer
    .post(route + '/allocate')
    .send({ revision: 0 })
    .expect(200)
  await officer
    .post(route + '/swap')
    .send({ revision: 1, first: 0, second: 1 })
    .expect(422)
  const grid = (await get(officer, 'exams/' + exam + '/plan')).seats
  assert.equal(grid[1].blocked, true)
  assert.equal(grid[1].studentId, null)
  assert.equal(grid[2].studentId, roster[1]._id)
  const report = (await get(officer, 'reports')).plans.find((p) => p._id === exam)
  assert.deepEqual(report, { _id: exam, total: 2, occupied: 2 })
  assert.match((await officer.get(route + '/export/csv').expect(200)).text, /A2.*Blocked/)
  assert.equal(await Allocation.countDocuments({ examId: exam }), 0)
  await officer
    .post(route + '/publish')
    .send({ revision: 1 })
    .expect(200)
  assert.equal(await Allocation.countDocuments({ examId: exam }), 2)
})

test('published rows agree with each occupied plan slot, with no duplicates', async () => {
  const published = (await get(admin, 'exams')).filter((e) => e.status === 'Published')
  assert.ok(published.length >= 3)
  for (const exam of published) {
    const plan = await get(admin, 'exams/' + exam._id + '/plan')
    const rows = await Allocation.find({ examId: exam._id }).lean()
    assert.equal(rows.length, exam.studentIds.length)
    assert.equal(new Set(rows.map((a) => a.studentId)).size, rows.length)
    for (const s of rows) {
      assert.equal(s.planId, plan._id)
      assert.equal(s.revision, exam.revision)
      const cell = plan.seats.find(
        (c) => c.hallId === s.hallId && c.row === s.row && c.col === s.col
      )
      assert.equal(cell.studentId, s.studentId)
      assert.equal(cell.blocked, false)
    }
  }
})

test('academic records normalise unique codes and reject invalid semesters', async () => {
  const student = { roll: 'sw-demo-1', name: 'Sample Record', department: 'it', semester: 6 }
  await officer
    .post('/api/students')
    .send({ ...student, semester: 13 })
    .expect(400)
  const studentId = (await officer.post('/api/students').send(student).expect(201)).body._id
  await officer
    .post('/api/students')
    .send({ ...student, roll: 'SW-DEMO-1' })
    .expect(409)
  assert.equal((await get(officer, 'students/' + studentId)).department, 'IT')
  const course = { name: 'Lab Practice', code: 'lp101' }
  const codeId = (await admin.post('/api/subjects').send(course).expect(201)).body._id
  assert.equal((await get(admin, 'subjects/' + codeId)).code, 'LP101')
  await officer
    .put('/api/subjects/' + codeId)
    .send({ ...course, name: 'Software Lab' })
    .expect(200)
  await officer
    .delete('/api/subjects/' + codeId)
    .send({})
    .expect(200)
  await officer
    .delete('/api/students/' + studentId)
    .send({})
    .expect(200)
})
