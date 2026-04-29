import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#07182f",
        aegean: "#1387c9",
        olive: "#6b8e23",
        feta: "#f8fbff"
      },
      boxShadow: {
        soft: "0 10px 30px rgba(7, 24, 47, 0.08)"
      }
    }
  },
  plugins: []
};

export default config;
