const API = (process.env.API_INTERNAL_URL || 'http://localhost:4000').replace(/\/$/, '');

/** @type {import('next').NextConfig} */
const nextConfig = {
  // No generated instruction files in the repository.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Title and description always go in the page's head, for every search engine and link preview.
  htmlLimitedBots: /.*/,
  // The browser calls /api and /uploads on this same site; Next.js passes them to the backend.
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${API}/api/:path*` },
      { source: '/uploads/:path*', destination: `${API}/uploads/:path*` },
    ];
  },
};

export default nextConfig;
