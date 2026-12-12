/** The sidebar must use native Connection admission, never a reconstructed trust list. */
import { describe, expect, it, vi } from 'vitest'
import { apply } from '../src/index.ts'
import { WebSocketServer } from 'ws'
import type { SidebarHttpRequest, SidebarWebRoute, SidebarWebUpgradeRoute } from '../src/context-types.ts'

function mount() {
  const routes: SidebarWebRoute[] = []
  const upgrades: SidebarWebUpgradeRoute[] = []
  const effects: Array<() => void> = []
  apply({
    webServer: {
      register: (route: SidebarWebRoute) => { routes.push(route); return () => {} },
      registerUpgrade: (route: SidebarWebUpgradeRoute) => { upgrades.push(route); return () => {} },
    },
    sessions: { get: () => undefined },
    tools: { register: () => () => {} },
    effect: (fn: () => void | (() => void)) => {
      const cleanup = fn()
      if (typeof cleanup === 'function') effects.push(cleanup)
    },
    inject: () => () => {},
    on: () => () => {},
    get: () => undefined,
  } as never)
  return {
    routes,
    upgrades,
    cleanup: () => { for (const cleanup of effects) cleanup() },
  }
}

function request(url: string, headers: SidebarHttpRequest['headers'] = { host: '127.0.0.1:3080' }) {
  let reads = 0
  const req: SidebarHttpRequest = {
    method: 'POST',
    url,
    headers,
    [Symbol.asyncIterator]: async function* () {
      reads += 1
      yield JSON.stringify({ sessionId: 'test-session' })
    },
  }
  return { req, reads: () => reads }
}

function response() {
  const out = { status: 0, body: '' }
  return {
    out,
    res: {
      writeHead: (status: number) => { out.status = status },
      end: (body?: string | Uint8Array) => { out.body += String(body ?? '') },
    } as never,
  }
}

describe('WebServer Peer admission', () => {
  it('refuses missing, revoked and non-owner identities before any HTTP body read or socket upgrade', async () => {
    const mounted = mount()
    const upgrade = vi.spyOn(WebSocketServer.prototype, 'handleUpgrade').mockImplementation(() => {})
    const owner = { principal: { kind: 'owner' }, signal: new AbortController().signal }
    try {
      for (const [peer, status] of [[undefined, 401], [{ ...owner, signal: AbortSignal.abort() }, 401],
        [{ ...owner, principal: { kind: 'guest' } }, 403]] as const) {
        for (const route of mounted.routes) {
          const input = request(route.path)
          const { out, res } = response()
          await route.handler(input.req, res, peer)
          expect(out.status, route.path).toBe(status)
          expect(input.reads()).toBe(0)
        }
        for (const route of mounted.upgrades) {
          const socket = { destroy: vi.fn(), end: vi.fn() }
          await route.handler(request(route.path).req, socket, new Uint8Array(), peer)
          expect(socket.end).toHaveBeenCalledWith(expect.stringContaining('HTTP/1.1 ' + status))
          expect(upgrade).not.toHaveBeenCalled()
        }
      }
      for (const route of mounted.routes) {
        const { req } = request(route.path)
        req.method = 'OPTIONS'
        const { out, res } = response()
        await route.handler(req, res, owner)
        expect(out.status, route.path).toBe(405)
      }
      for (const route of mounted.upgrades) {
        const socket = { destroy: vi.fn(), end: vi.fn() }
        await route.handler(request(route.path).req, socket, new Uint8Array(), owner)
        expect(upgrade).toHaveBeenCalledOnce()
        upgrade.mockClear()
      }
    } finally {
      upgrade.mockRestore()
      mounted.cleanup()
    }
  })
})
