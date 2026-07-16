/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // brand
        pine: {
          DEFAULT: "#1B4332",
          600: "#245C43",
          700: "#1B4332",
          800: "#12291F",
        },
        moss: "#2D6A4F",
        sage: "#74A892",
        // light surfaces (chat side)
        canvas: "#F4F6F5",
        surface: "#FFFFFF",
        // dark console (trace side)
        ink: {
          DEFAULT: "#0E1512",
          800: "#131C18",
          700: "#1A2620",
          600: "#24332C",
          border: "#2A3B33",
        },
        // semantic
        ember: "#D95B2B",
        amber: "#D9A62B",
        ok: "#3FA672",
      },
      fontFamily: {
        display: ["'Inter Variable'", "Inter", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(14, 21, 18, 0.05), 0 2px 8px rgba(14, 21, 18, 0.06)",
        overlay:
          "0 2px 4px rgba(14, 21, 18, 0.06), 0 8px 24px rgba(14, 21, 18, 0.10)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "trace-in": {
          "0%": { opacity: "0", transform: "translateX(8px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
        "pulse-dot": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.35" },
        },
        "bounce-dot": {
          "0%, 80%, 100%": { transform: "translateY(0)", opacity: "0.4" },
          "40%": { transform: "translateY(-3px)", opacity: "1" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.25s ease-out both",
        "trace-in": "trace-in 0.3s ease-out both",
        "pulse-dot": "pulse-dot 2s ease-in-out infinite",
        "bounce-dot": "bounce-dot 1.2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
