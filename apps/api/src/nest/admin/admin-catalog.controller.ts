import { BadRequestException, Body, Controller, Get, Inject, Param, Patch, Post, UseGuards } from '@nestjs/common'
import { AdminDataService } from './admin-data.service'
import { AdminPolicy } from './admin-policy.decorator'
import { AdminPolicyGuard } from './admin-policy.guard'
import { JwtAuthGuard } from '../authn/jwt-http.guard'

@Controller('/admin')
@UseGuards(JwtAuthGuard, AdminPolicyGuard)
export class AdminCatalogController {
  constructor(@Inject(AdminDataService) private readonly data: AdminDataService) {}

  @Get('/locales')
  @AdminPolicy('canAdminListCatalogs')
  listLocales() {
    return this.data.listLocales()
  }

  @Post('/locales')
  @AdminPolicy('canAdminWriteCatalogs')
  createLocale(@Body() body: { code?: string; name?: string; enabled?: boolean }) {
    const code = body.code?.trim()
    const name = body.name?.trim()
    if (!code || !name) throw new BadRequestException('code and name required')
    return this.data.createLocale({ code, name, enabled: body.enabled ?? true })
  }

  @Patch('/locales/:code')
  @AdminPolicy('canAdminWriteCatalogs')
  patchLocale(@Param('code') code: string, @Body() body: { name?: string; enabled?: boolean }) {
    return this.data.patchLocale(code, body)
  }

  @Get('/currencies')
  @AdminPolicy('canAdminListCatalogs')
  listCurrencies() {
    return this.data.listCurrencies()
  }

  @Post('/currencies')
  @AdminPolicy('canAdminWriteCatalogs')
  createCurrency(
    @Body() body: { code?: string; name?: string; minorUnits?: number; enabled?: boolean },
  ) {
    const code = body.code?.trim()?.toUpperCase()
    const name = body.name?.trim()
    if (!code || code.length !== 3) throw new BadRequestException('code must be 3 letters')
    if (!name) throw new BadRequestException('name required')
    return this.data.createCurrency({
      code,
      name,
      minorUnits: body.minorUnits ?? 2,
      enabled: body.enabled ?? true,
    })
  }

  @Patch('/currencies/:code')
  @AdminPolicy('canAdminWriteCatalogs')
  patchCurrency(
    @Param('code') code: string,
    @Body() body: { name?: string; minorUnits?: number; enabled?: boolean },
  ) {
    return this.data.patchCurrency(code, body)
  }
}
