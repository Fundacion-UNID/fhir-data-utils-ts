/** Resolves an HTTPS resource namespace for versionless Bundle entry full URLs. */
export function fhirHttpsBaseNamespace(value: string): string | undefined {
  const base = URL.parse(value)
  if (!base || base.protocol !== 'https:' || base.username || base.password || base.search || base.hash ||
      !/^\/(?:[A-Za-z0-9._~-]+\/)*[A-Za-z0-9._~-]*$/u.test(base.pathname) ||
      base.pathname.split('/').includes('_history')) {
    return undefined
  }
  return base.origin + base.pathname.replace(/\/$/u, '')
}
