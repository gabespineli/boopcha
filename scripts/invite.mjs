import { randomBytes, createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

const [address, operation = 'invite', ...extra] = process.argv.slice(2)
const email = address?.trim().toLowerCase()
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
    !['invite', 'reset', 'cancel'].includes(operation) || extra.length) {
  console.error('Usage: npm run invite -- email@example.com [reset|cancel]')
  process.exit(1)
}
const project = 'tqjktedpvgymkrpiczuk'
if (readFileSync('supabase/.temp/project-ref', 'utf8').trim() !== project) throw Error('Link the Boopcha project first.')
const folder = join(process.env.LOCALAPPDATA || homedir(), 'Boopcha', 'private-links')
mkdirSync(folder, { recursive: true, mode: 0o700 })
const hash = value => createHash('sha256').update(value).digest('hex')
const file = join(folder, hash(email).slice(0, 16) + '.txt')
const token = randomBytes(32).toString('base64url')
// Only the digest is sent to the DB. Encode the address as data, never as SQL syntax.
const sql = "select boopcha_private.issue_pin_link(convert_from(decode('" +
  Buffer.from(email).toString('hex') + "','hex'),'UTF8'),'" + hash(token) + "','" + operation + "') as expires"
const queryFile = join(folder, hash(token) + '.sql')
writeFileSync(queryFile, sql, { mode: 0o600 })
let raw
try {
  raw = execFileSync(process.execPath, [process.env.npm_execpath, 'exec', '--yes', '--package=supabase@3.8.0',
  '--', 'supabase', 'db', 'query', '--remote=' + project, '--yes', '--file', queryFile], { encoding: 'utf8', windowsHide: true })
} finally {
  rmSync(queryFile, { force: true })
}
const { rows } = JSON.parse(raw)
if (operation === 'cancel') {
  rmSync(file, { force: true })
  console.log('Cancelled pending link for', email)
} else {
  if (!rows?.[0]?.expires) throw Error('Could not confirm link creation.')
  writeFileSync(file, 'https://boopcha.vercel.app/login?mode=setup#' + token, { mode: 0o600 })
  console.log('Private link for', email, 'expires', rows[0].expires, '\nSaved to', file)
}
