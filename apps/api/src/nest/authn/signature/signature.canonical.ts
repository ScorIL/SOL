type CanonicalInput = Readonly<{
  method: string
  pathWithQuery: string
  callerId: string
  keyId: string
  ts: string
  nonce: string
  bodySha256: string
}>

export function canonicalString(i: CanonicalInput): string {
  // Keep this stable; any changes require versioning.
  return [
    `method:${i.method.toUpperCase()}`,
    `path:${i.pathWithQuery}`,
    `callerId:${i.callerId}`,
    `keyId:${i.keyId}`,
    `ts:${i.ts}`,
    `nonce:${i.nonce}`,
    `bodySha256:${i.bodySha256}`,
  ].join('\n')
}

