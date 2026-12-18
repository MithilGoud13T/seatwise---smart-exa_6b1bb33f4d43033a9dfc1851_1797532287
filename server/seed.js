import bcrypt from 'bcryptjs'
import { Student, Subject, Building, Floor, Hall, User, transaction } from './models.js'
import { saveRecord, changePlan } from './scheduling.js'

// All sample identities are fictitious. The demo only calls this on a new temporary database.
export async function seed() {
  const buildings = await Building.create([{ name: 'Science Block' }, { name: 'Main Block' }])
  const floors = await Floor.create([
    { name: 'Ground floor', buildingId: buildings[0].id },
    { name: 'First floor', buildingId: buildings[0].id },
    { name: 'Second floor', buildingId: buildings[1].id },
  ])
  const halls = await Hall.create(
    ['S-001', 'S-002', 'S-101', 'S-102', 'M-201', 'M-202'].map((name, i) => ({
      name,
      floorId: floors[Math.floor(i / 2)].id,
      rows: i < 4 ? 5 : 6,
      cols: i < 4 ? 6 : 8,
    }))
  )
  const subjects = await Subject.create(
    [
      ['CS301', 'Operating Systems'],
      ['CS302', 'Software Engineering'],
      ['MA301', 'Discrete Mathematics'],
      ['CS304', 'Database Management Systems'],
      ['HS301', 'Professional Ethics'],
    ].map(([code, name]) => ({ code, name }))
  )
  const first =
    'Ananya Ravi Kavya Arjun Sahana Nikhil Divya Rahul Deepa Ajay Nitya Surya Pooja Rohit Harini Mohan Anjali Kiran Lakshmi Varun Swathi Teja Aditi Sai'.split(
      ' '
    )
  const last = 'Reddy Rao Kumar Das Naidu Sharma Iyer Menon'.split(' ')
  const students = await Student.create(
    Array.from({ length: 96 }, (_, i) => {
      const department = ['CSE', 'ECE', 'EEE', 'IT'][i % 4]
      return {
        department,
        name: first[i % 24] + ' ' + last[(Math.floor(i / 24) + (i % 3)) % 8],
        roll: '23' + department + String(Math.floor(i / 4) + 1).padStart(3, '0'),
        semester: 6,
      }
    })
  )
  const passwordHash = await bcrypt.hash('SeatWise!26', 12)
  const [admin, officer] = await User.create([
    { name: 'Meera Rao', role: 'admin', email: 'admin@seatwise.test', passwordHash },
    { name: 'Kiran Das', role: 'officer', email: 'officer@seatwise.test', passwordHash },
    {
      name: students[0].name,
      role: 'student',
      studentId: students[0].id,
      email: 'student@seatwise.test',
      passwordHash,
    },
  ])
  for (const [i, days, count, rooms] of [
    [0, 2, 50, [0, 1]],
    [1, 4, 56, [2, 3]],
    [2, 6, 96, [4, 5]],
    [3, 8, 24, [1]],
  ]) {
    const start = new Date(Date.now() + days * 86400000)
    start.setUTCHours(4, 30, 0, 0)
    const data = {
      subjectId: subjects[i].id,
      start,
      end: new Date(+start + 3 * 3600000),
      studentIds: students.slice(0, count).map((s) => s.id),
      hallIds: rooms.map((k) => halls[k].id),
    }
    const { _id } = await transaction((session) => saveRecord(session, admin, 'exams', null, data))
    if (i < 2)
      await transaction((session) => changePlan(session, officer, _id, 'allocate', { revision: 0 }))
    if (i === 0)
      await transaction((session) => changePlan(session, officer, _id, 'publish', { revision: 1 }))
  }
}
