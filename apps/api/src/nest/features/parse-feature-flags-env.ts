export function parseFeatureFlagsEnv(raw: string | undefined | null): Record<string, boolean> {
  if (!raw) return {}

  const s = raw.trim()
  if (!s) return {}

  if (s.startsWith('{')) {
    let obj: unknown
    try {
      obj = JSON.parse(s) as unknown
    } catch {
      throw new Error('FEATURE_FLAGS is not valid JSON')
    }
    if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) {
      throw new Error('FEATURE_FLAGS JSON must be an object')
    }
    const out: Record<string, boolean> = {}
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (!k.trim()) continue
      if (typeof v === 'boolean') out[k.trim()] = v
      else if (typeof v === 'string') out[k.trim()] = parseBoolLike(v)
      else if (typeof v === 'number') out[k.trim()] = v !== 0
      else continue
    }
    return out
  }

  const out: Record<string, boolean> = {}
  for (const part of s.split(',')) {
    const p = part.trim()
    if (!p) continue
    const eq = p.indexOf('=')
    if (eq === -1) out[p] = true
    else {
      const k = p.slice(0, eq).trim()
      const v = p.slice(eq + 1).trim()
      if (k) out[k] = parseBoolLike(v)
    }
  }
  return out
}

function parseBoolLike(v: string): boolean {
  const x = v.toLowerCase().trim()
  if (['0', 'false', 'no', 'off', 'disabled', ''].includes(x)) return false
  if (['1', 'true', 'yes', 'on', 'enabled'].includes(x)) return true
  // Fail closed: unrecognized values must not accidentally enable a flag.
  return false
}
