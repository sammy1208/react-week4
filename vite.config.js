import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { libraryIndex } from "./scripts/library-index.js";

const fileName = "data/library-index.json";

export default defineConfig({
  base: "/react-week4/",
  server: { watch: { ignored: ["**/.cache/**"] } },
  plugins: [
    react(),
    {
      name: "nyarchive-library-index",
      configureServer(server) {
        server.middlewares.use(server.config.base + fileName, (_req, res) => {
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(JSON.stringify(libraryIndex(server.config.publicDir)));
        });
      },
      generateBundle() {
        this.emitFile({ type: "asset", fileName, source: JSON.stringify(libraryIndex("public")) });
      },
    },
  ],
});
