/** In-memory Session fixtures using the public RC1 log validator and Store. */
import { Context } from '@deepseek-ai/cordis'
import { checkSessionLog, type SessionEvent, type SessionHeader, type SessionId, type SessionLogOffset, type SessionSeedMode } from '@deepseek-ai/dsh-session'
import { ArraySessionData, SessionDataService } from '@deepseek-ai/dsh-session-data'
import { Session } from '@deepseek-ai/dsh-session-store'

export class DetachedData extends SessionDataService {
  protected override createData(): Promise<never> { return Promise.reject(new Error('fixture has no storage')) }
  open(): Promise<never> { return Promise.reject(new Error('fixture has no storage')) }
}

export function sessionData(id: SessionId, events?: readonly SessionEvent[], header?: SessionHeader,
  cut?: SessionLogOffset, mode: SessionSeedMode = 'snapshot') {
  return new ArraySessionData(checkSessionLog(id, header, events, cut, mode), new DetachedData(new Context()))
}

export function createSession(...args: Parameters<typeof sessionData>): Session {
  return Session.fromData(sessionData(...args), { mode: args[4] === undefined ? 'create' : 'restore' })
}
