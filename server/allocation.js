export function check(ok, message, status = 409) {
  if (!ok) throw Object.assign(new Error(message), { status })
}
export const seatLabel = ({ row, col }) => String.fromCharCode(65 + row) + (col + 1)
const size = (h) => h.rows * h.cols
export const capacity = (h) => size(h) - (h.blocked?.length || 0)

function grid(halls) {
  return halls.flatMap((h) => {
    const blocked = new Set(h.blocked)
    return Array.from({ length: size(h) }, (_, i) => {
      const seat = { hallId: h._id, row: Math.floor(i / h.cols), col: i % h.cols, studentId: null }
      seat.blocked = blocked.has(seatLabel(seat))
      return seat
    })
  })
}

// A rectangular grid is bipartite. With blocked desks, the single-department
// limit is the number of available cells minus a maximum matching (König).
function departmentLimit(hall) {
  if (!hall.blocked?.length) return Math.ceil(size(hall) / 2)
  const cells = grid([hall]),
    matched = new Map()
  const { rows, cols } = hall
  function augment(i, seen) {
    const { row, col } = cells[i]
    for (const [r, c] of [
      [row - 1, col],
      [row + 1, col],
      [row, col - 1],
      [row, col + 1],
    ]) {
      if (r < 0 || c < 0 || r >= rows || c >= cols) continue
      const j = r * cols + c
      if (cells[j].blocked || seen.has(j)) continue
      seen.add(j)
      if (!matched.has(j) || augment(matched.get(j), seen)) {
        matched.set(j, i)
        return true
      }
    }
    return false
  }
  cells.forEach((s, i) => {
    if (!s.blocked && (s.row + s.col) % 2 === 0) augment(i, new Set())
  })
  return capacity(hall) - matched.size
}

function neighbours(seats) {
  const seen = new Map()
  return seats.map(({ hallId, row, col }, i) => {
    const key = (r, c) => hallId + '/' + r + '/' + c
    seen.set(key(row, col), i)
    return [seen.get(key(row - 1, col)), seen.get(key(row, col - 1))].filter((v) => v !== undefined)
  })
}

// Check a complete plan independently, including its physical coordinates.
export function validate(seats, halls, students) {
  const expected = grid(halls)
  check(expected.length === seats.length, 'The seat count has changed.')
  const departments = new Map(students.map((s) => [s._id, s.department]))
  const occupied = new Set()
  const previous = neighbours(seats)
  for (const [i, s] of seats.entries()) {
    const e = expected[i]
    check(
      s.hallId === e.hallId && s.row === e.row && s.col === e.col,
      'Invalid hall or seat coordinates.'
    )
    check(
      Boolean(s.blocked) === e.blocked && (!e.blocked || s.studentId === null),
      'Invalid blocked seat at ' + seatLabel(e) + '.'
    )
    if (s.studentId === null) continue
    check(
      departments.has(s.studentId) && !occupied.has(s.studentId),
      'Ineligible or duplicate student.'
    )
    occupied.add(s.studentId)
    const dept = departments.get(s.studentId)
    for (const j of previous[i])
      check(
        dept !== departments.get(seats[j].studentId),
        dept +
          ' conflict at ' +
          seatLabel(seats[j]) +
          ' and ' +
          seatLabel(s) +
          '. Select a different pair.'
      )
  }
  check(occupied.size === students.length, 'Every registered candidate needs a seat.')
  return true
}

export function checkCapacity(halls, students) {
  const total = halls.reduce((n, h) => n + capacity(h), 0)
  check(halls.reduce((n, h) => n + size(h), 0) <= 10000, 'Select up to 10,000 seats per exam.', 422)
  check(
    students.length <= total,
    'Insufficient capacity. ' +
      students.length +
      ' candidates need ' +
      (students.length - total) +
      ' more seats.'
  )
  const limit = halls.reduce((n, h) => n + departmentLimit(h), 0)
  const groups = Object.groupBy(students, (s) => s.department)
  for (const [dept, list] of Object.entries(groups))
    check(
      list.length <= limit,
      dept +
        ' has ' +
        list.length +
        ' candidates. These halls fit at most ' +
        limit +
        ' from one department. Add another hall.'
    )
  return groups
}

export function allocate(halls, students) {
  const groups = checkCapacity(halls, students)
  const seats = grid(halls)
  const prev = neighbours(seats)
  const batches = Object.values(groups)
    .map((group) => group.sort((a, b) => a.roll.localeCompare(b.roll)))
    .sort((a, b) => b.length - a.length || a[0].department.localeCompare(b[0].department))
  const dept = new Map(students.map((s) => [s._id, s.department]))
  const fits = () =>
    seats.every(
      (s, i) =>
        !s.studentId || prev[i].every((j) => dept.get(seats[j].studentId) !== dept.get(s.studentId))
    )
  // Alternate large departments along the rows, skipping seats when necessary.
  const remaining = batches.map((group) => group.length)
  for (const [i, s] of seats.entries()) {
    if (s.blocked) continue
    const blocked = prev[i].map((j) => dept.get(seats[j].studentId))
    let best = -1
    for (const [k, n] of remaining.entries()) {
      if (n > (remaining[best] || 0) && !blocked.includes(batches[k][0].department)) best = k
    }
    if (best >= 0) {
      const next = batches[best].length - remaining[best]
      s.studentId = batches[best][next]._id
      remaining[best]--
    }
  }
  if (remaining.some(Boolean)) {
    // Cells of one checkerboard colour are independent. Try filling long
    // batches there first, leaving a short batch or empty gap at the seam.
    const even = [],
      odd = []
    for (const s of seats) if (!s.blocked) ((s.row + s.col) % 2 ? odd : even).push(s)
    const orders = [batches, [batches[0], ...batches.slice(1).reverse()]]
    let success = false
    outer: for (const batchesInOrder of orders) {
      const list = batchesInOrder.flat()
      for (const [first, tail] of [
        [even, odd],
        [odd, even],
      ]) {
        for (const second of [tail, [...tail].reverse()]) {
          for (const gap of [0, even.length + odd.length - list.length]) {
            const order = first.concat(second)
            for (const [i, s] of order.entries()) {
              const at = i < first.length ? i : i - gap
              s.studentId = i >= first.length && at < first.length ? null : (list[at]?._id ?? null)
            }
            if (fits()) {
              success = true
              break outer
            }
          }
        }
      }
    }
    check(
      success,
      'No valid arrangement found by the planner. Add a hall or change the group mix.',
      422
    )
  }
  validate(seats, halls, students)
  return seats
}
