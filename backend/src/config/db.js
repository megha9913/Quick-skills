import mongoose from 'mongoose'
import models from '../models/index.js'
import dns from 'node:dns'

const REQUIRED_DATABASE_NAME = 'quickskill'

export async function connectDatabase() {
  const mongoUri = process.env.MONGODB_URI
  const databaseName =
    process.env.MONGODB_DATABASE?.trim() || REQUIRED_DATABASE_NAME

  if (!mongoUri) {
    throw new Error('MONGODB_URI is required')
  }
  dns.setServers(['8.8.8.8', '8.8.4.4'])

  await mongoose.connect(mongoUri, {
    dbName: databaseName,
    serverSelectionTimeoutMS: 10000,
  })

  const connectedDatabaseName = mongoose.connection.db.databaseName
  if (connectedDatabaseName !== databaseName) {
    await mongoose.disconnect()
    throw new Error(
      `Expected database "${databaseName}", but connected to "${connectedDatabaseName}"`,
    )
  }

  console.log(`Connected to MongoDB database "${connectedDatabaseName}"`)
}

export async function ensureCollections() {
  const database = mongoose.connection.db
  const existingCollections = await database.listCollections().toArray()
  const existingNames = new Set(existingCollections.map(({ name }) => name))
  const collectionNames = Object.values(models).map(
    (model) => model.collection.collectionName,
  )

  const missingNames = collectionNames.filter((name) => !existingNames.has(name))

  if (missingNames.length > 0) {
    await Promise.all(
      missingNames.map((name) => database.createCollection(name)),
    )
  }

  await Promise.all(
    Object.values(models).map((model) => model.init()),
  )

  console.log(
    `Verified ${collectionNames.length} QuickSkill collections: ${collectionNames.join(', ')}`,
  )

  return collectionNames
}
