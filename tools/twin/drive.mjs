// Local simulation for invented bytes only. No Google SDK or network transport.
const origin = 'https://drive.invalid'
const key = 'send.simulation.drive.v1'
const unit = 256 * 1024
const scope = 'https://www.googleapis.com/auth/drive.file'
const problem = (code, reason) => Response.json(
  { error: { code, errors: [{ reason }] } }, { status: code })
const bad = () => problem(400, 'invalid')
const missing = () => problem(404, 'notFound')
const full = () => problem(403, 'storageQuotaExceeded')
const empty = () => new Response(null, { status: 204 })
const decode = text => Uint8Array.from(atob(text), c => c.charCodeAt(0))

function encode(bytes) {
  let text = ''
  for (let i = 0; i < bytes.length; i += 8192)
    text += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(text)
}

export function memory() {
  const data = new Map()
  return { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v),
    removeItem: k => data.delete(k) }
}

// One simulated sender per instance. Only completed files are shared across tabs.
export function drive({ storage = globalThis.localStorage, limit = 3 * 1024 * 1024,
  signIn = 'accepted', driveFull = false, dropOnce = false, removed = false,
  blockSharing = false } = {}) {
  if (!storage || !['accepted', 'refused', 'closed', 'wider'].includes(signIn)
      || !Number.isSafeInteger(limit) || limit < 1) throw new TypeError('Invalid simulation settings')
  const uploads = new Map()
  let signedIn = false
  // A dedicated Map keeps large Node fixtures as bytes. Browser storage stays text.
  const binary = storage instanceof Map
  const read = () => binary ? Object.fromEntries(storage) : JSON.parse(storage.getItem(key) ?? '{}')
  function save(files, reply) {
    if (binary) {
      storage.clear()
      for (const [id, file] of Object.entries(files)) storage.set(id, file)
      return reply
    }
    try { storage.setItem(key, JSON.stringify(files)) }
    catch (error) {
      if (error.name === 'QuotaExceededError') return full()
      throw error
    }
    return reply
  }
  function signOut() {
    signedIn = false
    uploads.clear()
  }

  async function chunk(id, request) {
    const session = uploads.get(id)
    if (!session) return missing()
    if (request.method === 'DELETE') {
      uploads.delete(id)
      return empty()
    }
    if (request.method !== 'PUT') return bad()
    const range = /^bytes (?:(\d+)-(\d+)|\*)\/(\d+)$/.exec(request.headers.get('Content-Range'))
    if (!range) return bad()
    const total = Number(range[3])
    if (!total || (session.total && session.total !== total)) return bad()
    if (total > limit || driveFull) return full()
    if (session.done) return Response.json(session.done)
    const from = Number(range[1]), end = Number(range[2]) + 1
    if (range[1] !== undefined) {
      if (from > session.kept || end > total || end <= from ||
          (end !== total && (end - from) % unit)) return bad()
      const bytes = new Uint8Array(await request.arrayBuffer())
      if (bytes.length !== end - from) return bad()
      request.signal.throwIfAborted()
      session.total = total
      session.bytes ??= new Uint8Array(total)
      session.bytes.set(bytes, from)
      session.kept = Math.max(session.kept, end)
      if (dropOnce && session.kept < total) {
        dropOnce = false
        throw new TypeError('Simulated connection loss')
      }
    }
    if (session.kept !== total) return new Response(null, { status: 308,
      headers: session.kept ? { Range: 'bytes=0-' + (session.kept - 1) } : {} })
    const hash = await crypto.subtle.digest('SHA-256', session.bytes)
    request.signal.throwIfAborted()
    if (!uploads.has(id)) return missing()
    const files = read()
    if (Object.values(files).reduce((n, f) => n + f.size, total) > limit) return full()
    files[id] = { size: total, bytes: binary ? session.bytes : encode(session.bytes), shared: false, trashed: false }
    const done = { id, sha256Checksum: Array.from(new Uint8Array(hash),
      byte => byte.toString(16).padStart(2, '0')).join('') }
    const response = save(files, Response.json(done))
    if (response.ok) uploads.set(id, { total, done })
    return response
  }

  async function request(path, init = {}) {
    // Only normalised simulation routes and the two required headers.
    if (typeof path !== 'string' || !/^\/(?!\/)/.test(path)) return bad()
    const url = new URL(path, origin)
    if (url.origin !== origin || url.hash || [...url.searchParams.keys()].some(
      k => !['fields', 'alt', 'uploadType', 'upload_id'].includes(k))) return bad()
    const req = new Request(url, init)
    req.signal.throwIfAborted()
    if ([...req.headers.keys()].some(h => !['content-range', 'content-type'].includes(h))) return bad()
    const { method } = req
    const { pathname, searchParams } = url
    if (pathname === '/sign-in' && method === 'POST' && !req.body) {
      signOut()
      signedIn = signIn === 'accepted'
      const granted = signedIn ? scope : signIn === 'wider' ? scope + ' https://www.googleapis.com/auth/drive' : ''
      return Response.json({ outcome: signIn, scope: granted })
    }
    if (pathname === '/revoke' && method === 'POST' && !req.body) {
      signOut()
      return Response.json({})
    }
    const match = /^\/drive\/files\/([\w-]{20,80})(\/permissions(?:\/anyoneWithLink)?)?$/.exec(pathname)
    const media = method === 'GET' && match && !match[2] && searchParams.get('alt') === 'media'
    const size = method === 'GET' && match && !match[2] && searchParams.get('fields') === 'size,properties'
    if (!media && !size && !signedIn) return problem(401, 'authError')
    if (pathname === '/upload/files' && searchParams.get('uploadType') === 'resumable') {
      if (searchParams.has('upload_id')) return chunk(searchParams.get('upload_id'), req)
      if (method !== 'POST') return bad()
      const meta = await req.json().catch(() => null)
      if (typeof meta?.name !== 'string' || meta.mimeType !== 'application/octet-stream') return bad()
      if (driveFull) return full()
      const id = 'sim_' + crypto.randomUUID()
      uploads.set(id, { kept: 0 })
      return Response.json({}, { headers: {
        Location: '/upload/files?uploadType=resumable&upload_id=' + id } })
    }
    if (!match || removed) return missing()
    const [, id, sub] = match
    const body = req.body ? await req.json().catch(() => null) : null
    const files = read(), file = files[id]
    if (!file) return missing()
    if (size) return file.shared ? Response.json({ size: String(file.size), ...file.properties && { properties: file.properties } }) : missing()
    if (!sub && method === 'DELETE') {
      delete files[id]
      return save(files, empty())
    }
    if (media) return file.shared ? new Response(binary ? file.bytes : decode(file.bytes), {
      headers: { 'Content-Type': 'application/octet-stream' } }) : missing()
    if (sub === '/permissions') {
      if (method === 'GET') {
        const permissions = [{ id: 'owner1', type: 'user' }]
        if (file.shared) permissions.push({ id: 'anyoneWithLink', type: 'anyone' })
        return Response.json({ permissions })
      }
      if (method === 'POST') {
        if (blockSharing) return problem(403, 'publishOutNotPermitted')
        if (body?.type !== 'anyone' || body.role !== 'reader' || body.allowFileDiscovery !== false) return bad()
        file.shared = true
        return save(files, Response.json({ id: 'anyoneWithLink' }))
      }
    }
    if (sub === '/permissions/anyoneWithLink' && method === 'DELETE' && file.shared) {
      file.shared = false
      return save(files, empty())
    }
    // Where the preview of a large file is (Issues__Send #840).
    const preview = body?.properties?.preview
    if (!sub && method === 'PATCH' && typeof preview === 'string' && /^[\w-]{20,80}$/.test(preview)) {
      file.properties = { preview }
      return save(files, Response.json({ id }))
    }
    if (!sub && method === 'PATCH' && body?.trashed === true) {
      file.trashed = true
      return save(files, Response.json({ id }))
    }
    return bad()
  }
  return { request, reset() { signOut(); binary ? storage.clear() : storage.removeItem(key) } }
}
