import { appendFileSync, readFileSync } from 'node:fs'

// This is the existing public Firebase web app registration, not a credential.
const projectId = 'bible-search-ai'
const authDomain = 'bible-search-ai.firebaseapp.com'
const appId = '1:51955038891:web:3c4efb7aa69aa85fad55ee'

try {
  const config = JSON.parse(readFileSync(0, 'utf8'))
  const { apiKey } = config
  if (
    config.projectId !== projectId ||
    config.authDomain !== authDomain ||
    typeof apiKey !== 'string' ||
    apiKey.length !== 39 ||
    !/^AIza[\w-]+$/.test(apiKey)
  ) {
    throw new Error('Unexpected public Firebase config')
  }
  appendFileSync(process.env.GITHUB_OUTPUT, `apiKey=${apiKey}\nauthDomain=${authDomain}\nprojectId=${projectId}\nappId=${appId}\n`)
} catch {
  console.error('::error::Could not load the expected public Firebase Hosting configuration.')
  process.exitCode = 1
}
