import express from "express";
import { createServer as createViteServer } from "vite";
import fetch from "node-fetch";

import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json());

  // Proxy to Google Apps Script to avoid CORS and SSL issues in browser
  app.post("/api/gas-proxy", async (req, res) => {
    const gasUrl = req.body.url;
    const payload = req.body.payload;

    console.log(`[GAS Proxy] Action: ${payload?.action}, URL: ${gasUrl}`);

    if (!gasUrl) {
      return res.status(400).json({ error: "Missing GAS URL" });
    }

    try {
      const response = await fetch(gasUrl, {
        method: "POST",
        body: JSON.stringify(payload),
        headers: { "Content-Type": "application/json" },
      });
      const data = await response.json();
      console.log(`[GAS Proxy] Success:`, data);
      res.json(data);
    } catch (error: any) {
      console.error("[GAS Proxy] Error:", error);
      res.status(500).json({ error: "Failed to connect to GAS via proxy: " + error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        hmr: false,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  if (process.env.NODE_ENV !== "production") {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  }

  return app;
}

export const app = startServer();
