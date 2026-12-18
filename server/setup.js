import 'dotenv/config'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { connect, User, schemas, password, transaction } from './models.js'
const { MONGODB_URI, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env
const { email } = schemas.login.parse({
  email: ADMIN_EMAIL,
  password: password.parse(ADMIN_PASSWORD),
})
await connect(MONGODB_URI)
try {
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12)
  await transaction(async (session) => {
    if (await User.exists({ role: 'admin' }).session(session))
      throw new Error('An administrator already exists. No changes made.')
    await User.create([{ name: 'Super Admin', email, role: 'admin', passwordHash }], { session })
  })
  console.log('Administrator created. Remove ADMIN_PASSWORD from .env.')
} finally {
  await mongoose.disconnect()
}
