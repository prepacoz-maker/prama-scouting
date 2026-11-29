import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "PRAMA Scouting",
    short_name: "PRAMA",
    description: "Archivio scouting riservato PRAMA Talent Management",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#172743",
    theme_color: "#172743",
    lang: "it",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
    shortcuts: [
      { name: "Modalità campo", short_name: "Campo", url: "/campo", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Nuova scheda", short_name: "Scheda", url: "/osservazioni/nuova", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
