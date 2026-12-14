/** @type {import('next').NextConfig} */
// Canonical production domain; keep in sync with src/lib/site.ts.
const siteUrl = new URL("https://kokenstick.com");
const canonicalHost = siteUrl.host;
const alternateHost = canonicalHost.startsWith("www.") ? canonicalHost.slice(4) : `www.${canonicalHost}`;

const nextConfig = {
  poweredByHeader: false,
  compress: true,
  async redirects() {
    return [
      // Serve one hostname only: send www/non-www variant to the canonical host with a 301 (SEO checklist #15, #16).
      {
        source: "/:path*",
        has: [{ type: "host", value: alternateHost }],
        destination: `${siteUrl.origin}/:path*`,
        permanent: true,
      },
      // The guides section was renamed from Blog to Insights.
      { source: "/blog", destination: "/insights", permanent: true },
      { source: "/blog/:path*", destination: "/insights/:path*", permanent: true },
      // Peppermint herbal sticks are hidden for now; temporary redirect so old links still land on the range.
      // Remove this when the product is uncommented in src/data/products.ts.
      { source: "/products/peppermint-herbal-sticks", destination: "/herbal-sticks", permanent: false },
      // Lemon herbal sticks were discontinued (replaced by Lime); keep old links landing on the range.
      { source: "/products/lemon-herbal-sticks", destination: "/herbal-sticks", permanent: true },
      // Old WordPress URLs that Google still crawls and reports as 404s (Search Console
      // page indexing report, 14 Dec 2026). Each one points to the closest live page.
      { source: "/contact-us", destination: "/contact", permanent: true },
      { source: "/product-category", destination: "/tobacco-sticks", permanent: true },
      { source: "/product-category/:path*", destination: "/tobacco-sticks", permanent: true },
      { source: "/heating-technology", destination: "/insights/what-is-heat-not-burn-hnb", permanent: true },
      { source: "/bestheated", destination: "/insights/heated-tobacco-vs-cigarettes-vs-e-cigarettes", permanent: true },
      { source: "/fiv5-senses", destination: "/tobacco-sticks", permanent: true },
      // Cloudflare email-obfuscation links left behind by the old site.
      { source: "/cdn-cgi/:path*", destination: "/contact", permanent: true },
      // Old WordPress theme and plugin files (JS/CSS) that Google lists as 403.
      { source: "/wp-content/:path*", destination: "/", permanent: true },
      { source: "/wp-includes/:path*", destination: "/", permanent: true },
      { source: "/wp-json/:path*", destination: "/", permanent: true },
      // Retired product pages that Google still lists as 404s.
      { source: "/products/yellow-tobacco-sticks", destination: "/tobacco-sticks", permanent: true },
      { source: "/products/bronzy-tobacco-sticks", destination: "/tobacco-sticks", permanent: true },
      { source: "/products/green-tobacco-sticks", destination: "/tobacco-sticks", permanent: true },
      { source: "/products/tomentose-pummelo-peel-herbal-sticks", destination: "/herbal-sticks", permanent: true },
    ];
  },
  async headers() {
    // Machine-readable files (catalogue JSON, agent docs, generated images). Google
    // crawls them and reports "Crawled - currently not indexed" because they are not
    // pages. noindex keeps them readable by AI agents but out of the page index.
    const machineFiles = [
      "/sitemap.xml",
      "/llms.txt",
      "/llms-full.txt",
      "/catalog.json",
      "/openapi.json",
      "/manifest.webmanifest",
      "/insights/rss.xml",
      "/.well-known/api-catalog",
      "/opengraph-image",
      "/twitter-image",
    ];
    return [
      ...machineFiles.map((source) => ({
        source,
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      })),
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
      {
        source: "/images/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" }],
      },
    ];
  },
};

export default nextConfig;
