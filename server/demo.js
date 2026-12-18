import { randomBytes } from 'node:crypto'
import mongoose from 'mongoose'
import { temporaryDB } from './temporary-db.js'
import { connect } from './models.js'
import { createApp } from './app.js'
import { seed } from './seed.js'
const db = await temporaryDB()
const port = Number(process.env.PORT || 4000)
const development = process.argv.includes('--dev')
const origin = 'http://127.0.0.1:' + (development ? 5173 : port)
await connect(db.getUri('seatwise_demo'))
await seed()
const app = createApp({ origin, secret: randomBytes(48).toString('hex'), demo: true })
const server = app.listen(port, '127.0.0.1')
let vite
if (development) {
  const { createServer } = await import('vite')
  vite = await createServer({
    root: 'client',
    server: {
      port: 5173,
      host: '127.0.0.1',
      strictPort: true,
      proxy: { '/api': 'http://127.0.0.1:' + port },
    },
  })
  await vite.listen()
}
console.log('SeatWise demo ready at ' + origin + ' • Changes last until the server stops.')
console.log(
  'Accounts: admin@seatwise.test, officer@seatwise.test, student@seatwise.test • Password: SeatWise!26'
)
async function stop() {
  server.close()
  await vite?.close()
  await mongoose.disconnect()
  await db.stop()
  process.exit()
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
