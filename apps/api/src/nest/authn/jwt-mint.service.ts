import { Injectable } from '@nestjs/common'
import { SignJWT } from 'jose'
import { TextEncoder } from 'node:util'
import { loadEnv } from '../../env'
import type { UserRole } from '../authz/authz.types'

export type MintJwtResult = Readonly<{
  token: string
  userId: string
  role: UserRole
  dataScope: 'real' | 'qa' | 'dev'
  expiresIn: string
}>

@Injectable()
export class JwtMintService {
  async mint(params: {
    userId: string
    role: UserRole
    dataScope?: 'real' | 'qa' | 'dev'
  }): Promise<MintJwtResult> {
    const env = loadEnv(process.env)
    if (!env.JWT_SECRET) throw new Error('JWT_SECRET is required to mint tokens')

    const dataScope = params.dataScope ?? 'real'
    const secret = new TextEncoder().encode(env.JWT_SECRET)
    const payload: Record<string, unknown> = { role: params.role, sol_ds: dataScope }

    const token = await new SignJWT(payload)
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(params.userId)
      .setIssuedAt()
      .setExpirationTime('7d')
      .setIssuer(env.JWT_ISSUER ?? 'sol')
      .setAudience(env.JWT_AUDIENCE ?? 'sol')
      .sign(secret)

    return {
      token,
      userId: params.userId,
      role: params.role,
      dataScope,
      expiresIn: '7d',
    }
  }
}
