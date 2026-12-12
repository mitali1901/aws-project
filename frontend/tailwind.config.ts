import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./hooks/**/*.{js,ts,jsx,tsx,mdx}",
    "./utils/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        aws: {
          nav: "#0f141a",
          navHover: "#1f2937",
          navBorder: "#2b3644",
          blue: "#0972d3",
          blueHover: "#033160",
          blueDark: "#065299",
          orange: "#ec7211",
          orangeHover: "#eb5f07",
          surface: "#ffffff",
          canvas: "#f2f3f3",
          canvasDark: "#0f1b2a",
          surfaceDark: "#192534",
          border: "#d5dbdb",
          borderDark: "#354150",
          ink: "#000716",
          inkMuted: "#414d5c",
          inkSubtle: "#5f6b7a",
          success: "#037f0c",
          error: "#d91515",
          warning: "#8d6605",
        },
      },
      fontFamily: {
        sans: [
          "Amazon Ember",
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        mono: [
          "JetBrains Mono",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
      },
      boxShadow: {
        awsCard: "0 1px 1px 0 rgba(0, 28, 36, 0.15), 1px 1px 1px 0 rgba(0, 28, 36, 0.08), -1px 1px 1px 0 rgba(0, 28, 36, 0.08)",
        awsDropdown: "0 4px 20px 1px rgba(0, 28, 36, 0.15)",
      },
    },
  },
  plugins: [],
};

export default config;
