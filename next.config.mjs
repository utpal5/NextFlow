/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // image data URLs and graphs can be large in run requests
    serverActions: { bodySizeLimit: "10mb" },
  },
};
export default nextConfig;
