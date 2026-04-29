export type SignatureCaller = Readonly<{
  callerId: string
  keyId: string
}>

export type SignatureHeaders = Readonly<{
  callerId: string
  keyId: string
  ts: string
  nonce: string
  bodySha256: string
  sig: string
}>

