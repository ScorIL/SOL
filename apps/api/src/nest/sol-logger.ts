import { getRequestContext } from './request-context.store'

type LogLevel = 'debug' | 'info' | 'warn' | 'error'

function emit(level: LogLevel, msg: string, fields?: Record<string, unknown>) {
  const traceId = (fields?.traceId as string | undefined) ?? getRequestContext()?.traceId ?? null
  const { traceId: _drop, ...rest } = fields ?? {}
  const line = JSON.stringify({
    level,
    traceId,
    msg,
    ...rest,
  })
  if (level === 'error') {
    console.error(line)
  } else if (level === 'warn') {
    console.warn(line)
  } else {
    console.log(line)
  }
}

export const solLog = {
  debug(msg: string, fields?: Record<string, unknown>) {
    emit('debug', msg, fields)
  },
  info(msg: string, fields?: Record<string, unknown>) {
    emit('info', msg, fields)
  },
  warn(msg: string, fields?: Record<string, unknown>) {
    emit('warn', msg, fields)
  },
  error(msg: string, fields?: Record<string, unknown>) {
    emit('error', msg, fields)
  },
}
