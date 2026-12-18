import 'dotenv/config'
import { connect } from './models.js'
import { createApp } from './app.js'
const { PORT = 4000, APP_ORIGIN, MONGODB_URI, JWT_SECRET, NODE_ENV } = process.env
if (!MONGODB_URI) throw new Error('Configure .env for persistent storage or run npm run demo.')
const app = createApp({
  origin: APP_ORIGIN || 'http://127.0.0.1:' + PORT,
  secret: JWT_SECRET,
  secure: NODE_ENV === 'production',
})
await connect(MONGODB_URI)
app.listen(Number(PORT), '127.0.0.1', () => console.log('SeatWise on http://127.0.0.1:' + PORT))
