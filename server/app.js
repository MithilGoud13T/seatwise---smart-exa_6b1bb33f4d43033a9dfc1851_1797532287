import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import { rateLimit } from 'express-rate-limit'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { fileURLToPath } from 'node:url'
import {
  User,
  Audit,
  Student,
  Plan,
  Exam,
  records,
  transaction,
  id,
  schemas,
  versionRequest,
  swapRequest,
  revision,
} from './models.js'
import { check } from './allocation.js'
import { getRecord, log, saveRecord, changePlan, loadExam, timetable } from './scheduling.js'
import { ticket, seating, timetableCsv } from './exports.js'

const identity = ({ _id, email, role, name, studentId }) => ({ _id, email, role, name, studentId })
const roles =
  (...permitted) =>
  (req, res, next) => {
    check(req.user, 'Please sign in.', 401)
    check(permitted.includes(req.user.role), 'This action is restricted to another role.', 403)
    next()
  }
const throttle = (limit) =>
  rateLimit({
    limit,
    windowMs: 60000,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests. Try again in one minute.' },
  })

export function createApp({ secret, origin, secure = false, demo = false }) {
  if (!secret || Buffer.byteLength(secret) < 32)
    throw new Error('Set JWT_SECRET to at least 32 random bytes.')
  if (secure && !origin?.startsWith('https://'))
    throw new Error('Set APP_ORIGIN to the public HTTPS origin in production.')
  const app = express()
  const api = express.Router()
  app.disable('x-powered-by')
  app.use(
    helmet({
      strictTransportSecurity: secure,
      contentSecurityPolicy: { directives: { 'upgrade-insecure-requests': secure ? [] : null } },
    })
  )
  app.use('/api', api)
  api.use(cors({ origin, credentials: true }), cookieParser(), express.json({ limit: '300kb' }))
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      check(!req.get('origin') || req.get('origin') === origin, 'Unrecognised request origin.', 403)
      check(req.is('application/json'), 'Please send JSON.', 415)
    }
    next()
  })
  const cookie = { httpOnly: true, secure, sameSite: 'strict', path: '/' }
  api.post('/lookup', throttle(25), async (req, res) => {
    const { roll } = schemas.lookup.parse(req.body)
    const student = await Student.findOne({ roll }).lean()
    res.json(await timetable(student, true))
  })
  api.post('/auth/login', throttle(12), async (req, res) => {
    const { email, password } = schemas.login.parse(req.body)
    const user = await User.findOne({ email }).select('+passwordHash').lean()
    const valid = await bcrypt.compare(
      password,
      user?.passwordHash || '$2b$12$hWNB5n5y.bJ12k0tk2b.toVg0o6Rsmh.xJqAlWCWxU6ryY5udqz1a'
    )
    check(user && valid, 'Email or password is incorrect.', 401)
    const token = jwt.sign({ sub: user._id, v: user.tokenVersion }, secret, {
      algorithm: 'HS256',
      expiresIn: '4h',
      issuer: 'seatwise',
    })
    res.cookie('session', token, { ...cookie, maxAge: 14400000 }).json(identity(user))
  })
  api.use(async (req, res, next) => {
    let claims
    try {
      claims = jwt.verify(req.cookies.session, secret, {
        algorithms: ['HS256'],
        issuer: 'seatwise',
      })
    } catch {}
    if (claims) req.user = await User.findOne({ _id: claims.sub, tokenVersion: claims.v }).lean()
    next()
  })
  api.get('/session', (req, res) => res.json({ user: req.user ? identity(req.user) : null, demo }))
  api.post('/auth/logout', async (req, res) => {
    if (req.user) await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } })
    res.clearCookie('session', cookie).json({ ok: true })
  })
  api.post(
    '/auth/password',
    roles('officer', 'admin', 'student'),
    throttle(8),
    async (req, res) => {
      const input = schemas.change.parse(req.body)
      const user = await User.findById(req.user._id).select('+passwordHash')
      check(
        await bcrypt.compare(input.current, user.passwordHash),
        'Current password is incorrect.',
        400
      )
      const passwordHash = await bcrypt.hash(input.password, 12)
      const result = await User.updateOne(
        { _id: user._id, tokenVersion: req.user.tokenVersion },
        { $set: { passwordHash }, $inc: { tokenVersion: 1 } }
      )
      check(result.modifiedCount, 'Sign in again and retry.')
      res.clearCookie('session', cookie).json({ ok: true })
    }
  )
  api.get('/student/timetable', roles('student'), async (req, res) => {
    const student = await getRecord(Student, req.user.studentId, null)
    res.json({ student, entries: await timetable(student, false) })
  })
  api.get('/student/timetable.csv', roles('student'), async (req, res) => {
    const student = await getRecord(Student, req.user.studentId, null)
    await timetableCsv(res, await timetable(student, false))
  })
  api.get('/student/ticket.pdf', roles('student'), async (req, res) => {
    const student = await getRecord(Student, req.user.studentId, null)
    const entries = await timetable(student, true)
    check(entries.length, 'There are no published seats yet.', 404)
    ticket(res, student, entries)
  })
  api.use(roles('admin', 'officer'))
  api.get('/users', roles('admin'), async (req, res) =>
    res.json((await User.find().sort({ name: 1 }).lean()).map(identity))
  )
  api.post('/auth/register', roles('admin'), throttle(12), async (req, res) => {
    const { password, ...data } = schemas.register.parse(req.body)
    const passwordHash = await bcrypt.hash(password, 12)
    const user = await transaction(async (session) => {
      if (data.studentId) data.name = (await getRecord(Student, data.studentId, session)).name
      const [newUser] = await User.create([{ ...data, passwordHash }], { session })
      await log(session, req.user, 'Registered ' + data.role, data.email, newUser._id)
      return identity(newUser)
    })
    res.status(201).json(user)
  })
  api.delete('/users/:key', roles('admin'), async (req, res) => {
    const key = id.parse(req.params.key)
    await transaction(async (session) => {
      const target = await getRecord(User, key, session)
      check(target.role !== 'admin', 'Administrator accounts are protected.', 403)
      await User.deleteOne({ _id: key }, { session })
      await log(session, req.user, 'Revoked account', target.email, key)
    })
    res.status(204).end()
  })
  api.get('/audit', async (req, res) =>
    res.json(await Audit.find().sort({ createdAt: -1 }).limit(200).lean())
  )
  api.get('/reports', async (req, res) => {
    const departments = await Student.aggregate([
      { $group: { _id: '$department', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
    ])
    const plans = await Plan.aggregate([
      { $unwind: '$seats' },
      { $match: { 'seats.blocked': { $ne: true } } },
      {
        $group: {
          _id: '$examId',
          total: { $sum: 1 },
          occupied: { $sum: { $cond: ['$seats.studentId', 1, 0] } },
        },
      },
    ])
    res.json({ departments, plans })
  })
  for (const [kind, model] of Object.entries(records)) {
    const path = '/' + kind
    api.get(path, async (req, res) =>
      res.json(
        await model
          .find()
          .sort(kind === 'exams' ? { start: 1 } : kind === 'students' ? { roll: 1 } : { name: 1 })
          .lean()
      )
    )
    api.get(path + '/:key', async (req, res) =>
      res.json(await getRecord(model, id.parse(req.params.key), null))
    )
    for (const method of ['post', 'put', 'delete']) {
      api[method](method === 'post' ? path : path + '/:key', async (req, res) => {
        const key = method === 'post' ? null : id.parse(req.params.key)
        const schema =
          method === 'delete'
            ? kind === 'exams'
              ? versionRequest
              : z.strictObject({})
            : kind === 'exams' && key
              ? schemas.exams.extend({ revision })
              : schemas[kind]
        const input = schema.parse(req.body)
        const result = await transaction((session) =>
          saveRecord(session, req.user, kind, key, input, method === 'delete')
        )
        res.status(key ? 200 : 201).json(result)
      })
    }
  }
  api.get('/exams/:key/plan', async (req, res) => {
    const plan = await Plan.findOne({ examId: id.parse(req.params.key) }).lean()
    check(plan, 'Generate a plan first.', 404)
    res.json(plan)
  })
  for (const action of ['allocate', 'swap', 'publish', 'discard']) {
    api.post('/exams/:key/' + action, async (req, res) => {
      const key = id.parse(req.params.key)
      const body = (action === 'swap' ? swapRequest : versionRequest).parse(req.body)
      res.json(await transaction((session) => changePlan(session, req.user, key, action, body)))
    })
  }
  api.get('/exams/:key/export/:format', async (req, res) => {
    const format = z.enum(['xlsx', 'csv', 'pdf']).parse(req.params.format)
    const exam = await getRecord(Exam, id.parse(req.params.key), null)
    const plan = await Plan.findOne({ examId: exam._id }).lean()
    check(plan, 'Generate a plan first.', 404)
    await seating(res, exam, plan, await loadExam(exam, null), format)
  })
  api.use((req, res) => res.status(404).json({ error: 'Unknown API route.' }))
  app.use(express.static(fileURLToPath(new URL('../client/dist', import.meta.url))))
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    if (err instanceof z.ZodError) {
      const issue = err.issues[0]
      return res
        .status(400)
        .json({ error: [issue.path.join(' '), issue.message].filter(Boolean).join(' — ') })
    }
    if (err.code === 11000)
      return res.status(409).json({
        error:
          'A record with the same ' +
          Object.keys(err.keyPattern || {}).join(' and ') +
          ' already exists.',
      })
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' })
    if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message })
    console.error(err.name, err.code || 'unexpected error')
    res.status(500).json({ error: 'The operation failed. Check the server log.' })
  })
  return app
}
