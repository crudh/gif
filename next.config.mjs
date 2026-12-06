/** @type {import('next').NextConfig} */
const nextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  typedRoutes: true,
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  experimental: {
    useTypeScriptCli: false,
    // Playwright loads the server in-process and cannot handle Next's sectioned server source maps
    serverSourceMaps: process.env.BROWSER_TEST !== "true",
  },
};

export default nextConfig;
