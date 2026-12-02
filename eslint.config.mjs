import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTs,
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts", "coverage/**"] },
  {
    // Synthetic fixtures may only be imported by the design preview and tests.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/app/preview/**", "src/fixtures/**", "src/**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["@/fixtures/*", "**/fixtures/*"], message: "Synthetic fixtures are for /preview and tests only." },
          ],
        },
      ],
    },
  },
];

export default config;
