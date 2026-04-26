export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: '#1a4731',
        amber: '#d97706',
        soil: '#7c5e36',
        leaf: '#2f855a',
      },
      fontFamily: {
        sans: ['DM Sans', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        soft: '0 18px 50px rgba(26, 71, 49, 0.12)',
      },
    },
  },
  plugins: [],
};

