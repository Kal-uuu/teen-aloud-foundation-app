// tailwind.config.js
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        taf: {
          blue: "#0C85C7",
          blueDark: "#085C8C",
          orange: "#EF8324",
          orangeDark: "#B85D0E",
          darkBg: "#05070D",
          darkCard: "#111625",
          darkInput: "#0B0F1A",
        },
      },
    },
  },
  plugins: [],
};