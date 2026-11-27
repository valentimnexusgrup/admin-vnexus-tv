import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Não registrar argumentos das Server Actions no terminal (senhas de contas e listas).
  logging: { serverFunctions: false },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
