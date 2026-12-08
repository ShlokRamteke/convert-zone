import { ImageResponse } from "next/og";

export const alt = "ConvertZone - In-Browser Local Media Converter";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          padding: "36px 44px",
          backgroundColor: "#16191D",
          color: "#F1EFEA",
          fontFamily: "system-ui, -apple-system, sans-serif",
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            backgroundColor: "#1D2127",
            border: "1px solid #2B3038",
          }}
        >
          {/* Top Chassis Bar */}
          <div
            style={{
              height: "68px",
              padding: "0 32px",
              backgroundColor: "#13161A",
              borderBottom: "1px solid #2B3038",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <svg
                width="34"
                height="34"
                viewBox="0 0 48 48"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect
                  x="2"
                  y="2"
                  width="44"
                  height="44"
                  rx="8"
                  fill="#1E2228"
                  stroke="#3D4450"
                  strokeWidth="2"
                />
                <path
                  d="M 28 13 C 34 13 37 18 37 24 C 37 29 33 34 27 35"
                  stroke="#F1EFEA"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  fill="none"
                />
                <path d="M 23 35 L 28 32 L 28 38 Z" fill="#F1EFEA" />
                <path
                  d="M 20 35 C 14 35 11 30 11 24 C 11 19 15 14 21 13"
                  stroke="#F1EFEA"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  fill="none"
                />
                <path d="M 25 13 L 20 16 L 20 10 Z" fill="#F1EFEA" />
                <circle cx="24" cy="24" r="3.2" fill="#F59E0B" />
              </svg>
              <span style={{ fontSize: "24px", fontWeight: 800, color: "#F1EFEA" }}>
                ConvertZone
              </span>
              <span style={{ fontSize: "14px", color: "#9CA3AF", marginLeft: "6px" }}>
                / FFmpeg WASM + WaveSurfer
              </span>
            </div>

            <div
              style={{
                backgroundColor: "#0E1013",
                border: "1px solid #2B3038",
                padding: "8px 14px",
                display: "flex",
                alignItems: "center",
                gap: "10px",
              }}
            >
              <div
                style={{
                  width: "9px",
                  height: "9px",
                  borderRadius: "9999px",
                  backgroundColor: "#10B981",
                }}
              />
              <span
                style={{
                  fontFamily: "monospace",
                  fontSize: "13px",
                  fontWeight: 600,
                  color: "#F1EFEA",
                }}
              >
                0 B TX · LOCAL RAM
              </span>
            </div>
          </div>

          {/* Main Split */}
          <div style={{ flex: 1, display: "flex", flexDirection: "row" }}>
            <div
              style={{
                width: "56%",
                padding: "40px 38px 36px 36px",
                borderRight: "1px solid #2B3038",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div
                  style={{
                    fontSize: "50px",
                    fontWeight: 800,
                    lineHeight: 1.06,
                    letterSpacing: "-0.03em",
                    color: "#F1EFEA",
                    marginBottom: "18px",
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  <span>Convert media locally.</span>
                  <span style={{ color: "#F59E0B" }}>Zero bytes uploaded.</span>
                </div>
                <div
                  style={{
                    fontSize: "19px",
                    lineHeight: 1.5,
                    color: "#B0B6C0",
                    marginBottom: "24px",
                  }}
                >
                  Convert video, image, and audio files, upscale to 4K Lanczos, and trim timelines straight inside your browser&apos;s memory.
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                  <div
                    style={{
                      backgroundColor: "#F59E0B",
                      color: "#111317",
                      fontSize: "16px",
                      fontWeight: 800,
                      padding: "13px 22px",
                      display: "flex",
                      alignItems: "center",
                    }}
                  >
                    Load Media File →
                  </div>
                  <span style={{ fontFamily: "monospace", fontSize: "13px", color: "#9CA3AF" }}>
                    Free · No sign-in
                  </span>
                </div>
              </div>

              <div
                style={{
                  paddingTop: "20px",
                  borderTop: "1px solid #2B3038",
                  display: "flex",
                  gap: "10px",
                }}
              >
                {["Video Engine", "Image Lab", "Audio Suite", "Quick Convert"].map((studio) => (
                  <div
                    key={studio}
                    style={{
                      backgroundColor: "#16191D",
                      border: "1px solid #3D4450",
                      color: "#F1EFEA",
                      fontSize: "13px",
                      fontWeight: 700,
                      padding: "8px 13px",
                    }}
                  >
                    {studio}
                  </div>
                ))}
              </div>
            </div>

            <div
              style={{
                width: "44%",
                backgroundColor: "#181B20",
                padding: "28px",
                display: "flex",
                flexDirection: "column",
              }}
            >
              <div
                style={{
                  flex: 1,
                  backgroundColor: "#0E1013",
                  border: "1px solid #10B981",
                  padding: "20px 22px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    paddingBottom: "12px",
                    borderBottom: "1px solid #232830",
                    fontSize: "12px",
                  }}
                >
                  <span style={{ fontWeight: 700, color: "#B0B6C0" }}>LOCAL INTAKE BAY</span>
                  <span style={{ fontFamily: "monospace", fontWeight: 600, color: "#10B981" }}>
                    VERIFIED · 0 B TX
                  </span>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  <div
                    style={{
                      backgroundColor: "#16191D",
                      border: "1px solid #2B3038",
                      padding: "14px 16px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div style={{ display: "flex", flexDirection: "column" }}>
                      <span style={{ fontSize: "14px", fontWeight: 700, color: "#F1EFEA" }}>
                        4K Lanczos · Timeline Trim
                      </span>
                      <span style={{ fontFamily: "monospace", fontSize: "11px", color: "#9CA3AF", marginTop: "4px" }}>
                        MP4 · WEBM · MOV · GIF · AVI · MKV
                      </span>
                    </div>
                    <span style={{ fontFamily: "monospace", fontSize: "11px", fontWeight: 600, color: "#10B981" }}>
                      0 B UPLOADED
                    </span>
                  </div>

                  <div
                    style={{
                      backgroundColor: "#16191D",
                      border: "1px solid #2B3038",
                      padding: "14px 16px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div style={{ display: "flex", flexDirection: "column" }}>
                      <span style={{ fontSize: "14px", fontWeight: 700, color: "#F1EFEA" }}>
                        Batch Optimize · Waveform Gain
                      </span>
                      <span style={{ fontFamily: "monospace", fontSize: "11px", color: "#9CA3AF", marginTop: "4px" }}>
                        WEBP · PNG · JPG · MP3 · WAV · FLAC
                      </span>
                    </div>
                    <span style={{ fontFamily: "monospace", fontSize: "11px", fontWeight: 600, color: "#10B981" }}>
                      0 B UPLOADED
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    paddingTop: "12px",
                    borderTop: "1px solid #232830",
                    display: "flex",
                    justifyContent: "space-between",
                    fontFamily: "monospace",
                    fontSize: "11px",
                    color: "#9CA3AF",
                  }}
                >
                  <span>Your files. Your device. Your privacy.</span>
                  <span style={{ color: "#F1EFEA" }}>100% WASM</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
