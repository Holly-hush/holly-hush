// Loads the built Lambda bundle the way Lambda does and calls it a few times.
//
// The unit tests run the TypeScript source, so they cannot see a bundle that crashes at startup
// (for example "Dynamic require of node:https is not supported", which made every route return 500
// after a deploy). This is the one check that runs the file that actually gets deployed.
//
// Run it after `npm run build -w backend`:  npm run smoke -w backend
// It never touches AWS. DynamoDB requests go to a tiny server started here on 127.0.0.1 that answers
// with an empty JSON object, so the create, join and read routes run through the real SDK without a table.
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

// Fake credentials only count when nothing else can supply some: drop any profile the shell has set.
for (const name of ['AWS_PROFILE', 'AWS_DEFAULT_PROFILE', 'AWS_SHARED_CREDENTIALS_FILE', 'AWS_CONFIG_FILE', 'AWS_SESSION_TOKEN', 'AWS_CONTAINER_CREDENTIALS_RELATIVE_URI', 'AWS_CONTAINER_CREDENTIALS_FULL_URI', 'AWS_WEB_IDENTITY_TOKEN_FILE']) {
  delete process.env[name]
}

const bundle = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist/handler.mjs')
const logged = []
const originalError = console.error
console.error = (...args) => logged.push(args.map(String).join(' '))

// A stand-in for DynamoDB: every request succeeds with `{}`, except a read of group g_boom, which is a server error.
const targets = []
const server = http.createServer((req, res) => {
  let raw = ''
  req.on('data', (chunk) => (raw += chunk))
  req.on('end', () => {
    const target = String(req.headers['x-amz-target'] ?? '')
    targets.push(target.replace('DynamoDB_20120810.', ''))
    let key = ''
    try {
      key = JSON.parse(raw)?.Key?.pk?.S ?? ''
    } catch {
      // not JSON: treat as an ordinary request
    }
    res.setHeader('content-type', 'application/x-amz-json-1.0')
    if (target.endsWith('GetItem') && key === 'GROUP#g_boom') {
      res.statusCode = 500
      res.end('{"__type":"com.amazonaws.dynamodb.v20120810#InternalServerError","message":"boom sub-secret m_secret"}')
    } else {
      res.statusCode = 200
      res.end('{}')
    }
  })
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))

process.env.TABLE_NAME = 'smoke-test-table'
process.env.AWS_REGION = 'ap-south-1'
process.env.AWS_ACCESS_KEY_ID = 'smoke'
process.env.AWS_SECRET_ACCESS_KEY = 'smoke'
process.env.AWS_ENDPOINT_URL_DYNAMODB = `http://127.0.0.1:${server.address().port}`
process.env.AWS_MAX_ATTEMPTS = '1'
process.env.AWS_EC2_METADATA_DISABLED = 'true'

// Never hang: if anything stalls, fail the run.
setTimeout(() => {
  originalError('FAIL the smoke test timed out after 30 seconds')
  process.exit(1)
}, 30_000)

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
function finish() {
  if (failures > 0) {
    originalError(`bundle smoke test failed: ${failures} of ${checks} checks`)
    process.exit(1)
  }
  console.log(`bundle smoke test passed: ${checks} checks`)
  process.exit(0)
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

// Lambda calls handler(event, context); the context must never be mistaken for anything else.
const lambdaContext = { functionName: 'smoke', awsRequestId: 'smoke-request', getRemainingTimeInMillis: () => 1000 }
const call = (method, route, claims, body) =>
  mod.handler(
    {
      body: body === undefined ? undefined : JSON.stringify(body),
      requestContext: { http: { method, path: route }, ...(claims ? { authorizer: { jwt: { claims } } } : {}) },
    },
    lambdaContext,
  )
const claims = { sub: 'smoke-sub' }

const health = await call('GET', '/health')
check('GET /health is 200 with {"ok":true}', health.statusCode === 200 && health.body === '{"ok":true}', `got ${health.statusCode}`)

const unsigned = await call('POST', '/join')
check('a route without verified claims is 401', unsigned.statusCode === 401, `got ${unsigned.statusCode}`)

const unknown = await call('GET', '/no-such-route', claims)
check('an unknown path is 404', unknown.statusCode === 404, `got ${unknown.statusCode}`)

// Create: runs the invite code, the hashing, validation and the one transaction through the real SDK.
const created = await call('POST', '/groups', claims, { name: 'Smoke', budgetInr: 100, exchangeDate: '2026-12-25', displayName: 'Smoke Host' })
const createdBody = JSON.parse(created.body)
check('POST /groups is 201 with a group id and an invite code', created.statusCode === 201 && typeof createdBody.groupId === 'string' && /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(createdBody.inviteCode ?? ''), `got ${created.statusCode}`)
check('that create wrote group and invite in one transaction', targets.includes('TransactWriteItems'), JSON.stringify(targets))
check('and the response holds no sub', !created.body.includes('smoke-sub'))

// Join: the invite lookup runs against the stand-in, which knows no such invite.
const joined = await call('POST', '/join', claims, { inviteCode: 'AAAA-AAAA-AAAA', displayName: 'Smoke Guest' })
check('POST /join with an unknown invite is 404 INVITE_INVALID', joined.statusCode === 404 && JSON.parse(joined.body).error === 'INVITE_INVALID', `got ${joined.statusCode}`)

const missing = await call('GET', '/groups/g_smoke', claims)
check('GET /groups/<unknown> is 404 NOT_FOUND', missing.statusCode === 404 && JSON.parse(missing.body).error === 'NOT_FOUND', `got ${missing.statusCode}`)
check('no application error was logged so far', logged.length === 0, JSON.stringify(logged))

// A server error from DynamoDB must become a fixed 500 and log only the error type.
const boom = await call('GET', '/groups/g_boom', claims)
check('a DynamoDB server error is a fixed 500 INTERNAL_ERROR', boom.statusCode === 500 && JSON.parse(boom.body).error === 'INTERNAL_ERROR', `got ${boom.statusCode}`)
check('that failure logged only "unexpected error <type>"', logged.length === 1 && /^unexpected error \w+$/.test(logged[0] ?? ''), JSON.stringify(logged))
check('and nothing from the error reached the response', !/boom|secret|smoke/.test(boom.body))

server.close()
finish()
