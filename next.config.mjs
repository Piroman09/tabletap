/** @type {import('next').NextConfig} */
const remotePatterns = [];

if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
  try {
    const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
    remotePatterns.push({
      protocol: url.protocol.replace(":", ""),
      hostname: url.hostname,
      pathname: "/storage/v1/object/public/**",
    });
  } catch {
    // Invalid env value; image optimization stays disabled until fixed.
  }
}

const nextConfig = {
  images: {
    remotePatterns,
  },
};

export default nextConfig;
