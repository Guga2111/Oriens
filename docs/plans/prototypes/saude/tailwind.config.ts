import path from "path";
import type { Config } from "tailwindcss";
import defaultTheme from "tailwindcss/defaultTheme";
import tailwindcssAnimate from "tailwindcss-animate";

const clientSrc = path.resolve(__dirname, "../../../../apps/client/src");

/**
 * Cópia fiel da configuração Tailwind de apps/client/tailwind.config.ts
 * para o protótipo isolado (apps/client não é modificado).
 */
export default {
  darkMode: ["class"],
  content: [
    path.resolve(__dirname, "./index.html"),
    path.resolve(__dirname, "./src/**/*.{ts,tsx}"),
    path.resolve(clientSrc, "components/ui/**/*.{ts,tsx}"),
    path.resolve(clientSrc, "components/common/**/*.{ts,tsx}"),
  ],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: { "2xl": "1400px" },
    },
    extend: {
      boxShadow: { sheet: "var(--sheet-shadow)" },
      fontSize: {
        "2xs": ["0.6875rem", { lineHeight: "1rem" }],
        "page-title": ["1.75rem", { lineHeight: "2.25rem" }],
      },
      screens: { desktop: "1100px" },
      spacing: {
        rail: "var(--rail-width)",
        "top-bar": "var(--top-bar-height)",
        "app-header": "var(--app-header-height)",
        page: "var(--page-gutter)",
        overlay: "var(--overlay-gutter)",
      },
      maxHeight: { dialog: "var(--dialog-max-height)" },
      width: {
        "mobile-navigation": "var(--mobile-navigation-width)",
        "popover-trigger": "var(--radix-popover-trigger-width)",
      },
      fontFamily: {
        sans: ["Inter", ...defaultTheme.fontFamily.sans],
      },
      colors: {
        ...Object.fromEntries(
          ["red", "orange", "yellow", "green", "blue", "gray", /* só no protótipo */ "pink"].map((color) => [
            `label-${color}`,
            {
              DEFAULT: `hsl(var(--label-${color}))`,
              foreground: `hsl(var(--label-${color}-foreground))`,
              dot: `hsl(var(--label-${color}-dot))`,
            },
          ]),
        ),
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        positive: "hsl(var(--positive))",
        negative: "hsl(var(--negative))",
        streak: "hsl(var(--streak))",
        now: "hsl(var(--now))",
        "chart-1": "hsl(var(--chart-1))",
        "chart-2": "hsl(var(--chart-2))",
        "chart-3": "hsl(var(--chart-3))",
        "chart-4": "hsl(var(--chart-4))",
        "chart-5": "hsl(var(--chart-5))",
        primary: { DEFAULT: "hsl(var(--primary))", foreground: "hsl(var(--primary-foreground))" },
        secondary: { DEFAULT: "hsl(var(--secondary))", foreground: "hsl(var(--secondary-foreground))" },
        destructive: { DEFAULT: "hsl(var(--destructive))", foreground: "hsl(var(--destructive-foreground))" },
        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },
        accent: { DEFAULT: "hsl(var(--accent))", foreground: "hsl(var(--accent-foreground))" },
        popover: { DEFAULT: "hsl(var(--popover))", foreground: "hsl(var(--popover-foreground))" },
        card: { DEFAULT: "hsl(var(--card))", foreground: "hsl(var(--card-foreground))" },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          hover: "hsl(var(--sidebar-hover))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [tailwindcssAnimate],
} satisfies Config;
