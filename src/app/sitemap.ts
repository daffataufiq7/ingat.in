import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const now = new Date();

  const publicRoutes = [
    { path: "", priority: 1.0 },
    { path: "/features", priority: 0.9 },
    { path: "/how-it-works", priority: 0.9 },
    { path: "/faq", priority: 0.8 },
    { path: "/login", priority: 0.7 },
    { path: "/register", priority: 0.8 },
    { path: "/privacy", priority: 0.5 },
    { path: "/terms", priority: 0.5 },
  ];

  return publicRoutes.map((item) => ({
    url: `${baseUrl}${item.path}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: item.priority,
  }));
}
