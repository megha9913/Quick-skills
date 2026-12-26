import 'dotenv/config'
import { createServer } from 'node:http'
import app from './app.js'
import { connectDatabase, ensureCollections } from './config/db.js'
import { getJwtConfig } from './config/auth.js'
import { createSocketServer } from './realtime/socketServer.js'
import { expireRingingCalls } from './services/callLifecycle.js'

const port = Number(process.env.PORT) || 5000

async function startServer() {
  try {
    getJwtConfig()
    await connectDatabase()
    await ensureCollections()

    const server = createServer(app)
    const io = createSocketServer(server)
    app.set('io', io)
    const callExpiryTimer = setInterval(() => {
      expireRingingCalls(io).catch((error) => {
        console.error('Unable to expire ringing calls:', error)
      })
    }, 2000)
    callExpiryTimer.unref()

    server.listen(port, () => {
      console.log(`QuickSkill backend listening on http://localhost:${port}`)
    })

    server.on('error', (error) => {
      console.error('Server error:', error)
      process.exitCode = 1
    })

    const shutdown = async (signal) => {
      console.log(`Received ${signal}; shutting down`)
      clearInterval(callExpiryTimer)
      await new Promise((resolve) => io.close(resolve))
      await mongooseDisconnect()
      process.exit(0)
    }

    process.once('SIGINT', () => shutdown('SIGINT'))
    process.once('SIGTERM', () => shutdown('SIGTERM'))
  } catch (error) {
    console.error('Unable to start QuickSkill backend:', error)
    process.exitCode = 1
  }
}

async function mongooseDisconnect() {
  const { default: mongoose } = await import('mongoose')
  await mongoose.disconnect()
}

startServer()
