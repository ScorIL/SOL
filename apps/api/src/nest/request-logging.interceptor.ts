import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common'
import { Injectable } from '@nestjs/common'
import type { Request, Response } from 'express'
import type { Observable } from 'rxjs'
import { tap } from 'rxjs/operators'
import { solLog } from './sol-logger'

@Injectable()
export class RequestLoggingInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const http = context.switchToHttp()
    const req = http.getRequest<Request>()
    const res = http.getResponse<Response>()
    const ctx = req.ctx
    const traceId = ctx?.traceId
    const start = Date.now()

    if (traceId) {
      res.setHeader('x-trace-id', traceId)
    }

    solLog.info('http.request.start', {
      traceId,
      method: req.method,
      path: req.url,
      origin: ctx?.origin ?? null,
      actorUserId: ctx?.auth?.userId ?? null,
    })

    return next.handle().pipe(
      tap({
        next: () => {
          solLog.info('http.request.finish', {
            traceId,
            method: req.method,
            path: req.url,
            status: res.statusCode,
            durationMs: Date.now() - start,
          })
        },
        error: () => {
          solLog.info('http.request.finish', {
            traceId,
            method: req.method,
            path: req.url,
            status: res.statusCode || 500,
            durationMs: Date.now() - start,
          })
        },
      }),
    )
  }
}
