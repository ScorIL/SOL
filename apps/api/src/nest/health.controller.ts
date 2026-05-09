import { Controller, Get } from '@nestjs/common'
import { loadEnv } from '../env'

@Controller()
export class HealthController {
  @Get('/health')
  health() {
    const env = loadEnv(process.env)
    return {
      ok: true,
      dataScopeCap: env.DATA_SCOPE_CAP ?? null,
    }
  }
}
