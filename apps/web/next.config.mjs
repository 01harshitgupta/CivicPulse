/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@civicpulse/shared'],
  images: { unoptimized: true },
};

export default nextConfig;
