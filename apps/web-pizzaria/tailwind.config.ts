import type { Config } from 'tailwindcss';
import designTokensPreset from '@pizzaria/design-tokens/tailwind.preset';

const config: Config = {
  presets: [designTokensPreset],
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}', '../../packages/ui/src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {},
  },
  plugins: [],
};

export default config;
