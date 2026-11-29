import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://soju.my.id";

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/customer", "/customer/*", "/status"],
        disallow: [
          "/dashboard",
          "/dashboard/*",
          "/login",
          "/register",
          "/api/*",
          "/admin/*",
        ],
      },
      {
        userAgent: "Googlebot",
        allow: ["/", "/customer", "/customer/*"],
        disallow: ["/dashboard/*", "/api/*"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
