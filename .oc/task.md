Set up ESLint, Prettier and Jest for the Expo app

Context: Expo SDK 58 app, TypeScript, Expo Router, code in src/. Package manager is npm (package-lock.json). Install dev dependencies with `npm install --save-dev <pkgs>` (do NOT use `npx expo install`).

Do exactly this:

1. Install dev dependencies: eslint, eslint-config-expo, prettier, eslint-config-prettier, jest, jest-expo, @types/jest.

2. Create `eslint.config.js` (flat config, CommonJS):
   - Start from `require('eslint-config-expo/flat')`, then add `eslint-config-prettier` (require('eslint-config-prettier')) last so formatting rules are off.
   - Ignore: node_modules, dist, preview, .expo, scripts, coverage, *.config.js.
   - Add these rules for files matching `src/**/*.{ts,tsx}`:
     a. `no-restricted-syntax` with these selectors (severity "error"), each with a clear message:
        - `Literal[value=/#[0-9a-fA-F]{3,8}\\b/]` message "Use a color token, not a raw hex color (docs/design-system.md)."
        - `Literal[value=/rgba?\\(/]` message "Use a color token, not a raw rgb/rgba color."
        - `Property[key.name='fontFamily']` message "Use a font token class, not fontFamily."
        - `Property[key.name='shadowColor']` message "Use a shadow token, not a raw shadow."
     b. `no-restricted-imports` with `patterns`:
        - group `["@/ui/*"]` message "Import the design library only from '@/ui'."
   - Add an override for files matching `src/ui/**/*.{ts,tsx}`:
     - `no-restricted-imports` with patterns group `["@/app/*","@/features/*","@/data/*","@/lib/*","@/app","@/features","@/data","@/lib"]` message "The design library must not import app code (docs/frontend-conventions.md)." (This override replaces the @/ui/* rule for files inside src/ui, which is fine: inside the library, use relative imports.)
   - Add an override for files matching `src/features/*/**/*.{ts,tsx}`: `no-restricted-imports` with patterns groups `["@/ui/*"]` (message as above) and `["@/features/*"]` message "A feature must not import another feature; move shared code to @/ui or @/lib." (Inside a feature, use relative imports.)

3. Create `.prettierrc.json`: {"singleQuote": true, "printWidth": 100, "trailingComma": "all", "bracketSameLine": true}. Create `.prettierignore` with: node_modules, dist, preview, .expo, package-lock.json, docs.

4. Jest: in package.json add `"jest": {"preset": "jest-expo", "testPathIgnorePatterns": ["/node_modules/", "/dist/", "/preview/"]}`.

5. package.json scripts: keep existing ones, change "lint" to "eslint src", add "format": "prettier --write src", "format:check": "prettier --check src", "test": "jest", "check": "npm run typecheck && npm run lint && npm run format:check && npm test".

6. Add one test file `src/lib/optical.test.ts` testing the existing exports of `src/lib/optical.ts`: `iconInset(24)` is 2, `iconInset(16)` is about 1.333 (use toBeCloseTo), `opticalPadding(20, 16)` is about 18.667, `serifInset(44)` is about -1.98.

7. Run `npx prettier --write src` once so existing files match the formatting.

8. Run `npm run check`. Fix any lint errors in EXISTING files under src/ ONLY by minimal changes. Exception: if `src/app/index.tsx` fails the raw-color or fontFamily rules, add `/* eslint-disable no-restricted-syntax */` as the first line of that file (it is a temporary screen that will be deleted) rather than rewriting it.

Do NOT touch: src/global.css, app.json, metro.config.js, .github/, docs/, CLAUDE.md, AGENTS.md, tsconfig.json. Do not add any other dependencies. Do not create other files.
