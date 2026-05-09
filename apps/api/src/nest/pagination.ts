import { BadRequestException } from '@nestjs/common'

export type PageQuery = Readonly<{
  limit: number
  offset: number
}>

/** Cursor-free pagination for MVP listing endpoints (cap 100). */
export function parseLimitOffset(limitRaw?: string, offsetRaw?: string): PageQuery {
  const limit = limitRaw === undefined || limitRaw === '' ? 50 : Number(limitRaw)
  const offset = offsetRaw === undefined || offsetRaw === '' ? 0 : Number(offsetRaw)

  if (!Number.isFinite(limit) || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new BadRequestException('limit must be an integer from 1 to 100')
  }
  if (!Number.isFinite(offset) || !Number.isInteger(offset) || offset < 0) {
    throw new BadRequestException('offset must be a non-negative integer')
  }

  return { limit, offset }
}
