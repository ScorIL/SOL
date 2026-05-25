import { AsyncLocalStorage } from 'node:async_hooks'
import type { RequestContext } from './request-context'

const storage = new AsyncLocalStorage<RequestContext>()

export function getRequestContext(): RequestContext | undefined {
  return storage.getStore()
}

export function runWithRequestContext<T>(ctx: RequestContext, fn: () => T): T {
  return storage.run(ctx, fn)
}

export { storage as requestContextStorage }
