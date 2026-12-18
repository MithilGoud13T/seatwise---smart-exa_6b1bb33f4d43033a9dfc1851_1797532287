import test from 'node:test'
import assert from 'node:assert/strict'
import { allocate, validate, seatLabel, checkCapacity } from '../server/allocation.js'
const halls = [
  { _id: 'Room', rows: 3, cols: 3 },
  { _id: 'Lab', rows: 1, cols: 3 },
]
function people(...counts) {
  return counts.flatMap((n, i) =>
    Array.from({ length: n }, (_, j) => ({
      department: 'D' + i,
      _id: i + '-' + j,
      roll: 'R' + i + j,
    }))
  )
}
test('odd-sized halls can each seat one extra member of a larger department', () => {
  const students = people(7, 5),
    seats = allocate(halls, students)
  assert.equal(seats.length, 12)
  assert.equal(seatLabel(seats[8]), 'C3')
  assert.deepEqual(seats, allocate(halls, students))
  assert.ok(validate(seats, halls, students))
})
test('a single department leaves gaps, even across halls', () => {
  const students = people(7)
  assert.equal(allocate(halls, students).filter((s) => !s.studentId).length, 5)
})
test('capacity and department limitations are distinct', () => {
  assert.throws(() => allocate(halls, people(7, 6)), /Insufficient/)
  assert.throws(() => allocate(halls, people(8, 2)), /at most 7/)
})
test('duplicates, missing students, non-roster assignments and bad coordinates are rejected', () => {
  const students = people(6, 6)
  for (const patch of [
    { studentId: null },
    { studentId: 'stranger' },
    { row: 9 },
    { studentId: '0-0' },
  ]) {
    const seats = allocate(halls, students)
    Object.assign(seats.at(-1), patch)
    assert.throws(() => validate(seats, halls, students))
  }
})
test('check both dimensions and allow diagonals', () => {
  const rooms = [{ _id: 'r', rows: 2, cols: 2 }],
    students = people(2, 2)
  for (const i of [1, 2]) {
    const s = allocate(rooms, students)
    assert.equal(s[0].studentId[0], s[3].studentId[0])
    ;[s[0].studentId, s[i].studentId] = [s[i].studentId, s[0].studentId]
    assert.throws(() => validate(s, rooms, students), /conflict/)
  }
})

test('a blocked desk keeps its coordinates and cannot hold an assignment', () => {
  const room = [{ _id: 'H', rows: 1, cols: 3, blocked: ['A2'] }]
  const roster = people(2)
  const seats = allocate(room, roster)
  assert.equal(seats[1].studentId, null)
  assert.equal(seatLabel(seats[2]), 'A3')
  assert.throws(() => allocate(room, people(2, 1)), /Insufficient/)
  seats[1].studentId = seats[2].studentId
  seats[2].studentId = null
  assert.throws(() => validate(seats, room, roster), /blocked seat/)
  seats[1].blocked = false
  assert.throws(() => validate(seats, room, roster), /blocked seat/)
})

test('compare the department limit with exhaustive search for every nonempty 3 by 3 layout', () => {
  const indexes = Array.from({ length: 9 }, (_, i) => i)
  const labels = indexes.map((i) => seatLabel({ row: Math.floor(i / 3), col: i % 3 }))
  const independent = []
  for (let mask = 1; mask < 512; mask++) {
    const occupied = indexes.filter((i) => mask & (1 << i))
    if (
      occupied.every((i) => !occupied.includes(i + 3) && (i % 3 === 2 || !occupied.includes(i + 1)))
    )
      independent.push({ mask, count: occupied.length })
  }
  for (let available = 1; available < 512; available++) {
    const blocked = labels.filter((_, i) => !(available & (1 << i)))
    const rooms = [{ _id: 'H', rows: 3, cols: 3, blocked }]
    const best = Math.max(
      ...independent.filter((x) => (x.mask & available) === x.mask).map((x) => x.count)
    )
    checkCapacity(rooms, people(best))
    assert.throws(() => checkCapacity(rooms, people(best + 1)), /at most|Insufficient/)
  }
})
