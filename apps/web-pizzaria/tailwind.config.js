/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [require('@pizzaria/design-tokens/tailwind.preset')],
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {},
  },
  plugins: [],
};
