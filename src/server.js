const express = require("express");
const path = require("path");
const { spawnSync } = require("child_process");

const app = express();
const PORT = process.env.PORT || 3000;
const publicDir = path.join(__dirname, "..", "public");

app.use(express.json());
app.use(express.static(publicDir));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "outfit-colour-studio" });
});

app.post("/api/palette", (req, res) => {
  const base = String(req.body?.base || "#2563eb");
  const valid = /^#?[0-9a-fA-F]{6}$/.test(base);
  if (!valid) {
    return res.status(400).json({ error: "Invalid hex color" });
  }
  const normalized = base.startsWith("#") ? base : `#${base}`;

  // Optional Java utility integration: derive a simple complementary palette.
  const java = spawnSync("java", ["-cp", path.join(__dirname, "..", "tools", "java"), "ColorUtil", normalized], {
    encoding: "utf8",
    timeout: 3000
  });

  if (java.status === 0 && java.stdout.trim()) {
    try {
      const parsed = JSON.parse(java.stdout.trim());
      return res.json({ source: "java", base: normalized, ...parsed });
    } catch {
      // fall through to JS palette
    }
  }

  const palette = buildPalette(normalized);
  return res.json({ source: "js", base: normalized, palette });
});

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16)
  };
}

function rgbToHex({ r, g, b }) {
  const toHex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function mix(a, b, t) {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t
  };
}

function buildPalette(hex) {
  const base = hexToRgb(hex);
  const white = { r: 255, g: 255, b: 255 };
  const black = { r: 17, g: 24, b: 39 };
  return [
    rgbToHex(mix(base, white, 0.35)),
    hex,
    rgbToHex(mix(base, black, 0.2)),
    rgbToHex(mix(base, black, 0.4))
  ];
}

app.get("*", (_req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

app.listen(PORT, () => {
  console.log(`Outfit Colour Studio running at http://localhost:${PORT}`);
});
