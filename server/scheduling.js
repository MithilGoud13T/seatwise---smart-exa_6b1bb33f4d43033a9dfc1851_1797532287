import {
  Audit,
  Student,
  Subject,
  Hall,
  Floor,
  Building,
  Exam,
  Plan,
  Allocation,
  User,
  records,
} from './models.js'
import { allocate, check, checkCapacity, validate, seatLabel } from './allocation.js'

export async function log(session, user, action, detail, target) {
  await Audit.create([{ actor: user.email, action, detail, target }], { session })
}

export async function getRecord(model, id, session) {
  const doc = await model.findById(id).session(session).lean()
  check(doc, model.modelName + ' could not be found.', 404)
  return doc
}

async function listByIds(model, ids, session) {
  const list = await model
    .find({ _id: { $in: ids } })
    .session(session)
    .lean()
  check(list.length === ids.length, 'One or more ' + model.modelName + ' records are missing.', 422)
  const index = new Map(list.map((item) => [item._id, item]))
  return ids.map((key) => index.get(key))
}
export async function loadExam(exam, session) {
  const subject = await getRecord(Subject, exam.subjectId, session)
  const students = await listByIds(Student, exam.studentIds, session)
  const halls = await listByIds(Hall, exam.hallIds, session)
  return { students, halls, subject }
}
async function validateSchedule(exam, session) {
  const { start, end, hallIds, studentIds } = exam
  check(start < end, 'End time must be after the start time.', 422)
  const info = await loadExam(exam, session)
  const overlap = { start: { $lt: end }, end: { $gt: start } }
  if (exam._id) overlap._id = { $ne: exam._id }
  const other = await Exam.findOne({
    ...overlap,
    $or: [{ studentIds: { $in: studentIds } }, { hallIds: { $in: hallIds } }],
  })
    .session(session)
    .lean()
  if (other) {
    const conflict = await getRecord(Subject, other.subjectId, session)
    const rolls = new Set(other.studentIds)
    const common = info.students.filter((s) => rolls.has(s._id))
    const rooms = info.halls.filter((h) => other.hallIds.includes(h._id))
    const reason = [
      common.length &&
        'Students ' +
          common
            .slice(0, 3)
            .map((s) => s.roll)
            .join(', ') +
          (common.length > 3 ? ' and ' + (common.length - 3) + ' more' : ''),
      rooms.length && 'Halls ' + rooms.map((h) => h.name).join(', '),
    ]
      .filter(Boolean)
      .join('. ')
    check(false, 'Timetable clash with ' + conflict.name + '. ' + reason + '.')
  }
  checkCapacity(info.halls, info.students)
  return info
}

const references = {
  students: [
    [Exam, 'studentIds'],
    [User, 'studentId'],
  ],
  subjects: [[Exam, 'subjectId']],
  buildings: [[Floor, 'buildingId']],
  floors: [[Hall, 'floorId']],
  halls: [[Exam, 'hallIds']],
}
export async function saveRecord(session, user, kind, key, input, remove = false) {
  const model = records[kind]
  const editing = Boolean(key)
  let detail = input?.name
  if (key) {
    const item = await getRecord(model, key, session)
    if (kind === 'exams') {
      check(
        item.status === 'Scheduled',
        'Only scheduled exams can be edited or deleted. Discard an unpublished draft first.'
      )
      check(item.revision === input.revision, 'Exam changed. Refresh before trying again.')
      detail = (await getRecord(Subject, item.subjectId, session)).name
    } else {
      detail = item.name
      for (const [linked, field] of references[kind]) {
        if (linked === User && !remove) continue
        check(
          !(await linked.exists({ [field]: key }).session(session)),
          'This record is in use by a ' + linked.modelName + '. Remove that reference first.'
        )
      }
    }
  }
  if (remove) await model.deleteOne({ _id: key }, { session })
  else {
    if (kind === 'floors') await getRecord(Building, input.buildingId, session)
    if (kind === 'halls') await getRecord(Floor, input.floorId, session)
    if (kind === 'exams') {
      const info = await validateSchedule({ ...input, _id: key }, session)
      detail = info.subject.name
      if (key) input = { ...input, revision: input.revision + 1 }
    }
    if (key) await model.updateOne({ _id: key }, { $set: input }, { session, runValidators: true })
    else key = (await model.create([input], { session }))[0]._id
  }
  await log(
    session,
    user,
    (remove ? 'Deleted ' : editing ? 'Updated ' : 'Created ') + model.modelName.toLowerCase(),
    detail,
    key
  )
  return { _id: key }
}

export async function changePlan(session, user, key, action, body) {
  const exam = await getRecord(Exam, key, session)
  check(exam.status !== 'Published', 'Published plans are locked.')
  check(body.revision === exam.revision, 'This plan changed. Refresh before making more changes.')
  const { students, halls, subject } = await validateSchedule(exam, session)
  const data = { status: 'Draft' }
  let note = subject.name
  if (action === 'allocate') {
    check(exam.status === 'Scheduled', 'A plan already exists.')
    const seats = allocate(halls, students)
    await Plan.create([{ examId: key, seats }], { session })
  } else {
    const plan = await Plan.findOne({ examId: key }).session(session).lean()
    check(plan && exam.status === 'Draft', 'Generate a draft first.')
    const { seats } = plan
    if (action === 'discard') {
      await Plan.deleteOne({ examId: key }, { session })
      data.status = 'Scheduled'
    } else if (action === 'swap') {
      const a = seats[body.first],
        b = seats[body.second]
      check(
        a && b && a.studentId !== b.studentId,
        'Select two different seats with at least one student.',
        422
      )
      check(!a.blocked && !b.blocked, 'A blocked seat cannot be swapped.', 422)
      ;[a.studentId, b.studentId] = [b.studentId, a.studentId]
      validate(seats, halls, students)
      await Plan.updateOne({ examId: key }, { $set: { seats } }, { session })
      const label = (s) => halls.find((h) => h._id === s.hallId).name + ' ' + seatLabel(s)
      note += ' · ' + label(a) + ' / ' + label(b)
    } else {
      check(action === 'publish', 'Unknown plan action.', 404)
      validate(seats, halls, students)
      await Plan.updateOne({ examId: key }, { $set: { publishedAt: new Date() } }, { session })
      await Allocation.insertMany(
        seats
          .filter((s) => s.studentId)
          .map(({ studentId, hallId, row, col }) => ({
            planId: plan._id,
            examId: key,
            studentId,
            hallId,
            row,
            col,
            revision: exam.revision + 1,
          })),
        { session, ordered: true }
      )
      data.status = 'Published'
    }
  }
  await Exam.updateOne({ _id: key }, { $set: data, $inc: { revision: 1 } }, { session })
  const verbs = {
    allocate: 'Generated plan',
    swap: 'Swapped seats',
    discard: 'Discarded draft',
    publish: 'Published plan',
  }
  await log(session, user, verbs[action], note, key)
  return { ...data, revision: exam.revision + 1 }
}

// Only expose the requesting student's assignment. Public responses omit identities.
export async function timetable(student, publicOnly) {
  if (!student) return []
  const exams = await Exam.find({
    studentIds: student._id,
    ...(publicOnly ? { status: 'Published' } : {}),
  })
    .sort({ start: 1 })
    .lean()
  const ids = exams.filter((e) => e.status === 'Published').map((e) => e._id)
  const assigned = await Allocation.find({ studentId: student._id, examId: { $in: ids } }).lean()
  const map = new Map(assigned.map((s) => [s.examId, s]))
  // Older databases contain only embedded seats. Read them without rewriting locked plans.
  const legacy = ids.filter((key) => !map.has(key))
  if (legacy.length) {
    const plans = await Plan.find(
      { examId: { $in: legacy }, publishedAt: { $ne: null } },
      { examId: 1, seats: { $elemMatch: { studentId: student._id } } }
    ).lean()
    for (const p of plans) if (p.seats?.length) map.set(p.examId, p.seats[0])
  }
  const subjects = await Subject.find({ _id: { $in: exams.map((e) => e.subjectId) } }).lean()
  const halls = await Hall.find({ _id: { $in: [...map.values()].map((s) => s.hallId) } })
    .populate({ path: 'floorId', populate: { path: 'buildingId' } })
    .lean()
  return exams
    .map((e) => {
      const s = map.get(e._id)
      const h = halls.find((item) => item._id === s?.hallId)
      const subject = subjects.find((item) => item._id === e.subjectId)
      const row = { name: subject?.name, code: subject?.code, start: e.start, end: e.end }
      if (s && h)
        Object.assign(row, {
          hall: h.name,
          floor: h.floorId.name,
          building: h.floorId.buildingId.name,
          seat: seatLabel(s),
        })
      return row
    })
    .filter((e) => !publicOnly || e.seat)
}
