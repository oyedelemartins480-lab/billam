/** Picks the most prominent saturated colour from an image, for auto brand colours. Browser only. */
export async function dominantColor(file: File): Promise<string | null> {
  if (file.type === "image/svg+xml") return null;
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const size = 48;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    // Bucket pixels by coarse colour, weighting saturated, mid-light pixels.
    const buckets = new Map<string, { r: number; g: number; b: number; w: number }>();
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b, a] = [data[i]!, data[i + 1]!, data[i + 2]!, data[i + 3]!];
      if (a < 200) continue;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;
      const light = (max + min) / 510;
      if (sat < 0.25 || light > 0.92 || light < 0.08) continue;
      const key = `${r >> 5}-${g >> 5}-${b >> 5}`;
      const e = buckets.get(key) ?? { r: 0, g: 0, b: 0, w: 0 };
      const w = sat;
      e.r += r * w;
      e.g += g * w;
      e.b += b * w;
      e.w += w;
      buckets.set(key, e);
    }
    let best: { r: number; g: number; b: number; w: number } | null = null;
    for (const e of buckets.values()) if (!best || e.w > best.w) best = e;
    if (!best || best.w < 3) return null;

    // Darken very light picks so white text stays readable on the brand colour.
    let [r, g, b] = [best.r / best.w, best.g / best.w, best.b / best.w];
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (lum > 150) {
      const f = 150 / lum;
      [r, g, b] = [r * f, g * f, b * f];
    }
    return "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const BRAND_PRESETS = ["#4F46E5", "#0F766E", "#9A3412", "#B91C1C", "#7C3AED", "#0369A1", "#15803D", "#111827"];
