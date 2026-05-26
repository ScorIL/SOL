import {
  BadRequestException,
  Controller,
  Get,
  Inject,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common'
import { JwtAuthGuard } from '../authn/jwt-http.guard'
import { parseLimitOffset } from '../pagination'
import { AdminPolicy } from '../admin/admin-policy.decorator'
import { AdminPolicyGuard } from '../admin/admin-policy.guard'
import { AuditService } from './audit.service'

@Controller('/admin/audit')
@UseGuards(JwtAuthGuard, AdminPolicyGuard)
export class AuditController {
  constructor(@Inject(AuditService) private readonly audit: AuditService) {}

  @Get()
  @AdminPolicy('canAdminReadAudit')
  async listByEntity(
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
    @Query('limit') limitRaw?: string,
    @Query('offset') offsetRaw?: string,
  ) {
    const type = entityType?.trim()
    const id = entityId?.trim()
    if (!type || !id) {
      throw new BadRequestException('entityType and entityId are required')
    }

    const { limit, offset } = parseLimitOffset(limitRaw, offsetRaw)
    const events = await this.audit.listByEntity({
      entityType: type,
      entityId: id,
      limit,
      offset,
    })
    return { events }
  }

  @Get('/by-trace/:traceId')
  @AdminPolicy('canAdminReadAudit')
  async listByTrace(
    @Param('traceId') traceId: string,
    @Query('limit') limitRaw?: string,
    @Query('offset') offsetRaw?: string,
  ) {
    const id = traceId?.trim()
    if (!id) throw new BadRequestException('traceId required')

    const { limit, offset } = parseLimitOffset(limitRaw, offsetRaw)
    const events = await this.audit.listByTraceId({ traceId: id, limit, offset })
    return { events }
  }
}
