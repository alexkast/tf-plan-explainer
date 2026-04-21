import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        terraform: {
          DEFAULT: '#7B42BC',
          dark: '#5C2D8E',
          light: '#9B62DC',
        }
      }
    },
  },
  plugins: [],
}

export default config
