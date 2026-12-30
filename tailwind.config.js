/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        warning: "hsl(var(--warning))",
        good: "hsl(var(--good))",
        raised: "hsl(var(--raised))",
        mandarin: { DEFAULT: "var(--mandarin)", ink: "var(--mandarin-ink)" },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      fontFamily: { display: ["Instrument Sans Variable", "system-ui", "sans-serif"] },
      transitionTimingFunction: { smooth: "cubic-bezier(0.22, 0.8, 0.24, 1)" },
      borderRadius: {
        DEFAULT: "var(--radius)", sm: "2px", md: "var(--radius)", lg: "var(--radius)", xl: "var(--radius)", "2xl": "var(--radius)", "3xl": "var(--radius)",
      },
    },
  },
}
