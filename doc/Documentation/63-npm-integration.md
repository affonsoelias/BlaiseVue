# 63. Bidirectional npm Integration (`bv npm` & `bv install`)

BlaiseVue bridges Object Pascal / DelSafe applications and the global JavaScript/TypeScript npm registry in **both directions**:

1. **Consume npm packages in BlaiseVue (`npm -> Pascal / DelSafe`)**: Install JS/TS libraries via `bv npm install <pkg>` (or restore everything via `bv install`), automatically forward browser-ready JS/CSS assets + `<script type="importmap">`, generate typed `generated/npm/uNpm_<Pkg>.pas` wrappers from `.d.ts`, and auto-discover hybrid BlaiseVue libraries installed inside `node_modules/`.
2. **Author & publish Pascal / DelSafe libraries to npm (`Pascal / DelSafe -> npm`)**: Scaffold dual-ecosystem libraries with `bv create <name> --lib [--delsafe] --npm` and compile `.pas` + `.dels` modules via `bv npm build` into **RTL-isolated** `dist/index.mjs` (ESM), `dist/index.cjs` (CommonJS), and auto-generated `dist/index.d.ts` TypeScript declarations alongside the raw Pascal/DelSafe sources.

> 💡 **30-Second Quick Summary (For Beginners)**
> - **Where do downloaded npm packages go?** Standard `node_modules/` inside your project (while native BlaiseVue zip/registry libraries live in `lib/`).
> - **Where are dependencies saved?** Everything lives in `package.json`: npm libraries go in `"dependencies"`, and BlaiseVue ecosystem libraries go in `"blaisevue.libraries"`.
> - **How do I restore all dependencies after cloning a project?** Run **`bv install`** once — it installs both `node_modules/` and `lib/`, and regenerates Pascal bindings automatically.
> - **Do Pascal, DelSafe, and JavaScript npm libraries work together?** Yes! `bv npm build` isolates `pas` and `rtl` per library for Node.js/TS consumers, while inside a BlaiseVue app all `node_modules/` components share the host app's single `rtl.js` with zero collisions.

---

## 1. Consuming npm Packages in BlaiseVue (`npm -> Pascal / DelSafe`)

### Installing & Syncing Packages
```bash
bv npm install dayjs
bv npm install ./path/to/local-pkg
bv npm sync                       # Re-sync manifest & generated bindings
bv npm list                       # Classify deps as [JS/TS] or [Hybrid Pascal/DelSafe]
bv npm dts dayjs --eject          # Eject editable binding copy into src/bindings/
bv npm remove dayjs
```

When you run `bv npm install`, `bv npm sync`, or `bv install`:
- **Disk Layout**:
  - Installed packages live in standard `node_modules/` (preserving `package-lock.json` and transitive resolution).
  - Auto-generated typed Pascal bindings live in `generated/npm/uNpm_<Pkg>.pas` (added to `-Fu` automatically; pass `--eject` to copy into `src/bindings/` if you want to customize by hand).
  - During `bv build` / `bv build --release`, BlaiseVue copies only the resolved browser JS/CSS assets into `dist/js/vendor/<pkg>/` and `dist/css/vendor/<pkg>/` — never shipping the entire `node_modules/` directory.

### ESM, CommonJS & `<script type="importmap">` Handling
- **ES Modules (`.mjs` / `exports.import` / `"type": "module"`)**: Automatically registered in an injected `<script type="importmap">` inside `<head>` and loaded asynchronously into `window.__BV_NPM__["<pkg>"]` before `rtl.run("program")` executes.
- **Classic / UMD Scripts**: Injected directly before `js/rtl.js` and optionally bound to `window.__BV_NPM__["<pkg>"]` when `blaisevue.npm.<pkg>.global` is configured.
- **Pure CommonJS Packages**: Wrapped automatically into a lightweight browser ESM shim under `generated/npm/vendor/<pkg>.mjs` so they run without Webpack or Rollup.

### Calling npm Packages from Pascal or DelSafe
Suppose `mini-date-lib` ships `dist/index.d.ts`:
```ts
export declare function formatTag(prefix: string, n: number): string;
```

BlaiseVue generates `generated/npm/uNpm_MiniDateLib.pas` exposing:
```pascal
uses uNpm_MiniDateLib;

var
  Tag: string;
begin
  Tag := formatTag('v', 21);
end;
```
- The same unit also exposes dynamic fallback helpers (`ModuleHandle`, `GetProp`, `CallFn`, `CallDefault`) and falls back to `require(...)` automatically when running inside Vitest (`bv test`).
- In `<script lang="delsafe" uses="uNpm_MiniDateLib">` `.bv` components, exported functions from `uNpm_*` are exposed automatically to reactive templates alongside DelSafe methods.

### Automatic Discovery of Hybrid BlaiseVue npm Packages
If an npm package in `node_modules/<pkg>` contains a `"blaisevue"` section in its `package.json` (for example, a package built with `bv create --lib --npm`), `bv`:
- Adds its `pascal` (`src/`) search path to `-Fu`.
- Adds its `delsafe` search path to `delsafec -I` when `.dels` files are present.
- Transpiles its `src/**/*.bv` components and bundles its `.css` stylesheets using the **host application's single `rtl.js`** and automatic tree-shaker (no duplicate RTL runtime).

---

## 2. Authoring & Publishing Pascal / DelSafe Libraries to npm

### Scaffolding a Hybrid Library (`--lib` + `--delsafe` + `--npm`)
```bash
# Object Pascal library configured for dual npm & BlaiseVue publishing
bv create my-calc-lib --lib --npm --license mit

# Hybrid Object Pascal (.pas) + DelSafe (.dels) library configured for npm
bv create my-hybrid-lib --lib --delsafe --npm --license mit
```

Scaffolding emits:
- `src/<PascalName>.bv` — Reactive component (or `<script lang="delsafe">` when `--delsafe` is passed)
- `src/<PascalName>.pas` — Object Pascal public unit
- `src/<snake_name>_core.dels` + `tests/<snake_name>.test.dels` *(when `--delsafe` is passed)*
- `tests/<kebab-name>.test.pas` — Automated Vitest suite
- `package.json` configured with `"main"`, `"module"`, `"types"`, `"exports"`, `"files"`, `"build": "bv npm build"`, `"prepublishOnly": "bv npm build && bv test"`, and `"blaisevue"` hybrid metadata.

### Building Isolated Bundles (`bv npm build`)
```bash
bv npm build
```
1. Transpiles any `src/*.dels` modules (excluding `*.test.dels`) to Object Pascal units via `delsafec`.
2. Parses `interface` sections across `src/*.pas` and `.dels`-emitted units (`records`, `const` values, `function` and `procedure` signatures).
3. Emits **`dist/index.d.ts`** with TypeScript declarations (`export interface`, `export declare const`, `export declare function`) so TypeScript projects compile cleanly without errors and VS Code users get IntelliSense + the npm `TS` badge.
4. Compiles with Pas2JS into **closure-isolated** **`dist/index.mjs`** (ESM) and **`dist/index.cjs`** (CommonJS) plus **`dist/index.js.map`**, scoping `var pas` and `var rtl` privately per package so multiple Pascal/DelSafe npm packages can coexist in the same app with zero collision.

### Packaging & Publishing
```bash
bv npm pack [--skip-tests]    # Runs build + bv test + npm pack into dist/*.tgz
bv npm publish                # Runs build + bv test + npm publish
```

---

## 3. Unified Project Manifest (`package.json`) & `bv install`

Projects declare both npm packages and BlaiseVue ecosystem libraries cleanly in `package.json`:

```json
{
  "name": "my-app",
  "dependencies": {
    "dayjs": "^1.11.13",
    "my-hybrid-lib": "^1.0.0"
  },
  "blaisevue": {
    "libraries": {
      "official:ui": "^1.0.0"
    },
    "npm": {
      "dayjs": { "binding": "uNpm_Dayjs", "global": "dayjs" }
    }
  }
}
```

Running **`bv install`** (with no package argument) restores `node_modules/` via `npm install`, installs declared `blaisevue.libraries` into `lib/`, and executes `bv npm sync` in a single reproducible step. *(Passing a package name like `bv install <pkg>` continues to delegate directly to `bv lib install <pkg>`.)*

---

## 4. Binding Ejection, Reserved Exports & Security Guarantees

- **`bv npm dts <pkg>` vs `--eject`**: Running `bv npm dts <pkg>` regenerates `generated/npm/uNpm_<Pkg>.pas` cleanly without touching `src/`. Pass `--eject` when you explicitly want an editable copy inside `src/bindings/uNpm_<Pkg>.pas`.
- **JS Reserved Keyword Safety in `bv npm build`**: Exported Pascal/DelSafe identifiers that match JavaScript reserved keywords (such as `yield` or `delete`) are safely aliased (`const _bv_exp_<name> = ...; export { _bv_exp_<name> as <name> };`) in `dist/index.mjs` and `dist/index.d.ts` so ESM consumers never hit syntax errors.
- **Path & Shell Containment**: `bv npm sync` restricts every resolved `exports`, `main`, `module`, `types`, `style`, and `blaisevue.paths` target strictly inside `node_modules/<pkg>/` (`resolveSafeInside`), validates binding unit identifiers, prevents `<importmap>` token breakouts in `dist/index.html`, and blocks shell metacharacters on `bv npm install`/`remove`/`publish`.
- **Dependency Vulnerability Auditing**: Running [`bv test security`](64-security-and-production-hardening.md) in any project automatically executes `npm audit --omit=dev --audit-level=high` whenever `package-lock.json` is present.
