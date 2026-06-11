/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // Workspace packages ship TypeScript source; let Next compile them.
  transpilePackages: ["@board/domain", "@board/board-store", "@board/protocol"],
  // Linting runs once at the repo root (pnpm lint) and in CI, not per-build.
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
