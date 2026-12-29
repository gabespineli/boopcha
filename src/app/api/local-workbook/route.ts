import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

export async function GET(request: Request) {
  const root = process.env.LOCALAPPDATA
  if (process.env.NODE_ENV !== 'development' || process.env.BOOPCHA_LOCAL_WORKBOOK !== '1' ||
    !root || request.headers.get('host') !== '127.0.0.1:3000' ||
    request.headers.get('sec-fetch-site') !== 'same-origin' ||
    request.headers.get('x-boopcha-preview') !== 'workbook') {
    return new Response(null, { status: 404 })
  }
  try {
    const seed = await readFile(join(root, 'Boopcha', 'tracker-v1.json'), 'utf8')
    return Response.json(JSON.parse(seed), { headers: { 'Cache-Control': 'private, no-store' } })
  } catch {
    return new Response(null, { status: 503 })
  }
}
