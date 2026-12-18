// A real, isolated, one-member MongoDB replica set for local demos and tests.
import { MongoMemoryReplSet } from 'mongodb-memory-server-core'
export function temporaryDB() {
  return MongoMemoryReplSet.create({
    binary: { version: process.env.MONGOMS_VERSION || '7.0.24' },
    replSet: {
      count: 1,
      storageEngine: 'wiredTiger',
      ip: '127.0.0.1',
      args: process.platform === 'win32' ? [] : ['--nounixsocket'],
    },
  })
}
