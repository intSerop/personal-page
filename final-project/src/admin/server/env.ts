// Settings for the admin panel, read at request time from the server's environment (Vercel: Settings → Environment Variables).
//   ADMIN_PASSWORD        the password staff type to sign in (required online)
//   GITHUB_TOKEN          a fine-grained GitHub token with Contents: read and write on this repository (required online)
//   GITHUB_REPO           owner/name of the repository (optional: Vercel provides it)
//   GITHUB_BRANCH         the branch the live site is built from (optional, default main)
//   ADMIN_SESSION_SECRET  signs the sign-in cookie (optional: derived from the two above)
//   ADMIN_STORE=github    makes the dev server edit the repository instead of the local files (rarely needed)
//   GITHUB_API_URL        GitHub API address (optional: for GitHub Enterprise or tests)
export const env = (key: string) => (typeof process !== 'undefined' && process.env ? process.env[key] ?? '' : '').trim();

export function repoConfig() {
  const fromVercel = env('VERCEL_GIT_REPO_OWNER') && env('VERCEL_GIT_REPO_SLUG') ? `${env('VERCEL_GIT_REPO_OWNER')}/${env('VERCEL_GIT_REPO_SLUG')}` : '';
  const repo = env('GITHUB_REPO') || fromVercel || 'Almaz192/mercymed-website';
  const [owner, name] = repo.split('/');
  return { owner, name, repo, branch: env('GITHUB_BRANCH') || 'main' };
}
