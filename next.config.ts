import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // ffprobe-static resuelve su binario vía path.join(__dirname, ...); si Turbopack lo
  // empaqueta, esa ruta se corrompe (queda como /ROOT/...). Se deja fuera del bundle.
  serverExternalPackages: ["ffprobe-static"],
};

export default nextConfig;
