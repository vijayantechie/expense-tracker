import type { MetadataRoute } from "next";

// Makes the site installable ("Add to Home Screen" / "Install app").
// Served by Next.js at /manifest.webmanifest.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Expense Tracker",
    short_name: "Expenses",
    description: "Track spending, set budgets and see how much you save.",
    id: "/",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone", // opens full screen, without the browser address bar
    orientation: "portrait",
    background_color: "#f6f5fa",
    theme_color: "#650086",
    categories: ["finance", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Long-press the app icon on Android to jump straight to these
    shortcuts: [
      {
        name: "Add transaction",
        short_name: "Add",
        url: "/transactions?new=1",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Budgets",
        url: "/budgets",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}
