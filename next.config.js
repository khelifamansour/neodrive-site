
/** @type {import('next').NextConfig} */

// Zones privées (même liste que robots.txt) : en-tête X-Robots-Tag noindex, même si un lien externe y mène.
const PRIVATE_PREFIXES = require("./lib/seo-private.json");
const PRIVATE_SOURCE = `/:path((?:${PRIVATE_PREFIXES.filter(p => p !== "/api/").map(p => p.slice(1).replace(/[-/]/g, m => "\\" + m)).join("|")}).*)`;

const nextConfig = {
  async headers() {
    return [{ source: PRIVATE_SOURCE, headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
  async rewrites() {
    // Envois en arrière-plan (Background Fetch) de la bibliothèque vidéo : même domaine → pas de requête CORS préalable.
    return [{ source: "/studio-upload/:path*", destination: "https://tzlsdjzcxdjaatcpwqwn.storage.supabase.co/storage/v1/object/upload/sign/:path*" }];
  },
  async redirects() {
    return [
      // Doublon de /fiat-topolino-ou-neodrive : on concentre le référencement sur la page comparatif.
      { source: "/blog/neodrive-ou-fiat-topolino", destination: "/fiat-topolino-ou-neodrive", permanent: true },
    ];
  },

  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: {
    "/api/**": ["./node_modules/pdfkit/js/data/**"],
    "/api/tiktok/publish-reel": ["./node_modules/@ffmpeg-installer/linux-x64/ffmpeg"],
    "/api/studio/video": ["./node_modules/@ffmpeg-installer/linux-x64/ffmpeg", "./lib/studio-fonts/**", "./public/neodrive-background.mp3"],
    "/api/studio/library": ["./node_modules/@ffmpeg-installer/linux-x64/ffmpeg"],
    "/api/studio/fabrique": ["./node_modules/@ffmpeg-installer/linux-x64/ffmpeg", "./lib/studio-fonts/**", "./public/neodrive-background.mp3"],
  },

  eslint: {
    ignoreDuringBuilds: true,
  },

  typescript: {
    ignoreBuildErrors: true,
  },

};

module.exports = nextConfig;
