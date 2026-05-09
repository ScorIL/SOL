import { Injectable } from '@nestjs/common'
import type { DataScope } from '@sol/shared'
import { visibleDataScopesForViewer } from '@sol/shared'
import type { AuthContext } from '../authz/authz.types'
import { loadEnv } from '../../env'

/**
 * Resolves which row `data_scope` values may be read for this request:
 * JWT `sol_ds` (see AuthContext.dataScope) ∩ optional server cap `DATA_SCOPE_CAP`.
 */
@Injectable()
export class DataScopePolicyService {
  private readonly env = loadEnv(process.env)

  visibleRowScopes(auth: AuthContext): DataScope[] {
    const fromViewer = visibleDataScopesForViewer(auth.dataScope)
    const cap = this.env.DATA_SCOPE_CAP
    if (!cap) return fromViewer
    const allowedByServer = visibleDataScopesForViewer(cap)
    return fromViewer.filter((s) => allowedByServer.includes(s))
  }
}
