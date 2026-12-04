const PRESETS = {
  shirt: ["#2563EB", "#0EA5E9", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#F8FAFC", "#111827"],
  pant: ["#1F2937", "#374151", "#0F172A", "#1E3A8A", "#78350F", "#525252", "#D6D3D1", "#000000"]
};

const shirtColor = document.getElementById("shirtColor");
const pantColor = document.getElementById("pantColor");
const shirtHex = document.getElementById("shirtHex");
const pantHex = document.getElementById("pantHex");
const shirtBody = document.getElementById("shirtBody");
const pantBody = document.getElementById("pantBody");
const shirtDot = document.getElementById("shirtDot");
const pantDot = document.getElementById("pantDot");
const shirtCode = document.getElementById("shirtCode");
const pantCode = document.getElementById("pantCode");
const statusEl = document.getElementById("status");
const apiStatus = document.getElementById("apiStatus");
const photoUpload = document.getElementById("photoUpload");
const photoCanvas = document.getElementById("photoCanvas");
const removePhotoBtn = document.getElementById("removePhotoBtn");
const fileName = document.getElementById("fileName");
const outfitSvg = document.getElementById("outfitSvg");
const adjustGrid = document.getElementById("adjustGrid");
const overlayControls = {
  shirtTop: document.getElementById("shirtTop"),
  shirtHeight: document.getElementById("shirtHeight"),
  pantTop: document.getElementById("pantTop"),
  pantHeight: document.getElementById("pantHeight"),
  overlayWidth: document.getElementById("overlayWidth"),
  blendStrength: document.getElementById("blendStrength")
};
const pctx = photoCanvas.getContext("2d", { willReadFrequently: true });
let photoUrl = null;
let originalImageData = null;
let renderQueued = false;

function normalizeHex(value) {
  if (!value) return null;
  const v = value.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{6}$/.test(v)) return `#${v.toUpper()}`;
  if (/^[0-9a-fA-F]{3}$/.test(v)) {
    const full = v.split("").map((c) => c + c).join("");
    return `#${full.toUpperCase()}`;
  }
  return null;
}

function renderSwatches(targetId, colors, type) {
  const container = document.getElementById(targetId);
  container.innerHTML = "";
  colors.forEach((color) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "swatch";
    btn.style.background = color;
    btn.title = color;
    btn.setAttribute("aria-label", `${type} preset ${color}`);
    btn.setAttribute("aria-pressed", "false");
    btn.addEventListener("click", () => setColor(type, color));
    container.appendChild(btn);
  });
}

function syncSwatches(type, color) {
  const container = document.getElementById(`${type}Swatches`);
  container.querySelectorAll(".swatch").forEach((s) => {
    const match = normalizeHex(s.title) === color;
    s.setAttribute("aria-pressed", match ? "true" : "false");
  });
}

function hexToRgb(hex) {
  const n = normalizeHex(hex);
  if (!n) return { r: 0, g: 0, b: 0 };
  return {
    r: parseInt(n.slice(1, 3), 16),
    g: parseInt(n.slice(3, 5), 16),
    b: parseInt(n.slice(5, 7), 16)
  };
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  const d = max - min;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    switch (max) {
      case r: h = ((g - b) / d) % 6; break;
      case g: h = (b - r) / d + 2; break;
      default: h = (r - g) / d + 4; break;
    }
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s, l };
}

function hslToRgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r1 = 0, g1 = 0, b1 = 0;
  if (h < 60) { r1 = c; g1 = x; }
  else if (h < 120) { r1 = x; g1 = c; }
  else if (h < 180) { g1 = c; b1 = x; }
  else if (h < 240) { g1 = x; b1 = c; }
  else if (h < 300) { r1 = x; b1 = c; }
  else { r1 = c; b1 = x; }
  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255)
  };
}

function inRegion(x, y, w, h, region) {
  const rx = (region.left / 100) * w;
  const ry = (region.top / 100) * h;
  const rw = (region.width / 100) * w;
  const rh = (region.height / 100) * h;
  const cx = rx + rw / 2;
  const dx = (x - cx) / (rw / 2);
  const dy = (y - ry) / rh; // 0 top, 1 bottom
  if (dy < 0 || dy > 1) return false;
  const taper = region.taperTop + (region.taperBottom - region.taperTop) * dy;
  return Math.abs(dx) <= taper;
}

function getRegions() {
  const shirtTop = Number(overlayControls.shirtTop.value);
  const shirtHeight = Number(overlayControls.shirtHeight.value);
  const pantTop = Number(overlayControls.pantTop.value);
  const pantHeight = Number(overlayControls.pantHeight.value);
  const width = Number(overlayControls.overlayWidth.value);
  const pantWidth = Math.max(20, width - 8);
  return {
    shirt: { top: shirtTop, height: shirtHeight, left: (100 - width) / 2, width, taperTop: 1, taperBottom: 0.86 },
    pant: { top: pantTop, height: pantHeight, left: (100 - pantWidth) / 2, width: pantWidth, taperTop: 0.96, taperBottom: 0.76 }
  };
}

function drawRegionGuides() {
  if (!originalImageData) return;
  const w = photoCanvas.width, h = photoCanvas.height;
  const { shirt, pant } = getRegions();
  pctx.save();
  pctx.strokeStyle = "rgba(255,255,255,0.9)";
  pctx.lineWidth = Math.max(2, w * 0.003);
  pctx.setLineDash([8, 6]);
  [ { r: shirt, label: "SHIRT" }, { r: pant, label: "PANT" } ].forEach(({ r, label }) => {
    const rx = (r.left / 100) * w, ry = (r.top / 100) * h, rw = (r.width / 100) * w, rh = (r.height / 100) * h;
    const topW = rw * r.taperTop, botW = rw * r.taperBottom;
    pctx.beginPath();
    pctx.moveTo(rx + (rw - topW) / 2, ry);
    pctx.lineTo(rx + (rw + topW) / 2, ry);
    pctx.lineTo(rx + (rw + botW) / 2, ry + rh);
    pctx.lineTo(rx + (rw - botW) / 2, ry + rh);
    pctx.closePath();
    pctx.stroke();
    pctx.setLineDash([]);
    pctx.fillStyle = "rgba(15,23,42,0.55)";
    const tw = pctx.measureText(label).width + 14;
    pctx.fillRect(rx + rw / 2 - tw / 2, ry + 6, tw, 22);
    pctx.fillStyle = "#fff";
    pctx.font = "700 12px Inter, sans-serif";
    pctx.textAlign = "center";
    pctx.fillText(label, rx + rw / 2, ry + 21);
    pctx.setLineDash([8, 6]);
  });
  pctx.restore();
}

function recolorPhoto() {
  if (!originalImageData) return;
  const src = originalImageData.data;
  const out = pctx.createImageData(originalImageData.width, originalImageData.height);
  const dst = out.data;
  const w = originalImageData.width;
  const h = originalImageData.height;
  const regions = getRegions();
  const shirtTarget = rgbToHsl(...Object.values(hexToRgb(shirtColor.value)));
  const pantTarget = rgbToHsl(...Object.values(hexToRgb(pantColor.value)));
  const strength = Number(overlayControls.blendStrength.value) / 100;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = src[i], g = src[i + 1], b = src[i + 2], a = src[i + 3];
      let nr = r, ng = g, nb = b;
      const region = inRegion(x, y, w, h, regions.shirt) ? "shirt" : (inRegion(x, y, w, h, regions.pant) ? "pant" : null);
      if (region && a > 20) {
        const hsl = rgbToHsl(r, g, b);
        const target = region === "shirt" ? shirtTarget : pantTarget;
        const skinLike = hsl.h >= 8 && hsl.h <= 50 && hsl.s >= 0.12 && hsl.l >= 0.2 && hsl.l <= 0.92;
        const tooDark = hsl.l < 0.04;
        const tooBright = hsl.l > 0.985;
        if (!skinLike && !tooDark && !tooBright) {
          const tr = region === "shirt" ? hexToRgb(shirtColor.value) : hexToRgb(pantColor.value);
          const gray = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
          const tgray = (tr.r * 0.299 + tr.g * 0.587 + tr.b * 0.114) / 255 || 0.001;
          const lum = gray / tgray;
          let rr = tr.r * lum, gg = tr.g * lum, bb = tr.b * lum;
          const maxC = Math.max(rr, gg, bb, 1);
          if (maxC > 255) { rr *= 255 / maxC; gg *= 255 / maxC; bb *= 255 / maxC; }
          nr = Math.round(r * (1 - strength) + rr * strength);
          ng = Math.round(g * (1 - strength) + gg * strength);
          nb = Math.round(b * (1 - strength) + bb * strength);
        }
      }
      dst[i] = nr; dst[i + 1] = ng; dst[i + 2] = nb; dst[i + 3] = a;
    }
  }
  pctx.putImageData(out, 0, 0);
  drawRegionGuides();
}

function queueRecolor() {
  if (!originalImageData || renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    recolorPhoto();
  });
}

function setColor(type, value, opts = {}) {
  const hex = normalizeHex(value);
  if (!hex) return false;
  if (type === "shirt") {
    shirtColor.value = hex;
    shirtHex.value = hex;
    shirtBody.setAttribute("fill", hex);
    shirtDot.style.background = hex;
    shirtCode.textContent = hex;
    syncSwatches("shirt", hex);
  } else {
    pantColor.value = hex;
    pantHex.value = hex;
    pantBody.setAttribute("fill", hex);
    pantDot.style.background = hex;
    pantCode.textContent = hex;
    syncSwatches("pant", hex);
  }
  queueRecolor();
  if (!opts.silent) statusEl.textContent = "";
  return true;
}

function bindControls(type, picker, hexInput) {
  picker.addEventListener("input", (e) => setColor(type, e.target.value));
  hexInput.addEventListener("change", (e) => {
    const ok = setColor(type, e.target.value);
    if (!ok) {
      e.target.value = type === "shirt" ? shirtHex.value : pantHex.value;
      statusEl.textContent = "Enter a valid hex color (e.g. #2563EB).";
    }
  });
  hexInput.addEventListener("input", (e) => {
    const n = normalizeHex(e.target.value);
    if (n) setColor(type, n, { silent: true });
  });
}

async function suggestPalette() {
  statusEl.textContent = "Generating palette...";
  try {
    const res = await fetch("/api/palette", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ base: shirtColor.value })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Request failed");
    const palette = Array.isArray(data.palette) ? data.palette : [];
    if (palette[0]) setColor("shirt", palette[0], { silent: true });
    if (palette[2] || palette[1]) setColor("pant", palette[2] || palette[1], { silent: true });
    statusEl.textContent = `Palette suggested via ${data.source || "js"}.`;
  } catch (err) {
    // Local fallback keeps the UI functional without server.
    const base = shirtColor.value;
    setColor("pant", base, { silent: true });
    statusEl.textContent = "Palette suggested locally.";
  }
}

async function checkApi() {
  try {
    const res = await fetch("/api/health");
    if (!res.ok) throw new Error();
    apiStatus.textContent = "API: connected";
  } catch {
    apiStatus.textContent = "API: offline (local mode)";
  }
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function handlePhotoUpload(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    statusEl.textContent = "Please select a valid image file.";
    return;
  }
  if (photoUrl) URL.revokeObjectURL(photoUrl);
  photoUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(photoUrl);
    const maxW = 900;
    const scale = Math.min(1, maxW / img.width);
    photoCanvas.width = Math.round(img.width * scale);
    photoCanvas.height = Math.round(img.height * scale);
    pctx.drawImage(img, 0, 0, photoCanvas.width, photoCanvas.height);
    originalImageData = pctx.getImageData(0, 0, photoCanvas.width, photoCanvas.height);
    photoCanvas.hidden = false;
    outfitSvg.style.display = "none";
    removePhotoBtn.hidden = false;
    adjustGrid.hidden = false;
    fileName.textContent = file.name;
    recolorPhoto();
    statusEl.textContent = "Photo uploaded. Align shirt/pant areas with sliders for best result.";
  } catch {
    statusEl.textContent = "Could not load image.";
  }
}

function removePhoto() {
  if (photoUrl) { URL.revokeObjectURL(photoUrl); photoUrl = null; }
  originalImageData = null;
  pctx.clearRect(0, 0, photoCanvas.width, photoCanvas.height);
  photoCanvas.hidden = true;
  outfitSvg.style.display = "block";
  removePhotoBtn.hidden = true;
  adjustGrid.hidden = true;
  photoUpload.value = "";
  fileName.textContent = "No photo selected";
  statusEl.textContent = "Photo removed. Model preview restored.";
}

function reset() {
  setColor("shirt", "#2563EB", { silent: true });
  setColor("pant", "#1F2937", { silent: true });
  statusEl.textContent = "Reset to default colors.";
}

renderSwatches("shirtSwatches", PRESETS.shirt, "shirt");
renderSwatches("pantSwatches", PRESETS.pant, "pant");
bindControls("shirt", shirtColor, shirtHex);
bindControls("pant", pantColor, pantHex);
photoUpload.addEventListener("change", handlePhotoUpload);
removePhotoBtn.addEventListener("click", removePhoto);
Object.values(overlayControls).forEach((el) => el.addEventListener("input", queueRecolor));
document.getElementById("suggestBtn").addEventListener("click", suggestPalette);
document.getElementById("resetBtn").addEventListener("click", reset);

setColor("shirt", PRESETS.shirt[0], { silent: true });
setColor("pant", PRESETS.pant[0], { silent: true });
checkApi();
