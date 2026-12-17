<p align="center">
  <a href="../README.md">
    <img src="brand/banner.png" alt="BlaiseVue: The Object Pascal Reactive Framework" width="100%">
  </a>
</p>

# 📚 BlaiseVue Documentation Hub

Welcome to the **BlaiseVue** documentation! Choose the learning path that best fits where you are right now:

| If you are... | Start here | What you will find |
| :--- | :--- | :--- |
| **New to BlaiseVue or Web Dev** | 👉 **[Complete Course (Zero to Ninja)](Course/README.md)** | 29 step-by-step lessons with analogies, everyday examples, and hands-on exercises. |
| **Building an app or library** | 📖 **[Technical Reference Manuals](Documentation/README.md)** | 64 focused guides covering `.bv` components, reactivity, npm, DelSafe, tests, mobile, desktop, and backends. |
| **Learning the Zephyr DelSafe backend** | ⚡ **[Zephyr Docs & 12-Module Course](../vendor/zephyr/doc/README.md)** | Complete step-by-step backend curriculum covering routing, WebSockets, SQLite3/PostgreSQL ORM, SOA/RPC, OpenSSL crypto & RBAC. |
| **Curious about compiler/runtime internals** | 🏛️ **[Core Architecture & Internals](Architecture/README.md)** | How the `.bv` transpiler, AST evaluator (`bv.fastEval`), reactive proxy, and scoped CSS engine work under the hood. |

---

## 🧠 60-Second Mental Model (For Beginners)

- **`.bv` file (Single File Component):** One file holding everything for a screen or UI widget:
  1. `<template>` — HTML the user sees (`{{ variable }}`, `@click="method"`, `:class="..."`).
  2. `<script>` — Object Pascal (or `<script lang="delsafe">`) logic (`props:`, `data:`, `computed:`, `methods:`).
  3. `<style scoped>` — CSS isolated automatically to **only that component** (no accidental clashes across screens). Use plain `<style>` only when you intentionally want global CSS.
- **Component tags:** A file saved at `src/components/UserBadge.bv` is registered automatically as `<user-badge></user-badge>` (PascalCase → kebab-case). Route pages in `src/views/Home.bv` map to `<home-page>`.
- **Packages & folders:**
  - `node_modules/` — JavaScript/TypeScript npm packages (plus hybrid BlaiseVue `--lib --npm` packages) managed via `bv npm install` / `bv install`.
  - `lib/` — BlaiseVue zip/registry libraries installed via `bv lib install` (declared in `package.json` under `"blaisevue.libraries"`).
  - `generated/` — Auto-generated Pascal & JS build output (never edit manually).
  - `dist/` — Final production bundle ready to deploy.

---

## ⚡ Common Quick Jumps

- **Setup & first app in 3 minutes:** [02. Installation & Setup](Documentation/02-installation.md) · [Course Module 01](Course/01-introduction.md)
- **Complete `.bv` syntax (`props:`, `data:`, `<style scoped>`, `:deep`):** [04. `.bv` Format](Documentation/04-bv-format.md) · [08. Components](Documentation/08-components.md)
- **Creating & publishing reusable libraries:** [48. Library Scaffolding & Packager](Documentation/48-library-distribution-packager.md)
- **Using & publishing npm packages (Pascal, DelSafe, JS/TS):** [63. Bidirectional npm Integration](Documentation/63-npm-integration.md)
- **DelSafe language & Zephyr backend:** [59. DelSafe & Zephyr Guide](Documentation/59-delsafe-integration-and-zephyr-backend.md) · [Zephyr Course (12 Modules)](../vendor/zephyr/doc/Course/README.md) · [Zephyr Docs Hub](../vendor/zephyr/doc/README.md)
- **Writing & running tests (`bv test`):** [19. Automated Testing](Documentation/19-unit-testing.md)
- **CLI command cheat-sheet:** [03. BlaiseCLI Technical Manual](Documentation/03-cli.md)
