const ALLOWED_GITHUB_HOSTS = new Set([
  'github.com',
  'api.github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
  'github-releases.githubusercontent.com',
]);

/**
 * Validates an external URL and rejects unsafe schemes (javascript:, data:, file:, etc.).
 * Returns the normalized href string or null when invalid/disallowed.
 */
export function getSafeExternalUrl(raw: string, allowHttp = false): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol === 'https:') return parsed.toString();
    if (allowHttp && protocol === 'http:') return parsed.toString();
    return null;
  } catch {
    return null;
  }
}

/**
 * Validates that a URL is HTTPS and points to a trusted GitHub release/asset host.
 */
export function isTrustedGithubHttpsUrl(raw: string): boolean {
  const safe = getSafeExternalUrl(raw, false);
  if (!safe) return false;
  try {
    const host = new URL(safe).hostname.toLowerCase();
    return ALLOWED_GITHUB_HOSTS.has(host);
  } catch {
    return false;
  }
}
