import mongoose from 'mongoose'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'

const { Schema, model } = mongoose
const required = (type) => ({ type, required: true })
const str = required(String)
const ref = (name) => ({ ...str, ref: name })
const unique = { ...str, unique: true }
function entity(name, fields) {
  const schema = new Schema(
    { _id: { type: String, default: randomUUID }, ...fields },
    { timestamps: true, versionKey: false, strict: 'throw' }
  )
  return model(name, schema)
}
export const User = entity('User', {
  email: unique,
  name: str,
  passwordHash: { ...str, select: false },
  role: { ...str, enum: ['admin', 'officer', 'student'] },
  studentId: { type: String, ref: 'Student', unique: true, sparse: true },
  tokenVersion: { type: Number, default: 0 },
})
export const Student = entity('Student', {
  roll: unique,
  name: str,
  department: str,
  semester: required(Number),
})
export const Subject = entity('Subject', { code: unique, name: str })
export const Building = entity('Building', { name: unique })
export const Floor = entity('Floor', { name: str, buildingId: ref('Building') })
Floor.schema.index({ buildingId: 1, name: 1 }, { unique: true })
export const Hall = entity('Hall', {
  name: unique,
  floorId: ref('Floor'),
  rows: required(Number),
  cols: required(Number),
  blocked: [String],
})
export const Exam = entity('Exam', {
  subjectId: ref('Subject'),
  start: required(Date),
  end: required(Date),
  studentIds: [ref('Student')],
  hallIds: [ref('Hall')],
  status: { ...str, enum: ['Scheduled', 'Draft', 'Published'], default: 'Scheduled' },
  revision: { type: Number, default: 0 },
})
Exam.schema.index({ studentIds: 1, start: 1, end: 1 })
Exam.schema.index({ hallIds: 1, start: 1, end: 1 })
const seat = new Schema(
  {
    hallId: ref('Hall'),
    row: required(Number),
    col: required(Number),
    blocked: { type: Boolean, default: false },
    studentId: { type: String, ref: 'Student', default: null },
  },
  { _id: false }
)
export const Plan = entity('AllocationPlan', {
  examId: { ...ref('Exam'), unique: true },
  seats: [seat],
  publishedAt: Date,
})
// Published lookups need one seat, not the entire room layout.
export const Allocation = entity('SeatingAllocation', {
  examId: ref('Exam'),
  planId: ref('AllocationPlan'),
  studentId: ref('Student'),
  hallId: ref('Hall'),
  row: required(Number),
  col: required(Number),
  revision: required(Number),
})
Allocation.schema.index({ studentId: 1, examId: 1 }, { unique: true })
Allocation.schema.index({ examId: 1, hallId: 1, row: 1, col: 1 }, { unique: true })
export const Audit = entity('AuditLog', { actor: str, action: str, detail: str, target: String })
Audit.schema.index({ createdAt: -1 })
export const Gate = model('WriteGate', new Schema({ _id: String, n: Number }))
export const records = {
  students: Student,
  subjects: Subject,
  buildings: Building,
  floors: Floor,
  halls: Hall,
  exams: Exam,
}

export async function connect(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 12000 })
  const hello = await mongoose.connection.db.admin().command({ hello: 1 })
  if (!hello.setName && hello.msg !== 'isdbgrid')
    throw new Error('Use MongoDB Atlas or a replica set. Transactions require a replica set.')
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()))
  await Gate.updateOne({ _id: 'schedule' }, { $setOnInsert: { n: 0 } }, { upsert: true })
}

// The first write forces concurrent writers to retry with a fresh read snapshot.
// This prevents two requests from both passing the same free-room check.
export function transaction(fn) {
  return mongoose.connection.transaction(
    async (session) => {
      await Gate.updateOne({ _id: 'schedule' }, { $inc: { n: 1 } }, { session })
      return fn(session)
    },
    { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } }
  )
}

const label = z
  .string()
  .trim()
  .min(1)
  .max(72)
  .regex(
    /^[\p{L}\p{N}][\p{L}\p{M}\p{N} &.,'()_/+-]*$/u,
    'Start with a letter or number and use regular text.'
  )
const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9_-]{0,23}$/, 'Use 1–24 letters, digits, hyphens or underscores.')
export const id = z.uuid()
const ids = (max) =>
  z
    .array(id)
    .min(1)
    .max(max)
    .refine((a) => new Set(a).size === a.length, 'Duplicate selection.')
const time = z.iso.datetime().transform((v) => new Date(v))
const dimension = z.number().int().min(1).max(26)
export const password = z
  .string()
  .min(10)
  .max(72)
  .refine((v) => Buffer.byteLength(v) <= 72, 'Password exceeds 72 bytes.')
const email = z.string().trim().toLowerCase().max(160).email()
export const schemas = {
  students: z.strictObject({
    name: label,
    roll: code,
    department: code,
    semester: z.number().int().min(1).max(12),
  }),
  subjects: z.strictObject({ name: label, code }),
  buildings: z.strictObject({ name: label }),
  floors: z.strictObject({ name: label, buildingId: id }),
  halls: z
    .strictObject({
      name: label,
      floorId: id,
      rows: dimension,
      cols: dimension,
      blocked: z
        .array(
          z
            .string()
            .trim()
            .toUpperCase()
            .regex(/^[A-Z][1-9][0-9]?$/, 'Use a seat label such as A1.')
        )
        .max(675)
        .default([]),
    })
    .refine(
      (h) => new Set(h.blocked).size === h.blocked.length,
      'Each blocked seat must be unique.'
    )
    .refine(
      (h) =>
        h.blocked.every(
          (code) => code.charCodeAt(0) - 65 < h.rows && Number(code.slice(1)) <= h.cols
        ),
      'Blocked seat outside this hall.'
    )
    .refine((h) => h.blocked.length < h.rows * h.cols, 'Leave at least one usable seat.'),
  exams: z.strictObject({
    subjectId: id,
    start: time,
    end: time,
    studentIds: ids(3000),
    hallIds: ids(50),
  }),
  register: z
    .strictObject({
      name: label,
      email,
      password,
      role: z.enum(['officer', 'student']),
      studentId: id.optional(),
    })
    .refine(
      (v) => (v.role === 'student') === !!v.studentId,
      'Only student accounts require a student record.'
    ),
  login: z.strictObject({ email, password: z.string().min(1).max(100) }),
  lookup: z.strictObject({ roll: code }),
  change: z.strictObject({ current: z.string().max(100), password }),
}
export const revision = z.number().int().nonnegative()
export const swapRequest = z.strictObject({
  revision,
  first: z.number().int().nonnegative(),
  second: z.number().int().nonnegative(),
})
export const versionRequest = z.strictObject({ revision })
