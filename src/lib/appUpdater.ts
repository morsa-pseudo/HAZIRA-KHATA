import { isTrustedGithubHttpsUrl } from './urlSafety';

export const UPDATE_REPO_STORAGE_KEY = 'hazira_khata_update_repo_v1';

export interface GithubReleaseInfo {
  tagName: string;
  name: string;
  htmlUrl: string;
  publishedAt: string;
  body: string;
  apkUrl: string | null;
  apkName: string | null;
  apkSizeBytes: number | null;
}

interface GithubAssetResponse {
  name?: string;
  browser_download_url?: string;
  size?: number;
}

interface GithubReleaseResponse {
  tag_name?: string;
  name?: string;
  html_url?: string;
  published_at?: string;
  body?: string;
  assets?: GithubAssetResponse[];
}

export function loadSavedUpdateRepo(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(UPDATE_REPO_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveUpdateRepo(repo: string): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = repo.trim();
    if (!trimmed) {
      window.localStorage.removeItem(UPDATE_REPO_STORAGE_KEY);
    } else {
      window.localStorage.setItem(UPDATE_REPO_STORAGE_KEY, trimmed);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getBuildEnvVersion(): string {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env;
  return env?.VITE_APP_VERSION?.trim() || '';
}

export function getBuildEnvRepo(): string {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env;
  return env?.VITE_GITHUB_REPO?.trim() || '';
}

/**
 * Normalizes "owner/repo", "github.com/owner/repo", or full GitHub URLs into "owner/repo".
 * Returns null if the input is not a valid GitHub repository identifier.
 */
export function normalizeGithubRepo(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const stripped = trimmed
    .replace(/^https?:\/\/(?:www\.)?github\.com\//i, '')
    .replace(/^github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');

  const parts = stripped.split('/').filter(Boolean);
  if (parts.length < 2) return null;

  const owner = parts[0];
  const repo = parts[1];
  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) {
    return null;
  }

  return `${owner}/${repo}`;
}

function parseVersionSegments(version: string): number[] {
  const cleaned = version.trim().replace(/^v/i, '').split('-')[0].split('+')[0];
  if (!cleaned) return [];
  return cleaned
    .split('.')
    .map((part) => (/^\d+$/.test(part) ? parseInt(part, 10) : NaN))
    .filter((n) => !Number.isNaN(n));
}

/**
 * Compares two version strings numerically (e.g., "v1.0.9" < "v1.0.10").
 * Returns -1 if current < latest, 0 if equal, 1 if current > latest.
 */
export function compareVersions(current: string, latest: string): number {
  const a = parseVersionSegments(current);
  const b = parseVersionSegments(latest);
  if (a.length === 0 && b.length === 0) {
    return current.trim().localeCompare(latest.trim());
  }
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    if (va < vb) return -1;
    if (va > vb) return 1;
  }
  return 0;
}

export function formatApkSize(bytes: number | null): string {
  if (!bytes || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function formatReleaseDate(iso: string): string {
  if (!iso) return '';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export async function fetchLatestGithubRelease(rawRepo: string): Promise<GithubReleaseInfo> {
  const repo = normalizeGithubRepo(rawRepo);
  if (!repo) {
    throw new Error('Enter a valid GitHub repository (for example: username/hazira-khata).');
  }

  let response: Response;
  try {
    response = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: {
        Accept: 'application/vnd.github+json',
      },
      cache: 'no-store',
    });
  } catch {
    throw new Error('Could not reach GitHub. Check your internet connection and try again.');
  }

  if (response.status === 404) {
    throw new Error('No published release was found for this repository yet.');
  }
  if (response.status === 403) {
    throw new Error('GitHub API limit reached. Please wait a minute and try again.');
  }
  if (!response.ok) {
    throw new Error(`Unable to check updates (HTTP ${response.status}).`);
  }

  const data = (await response.json()) as GithubReleaseResponse;
  const tagName = (data.tag_name ?? '').trim();
  if (!tagName) {
    throw new Error('The latest GitHub release is missing a version tag.');
  }

  const assets = Array.isArray(data.assets) ? data.assets : [];
  const apkAsset =
    assets.find(
      (a) =>
        typeof a.name === 'string' &&
        a.name.toLowerCase().endsWith('.apk') &&
        typeof a.browser_download_url === 'string' &&
        isTrustedGithubHttpsUrl(a.browser_download_url)
    ) ?? null;

  return {
    tagName,
    name: (data.name ?? tagName).trim(),
    htmlUrl:
      typeof data.html_url === 'string' && isTrustedGithubHttpsUrl(data.html_url)
        ? data.html_url
        : `https://github.com/${repo}/releases/latest`,
    publishedAt: data.published_at ?? '',
    body: (data.body ?? '').trim(),
    apkUrl: apkAsset?.browser_download_url ?? null,
    apkName: apkAsset?.name ?? null,
    apkSizeBytes: typeof apkAsset?.size === 'number' ? apkAsset.size : null,
  };
}
