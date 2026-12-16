import type { NextConfig } from "next";

/** Política de contenido: solo se carga código propio; conexiones solo a Supabase; nadie puede incrustar la app. */
function contentSecurityPolicy() {
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;
  const connect = ["'self'", ...(supabase ? [supabase.origin, `${supabase.protocol === "https:" ? "wss" : "ws"}://${supabase.host}`] : [])];
  const dev = process.env.NODE_ENV !== "production";
  // AdSense (opcional, apagado por defecto): sus dominios solo se abren si existe NEXT_PUBLIC_ADSENSE_CLIENT.
  const ads = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim()
    ? { script: " https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com",
        connect: ["https://*.googlesyndication.com", "https://*.doubleclick.net", "https://*.google.com"],
        frame: "frame-src https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com" }
    : null;
  if (ads) connect.push(...ads.connect);
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}${ads?.script ?? ""}`, // Next inserta scripts en línea; sin nonce no se puede quitar
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: https:${supabase ? ` ${supabase.origin}` : ""}`,     // miniaturas de YouTube/TikTok y archivos firmados
    "font-src 'self' data:",
    `connect-src ${connect.join(" ")}`,
    `media-src 'self' blob:${supabase ? ` ${supabase.origin}` : ""}`,   // vídeos propios con URL firmada (Redes, Estudio IA)
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(ads ? [ads.frame] : []),
  ].join("; ");
}

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy() },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // La importación de PROFITY (JSON) envía el archivo a una acción del servidor. Vercel admite como mucho 4,5 MB.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      {
        // El service worker no debe cachearse para que las actualizaciones lleguen.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
