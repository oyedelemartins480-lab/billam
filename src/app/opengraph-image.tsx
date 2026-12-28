import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "Billam — send a proper invoice in 60 seconds";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#0f172a";
const MUTED = "#64748b";
const BRAND = "#4F46E5";

/** The share card for the site itself (invoice links have their own). */
export default async function Image() {
  const [regular, semibold, bold] = await Promise.all([
    readFile(join(process.cwd(), "public/fonts/PlusJakartaSans-400.ttf")),
    readFile(join(process.cwd(), "public/fonts/PlusJakartaSans-600.ttf")),
    readFile(join(process.cwd(), "public/fonts/PlusJakartaSans-700.ttf")),
  ]);
  const host = (process.env.NEXT_PUBLIC_APP_URL ?? "billam.wmars.live").replace(/^https?:\/\//, "").replace(/\/$/, "");

  const line = (label: string, amount: string) => (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 19, color: "#334155", padding: "10px 0", borderBottom: "1px solid #eef0f4" }}>
      <span>{label}</span>
      <span style={{ fontWeight: 600, color: INK }}>{amount}</span>
    </div>
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          fontFamily: "Jakarta",
          background: "linear-gradient(135deg, #f7f7fb 0%, #eef0ff 100%)",
          position: "relative",
        }}
      >
        {/* Left: the message */}
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 0 60px 72px", width: 640 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div
              style={{ width: 56, height: 56, borderRadius: 16, background: BRAND, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, fontWeight: 700 }}
            >
              B
            </div>
            <div style={{ fontSize: 34, fontWeight: 700, color: INK, letterSpacing: -0.5 }}>Billam</div>
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 68, fontWeight: 700, color: INK, lineHeight: 1.05, letterSpacing: -2 }}>
              Send a proper invoice in 60 seconds.
            </div>
            <div style={{ fontSize: 26, color: MUTED, marginTop: 24, lineHeight: 1.4 }}>
              Branded invoices for Nigerian businesses, with a pay link on every one.
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 22, color: MUTED }}>
            <span style={{ fontWeight: 600, color: BRAND }}>{host}</span>
            <span>·</span>
            <span>Free to start</span>
          </div>
        </div>

        {/* Right: a small invoice */}
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", paddingRight: 56 }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: 410,
              background: "#fff",
              borderRadius: 24,
              boxShadow: "0 30px 60px rgba(30, 27, 75, 0.16), 0 4px 12px rgba(30, 27, 75, 0.06)",
              overflow: "hidden",
              transform: "rotate(3deg)",
            }}
          >
            <div style={{ height: 12, background: BRAND, display: "flex" }} />
            <div style={{ display: "flex", flexDirection: "column", padding: "28px 32px 32px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <div style={{ fontSize: 15, color: MUTED, letterSpacing: 2 }}>INVOICE</div>
                  <div style={{ fontSize: 24, fontWeight: 700, color: INK }}>Ada's Kitchen</div>
                </div>
                <div style={{ display: "flex", fontSize: 15, fontWeight: 600, color: "#15803d", background: "#dcfce7", padding: "6px 14px", borderRadius: 999 }}>
                  Sent
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", marginTop: 22 }}>
                {line("Jollof rice tray × 2", "₦45,000")}
                {line("Small chops × 100", "₦30,000")}
                {line("Delivery", "₦5,000")}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 20 }}>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <div style={{ fontSize: 16, color: MUTED }}>Amount due</div>
                  <div style={{ fontSize: 40, fontWeight: 700, color: INK, letterSpacing: -1 }}>₦80,000</div>
                </div>
              </div>
              <div
                style={{ display: "flex", justifyContent: "center", marginTop: 20, background: BRAND, color: "#fff", fontSize: 20, fontWeight: 600, padding: "16px 0", borderRadius: 14 }}
              >
                Pay ₦80,000
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Jakarta", data: regular, weight: 400, style: "normal" },
        { name: "Jakarta", data: semibold, weight: 600, style: "normal" },
        { name: "Jakarta", data: bold, weight: 700, style: "normal" },
      ],
    },
  );
}
