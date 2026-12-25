/** @type {import('tailwindcss').Config} */
const withOpacity = (variableName) => `rgb(var(${variableName}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        base: withOpacity('--bg-base'),
        recessed: withOpacity('--bg-recessed'),
        inset: withOpacity('--bg-inset'),
        card: withOpacity('--bg-card'),
        'card-hover': withOpacity('--bg-card-hover'),
        line: withOpacity('--border-color'),
        primary: withOpacity('--text-primary'),
        secondary: withOpacity('--text-secondary'),
        muted: withOpacity('--text-muted'),
        accent: withOpacity('--accent'),
        'accent-fg': withOpacity('--accent-fg'),
        info: withOpacity('--info'),
        'signal-green': withOpacity('--signal-green'),
        'signal-green-text': withOpacity('--signal-green-text'),
        'signal-amber': withOpacity('--signal-amber'),
        'signal-amber-text': withOpacity('--signal-amber-text'),
        'signal-red': withOpacity('--signal-red'),
        'signal-red-text': withOpacity('--signal-red-text'),
        'signal-off': withOpacity('--signal-off'),
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};
