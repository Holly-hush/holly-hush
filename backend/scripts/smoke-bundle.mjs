// Loads the built Lambda bundle the way Lambda does and calls it a few times.
//
// The unit tests run the TypeScript source, so they cannot see a bundle that crashes at startup
// (for example "Dynamic require of node:https is not supported", which made every route return 500
// after a deploy). This is the one check that runs the file that actually gets deployed.
//
// Run it after `npm run build -w backend`:  npm run smoke -w backend
// It never touches AWS: the DynamoDB call goes to a port where nothing listens and fails at once.
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

process.env.TABLE_NAME = 'smoke-test-table'
process.env.AWS_REGION = 'ap-south-1'
process.env.AWS_ACCESS_KEY_ID = 'smoke'
process.env.AWS_SECRET_ACCESS_KEY = 'smoke'
process.env.AWS_ENDPOINT_URL_DYNAMODB = 'http://127.0.0.1:9'
process.env.AWS_MAX_ATTEMPTS = '1'

const bundle = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist/handler.mjs')
const logged = []
const originalError = console.error
console.error = (...args) => logged.push(args.map(String).join(' '))

let failures = 0
let checks = 0
function check(label, ok, detail = '') {
  checks++
  if (!ok) {
    failures++
    originalError(`FAIL ${label} ${detail}`)
  } else {
    console.log(`ok   ${label}`)
  }
}

let mod
try {
  // A bundle that crashes at startup throws here, before any route is called.
  mod = await import(pathToFileURL(bundle).href)
} catch (err) {
  originalError(`FAIL the bundle does not load: ${err instanceof Error ? err.message : String(err)}`)
  process.exit(1)
}
check('the bundle exports a handler', typeof mod.handler === 'function')

const call = (method, route, claims) =>
  mod.handler({
    requestContext: { http: { method, path: route }, ...(claims ? { authorizer: { jwt: { claims } } } : {}) },
  })

const health = await call('GET', '/health')
check('GET /health is 200 with {"ok":true}', health.statusCode === 200 && health.body === '{"ok":true}', `got ${health.statusCode}`)

const unsigned = await call('POST', '/join')
check('a route without verified claims is 401', unsigned.statusCode === 401, `got ${unsigned.statusCode}`)

const unknown = await call('GET', '/no-such-route', { sub: 'smoke' })
check('an unknown path is 404', unknown.statusCode === 404, `got ${unknown.statusCode}`)

// A route that builds the DynamoDB client. It must fail cleanly (500, fixed body, error type only in the log),
// not throw out of the handler.
const dynamo = await call('GET', '/groups/g_smoke', { sub: 'smoke' })
check('a DynamoDB-backed route fails cleanly with a fixed 500 when the table is unreachable', dynamo.statusCode === 500 && JSON.parse(dynamo.body).error === 'INTERNAL_ERROR', `got ${dynamo.statusCode}`)
check('that failure logged only "unexpected error <type>"', logged.length === 1 && /^unexpected error \w+$/.test(logged[0] ?? ''), JSON.stringify(logged))
check('and nothing about the call leaked into the response', !dynamo.body.includes('smoke'))

if (failures > 0) {
  originalError(`bundle smoke test failed: ${failures} of ${checks} checks`)
  process.exit(1)
}
console.log(`bundle smoke test passed: ${checks} checks`)
process.exit(0)
