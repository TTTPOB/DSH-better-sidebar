/** Run from the matching DSH source checkout with its tsx/esm hook after building the plugin. */
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { request } from 'node:http'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { WebSocket } from 'ws'
import * as Sidebar from '../lib/index.js'

const source = path => import(pathToFileURL(resolve(path)).href)
const { Context } = await source('vendor/cordis/src/index.ts')
const { default: WebServer } = await source('packages/host/webserver/src/index.ts')
const Connection = await source('packages/client/connection/src/index.ts')
const require = createRequire(resolve('packages/client/connection/package.json'))
const { generateKeyPair, exportJWK, SignJWT } = require('jose')
const issuer = 'https://sidebar-test.cloudflareaccess.com'
const audience = 'sidebar-test'
const host = 'sidebar.example'
const pair = await generateKeyPair('RS256')
const jwk = await exportJWK(pair.publicKey)
const original = globalThis.fetch
globalThis.fetch = async url => {
  assert.equal(String(url), issuer + '/cdn-cgi/access/certs')
  return Response.json({ keys: [{ ...jwk, kid: 'fixture', alg: 'RS256' }] })
}
const ctx = new Context()
try {
  await ctx.plugin(WebServer, { host: '127.0.0.1', port: 0 })
  await ctx.plugin(Connection, { trustedHosts: [host], cloudflareAccess: { issuer, audience } })
  ctx.provide('sessions', { get: () => undefined })
  ctx.provide('tools', { register: () => () => {} })
  await ctx.plugin(Sidebar)
  const origin = ctx.webServer.getOrigin()
  const get = async (path, headers) => {
    const req = request(origin + path, { headers })
    req.end()
    const [response] = await once(req, 'response')
    response.resume()
    await once(response, 'end')
    return response.statusCode
  }
  const expires = Math.floor(Date.now() / 1000) + 4
  const token = await new SignJWT({}).setProtectedHeader({ alg: 'RS256', kid: 'fixture' })
    .setIssuer(issuer).setAudience(audience).setExpirationTime(expires).sign(pair.privateKey)
  const headers = { host, 'cf-access-jwt-assertion': token }
  assert.equal(await get('/sidebar/bundle/editor.js', { host }), 401)
  assert.equal(await get('/sidebar/bundle/editor.js', { ...headers, origin: 'https://other.example' }), 403)
  assert.equal(await get('/sidebar/bundle/editor.js', headers), 200)
  assert.equal(await get('/sidebar/api/session.cwd', headers), 405)
  const url = origin.replace('http:', 'ws:') + '/sidebar/ws/sidechat'
  const rejected = new WebSocket(url, { headers: { host } })
  const [, response] = await once(rejected, 'unexpected-response')
  assert.equal(response.statusCode, 401)
  response.resume()
  const socket = new WebSocket(url, { headers })
  await once(socket, 'open')
  await once(socket, 'close', { signal: AbortSignal.timeout(10_000) })
  assert.ok(Date.now() >= expires * 1000)
  assert.equal(await get('/sidebar/bundle/editor.js', headers), 401)
  console.log('Access: protected HTTP, origin checks, WebSocket admission and expiry passed')
} finally {
  await ctx.fiber.dispose()
  globalThis.fetch = original
}
