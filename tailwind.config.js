/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef1f8",
          100: "#dce3f2",
          200: "#bac7e5",
          300: "#8ea4d4",
          400: "#5f7dc0",
          500: "#3d5ba6",
          600: "#2b4282",
          700: "#232c5b",
          800: "#1b2248",
          900: "#131835",
          950: "#0b0e21",
        },
        accent: {
          50: "#fef2f2",
          100: "#fee2e2",
          500: "#e21318",
          600: "#c81015",
          700: "#9f1219",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
