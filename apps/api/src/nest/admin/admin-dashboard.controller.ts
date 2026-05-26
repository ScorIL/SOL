import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common'
import type { Request } from 'express'
import type { AuthContext } from '../authz/authz.types'
import type { DashboardLayout } from '@sol/shared'
import { JwtAuthGuard } from '../authn/jwt-http.guard'
import { AuthorizationService } from '../authz/authorization.service'
import { AdminPolicy } from './admin-policy.decorator'
import { AdminPolicyGuard } from './admin-policy.guard'
import { AdminDataService } from './admin-data.service'
import { AdminDashboardService } from './admin-dashboard.service'

@Controller('/admin/dashboard')
@UseGuards(JwtAuthGuard, AdminPolicyGuard)
export class AdminDashboardController {
  constructor(
    @Inject(AdminDashboardService) private readonly dashboard: AdminDashboardService,
    @Inject(AuthorizationService) private readonly authz: AuthorizationService,
    @Inject(AdminDataService) private readonly data: AdminDataService,
  ) {}

  @Get('/widgets')
  @AdminPolicy('canViewDashboard')
  async widgets(@Req() req: Request) {
    return this.dashboard.listAllowedWidgets(req.auth as AuthContext)
  }

  @Get('/snapshot')
  @AdminPolicy('canViewDashboard')
  async snapshot(@Req() req: Request, @Query('widgets') widgetsRaw?: string) {
    const auth = req.auth as AuthContext
    const widgetIds = widgetsRaw
      ?.split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    return this.dashboard.snapshot(auth, widgetIds?.length ? widgetIds : undefined)
  }

  @Get('/layout')
  @AdminPolicy('canViewDashboard')
  async getLayout(@Req() req: Request) {
    const auth = req.auth as AuthContext
    return { layout: await this.dashboard.getLayout(auth.userId) }
  }

  @Patch('/layout')
  @AdminPolicy('canViewDashboard')
  async patchLayout(@Req() req: Request, @Body() body: { layout?: DashboardLayout }) {
    const auth = req.auth as AuthContext
    const layout = body.layout
    if (!layout || !Array.isArray(layout.widgetIds)) {
      throw new BadRequestException('layout.widgetIds required')
    }

    for (const id of layout.widgetIds) {
      if (!(await this.authz.canViewDashboardWidget(auth, id))) {
        throw new BadRequestException(`widget not allowed: ${id}`)
      }
    }
    if (layout.hidden) {
      for (const id of layout.hidden) {
        if (!(await this.authz.canViewDashboardWidget(auth, id))) {
          throw new BadRequestException(`widget not allowed: ${id}`)
        }
      }
    }

    await this.data.saveDashboardLayout(auth.userId, layout)
    return { layout }
  }
}
