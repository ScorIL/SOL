import { SetMetadata } from '@nestjs/common'
import type { AdminPolicyName } from '../authz/authorization.service'

export const ADMIN_POLICY_KEY = 'adminPolicy'

export const AdminPolicy = (policy: AdminPolicyName) => SetMetadata(ADMIN_POLICY_KEY, policy)
