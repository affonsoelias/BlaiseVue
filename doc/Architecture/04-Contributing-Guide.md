# 🛡️ Contributing to BlaiseVue
**Engineering Standards, Git Workflow, and Test Specifications**

We are thrilled that you want to contribute to **BlaiseVue**! Contributing to this repository means helping build a modern, high-performance, and type-safe future for Object Pascal across the Web, Desktop, and Mobile.

---

## 1. Git Workflow & Release Channels

BlaiseVue uses a single **`main`** integration branch paired with short-lived topic branches (`feat/*`, `fix/*`, `docs/*`) and dual CLI update channels defined in [`VERSIONING.md`](../../VERSIONING.md):

```mermaid
gitGraph
    commit id: "v0.1.0 Stable Tag"
    branch feat/blaise-edge
    checkout feat/blaise-edge
    commit id: "Implement feature + SDK tests"
    commit id: "Pass bv test --sdk & cli_smoke"
    checkout main
    merge feat/blaise-edge id: "Merge PR into main (nightly channel)"
    commit id: "Release Tag v0.1.x (stable channel)"
```

### Branch & Release Rules:
- **`main`**: Active single integration branch. Rolling **`nightly`** channel builds track `main`.
- **Release Tags (`v*.*.*`)**: Tagged from `main` following SemVer 2.0.0 (`stable` channel).
- **Feature / Fix Branches (`feat/<name>`, `fix/<name>`)**: Branch directly off `main` and merge back via tested Pull Requests.
- **Changelogs**: Record notable changes under `## [Unreleased]` in the root [`CHANGELOG.md`](../../CHANGELOG.md) as well as any affected [`packages/core/*`](../../packages/core) or [`packages/tools/*`](../../packages/tools) `CHANGELOG.md`.

---

## 2. Setting Up the Development Toolchain

### Prerequisites:
- **Free Pascal Compiler (FPC)**: Version 3.2.2 or later (for building the CLI).
- **Pas2JS**: Version 2.2.0 or later (transpilation engine).
- **Node.js**: Version 18+ (used by the test harness and mobile Capacitor tooling).

### Building the CLI from Source:
Whenever you modify compiler logic in `bin/` or `core/`:
```bash
# Compile the bv CLI binary with level 3 optimizations
fpc bin/bv.pas -FEbin -O3
```

---

## 3. Object Pascal Coding Conventions

To ensure the codebase remains clean, maintainable, and readable across global enterprise teams:

### Naming Conventions:
- **Classes and Types**: `PascalCase` with prefix `T` (e.g., `TBVComponent`, `TBVDataSet`, `TBVProxy`).
- **Interfaces**: `PascalCase` with prefix `I` (e.g., `IInvokable`, `IBVObservable`).
- **Private Fields**: `PascalCase` with prefix `F` (e.g., `FActiveEffect`, `FDeltaLog`).
- **Parameters and Locals**: `camelCase` or `PascalCase` with prefix `A` for parameters (e.g., `AOwner`, `recordIndex`).
- **Constants**: `PascalCase` or uppercase with underscores (e.g., `MAX_RECURSION_DEPTH`).

### Architectural Rules:
- **Strong Typing**: Avoid overuse of untyped `JSValue`. Use specific Pascal types (`String`, `Integer`, `Double`, `TJSArray`, `TJSElement`) whenever possible.
- **English Only**: All source code, comments, test names, commit messages, and documentation must be written in clear English.
- **Zero Memory Leaks**: Ensure every dynamic subscription, event listener, or timer created during a component's lifecycle is cleanly detached in `BeforeDestroy` or `Destroy`.

---

## 4. BlaiseUI Component Guidelines

When introducing new components to `BlaiseUI`:
1. **Web / Desktop Components**:
   - Must use standard **Bootstrap 5** classes (`btn`, `card`, `form-check-input`, `dropdown-menu`).
   - Must provide customizable properties (`Variant`, `Size`, `Disabled`).
   - Must emit standard Pascal events (`OnClick`, `OnChange`).
2. **Mobile Components**:
   - Must integrate with **Ionic 8** custom elements (`ion-page`, `ion-item`, `ion-toggle`).
   - Must support touch gestures, haptic feedback hooks, and mobile safe-area insets.
3. **Accessibility (WCAG 2.1 AA)**:
   - Form inputs and interactive controls must expose proper `role`, `aria-label`, and `tabindex` attributes.
   - Keyboard navigation (`Enter`, `Space`, `Tab`, `Escape`) must be fully functional.

---

## 5. Automated Testing Standards

BlaiseVue enforces a **100% test pass requirement**. No Pull Request will be merged if any automated test fails.

The framework currently runs **66 test suites containing 357 automated tests**:

### Running Tests:
```bash
# Inside a user project (runs tests/**/*.test.pas via Vitest and tests/**/*.test.dels natively)
bv test

# Inside the BlaiseVue SDK repository root (runs SDK suites under tests/)
bv test --sdk
bv test --sdk sfc
bv test --sdk compile_fail

# Run End-to-End (E2E) browser verification
bv test e2e
```

### SDK Test Hierarchy (`tests/` at SDK Root):
Framework-level regression suites are organized at the repository root (separate from `demo-app/`):
- `tests/core/` — reactivity, direct DOM, virtual DOM, components
- `tests/state/` — stores, FSM, validation, forms, datasets
- `tests/routing_i18n/` — router v2, middleware, i18n, themes
- `tests/sfc_compiler/` — SFC parser, `<script lang="delsafe">`, member bodies, template checker
- `tests/fullstack/` — mORMot RPC, dataset sync, swagger, lib packager
- `tests/platforms/` — Capacitor mobile, WebUI desktop, Docker
- `tests/compile_fail/` — expected compile-time error suites (`bad_delsafe_type.bv`, `bad_template_binding.bv`)

### Adding a New Test Suite:
Use the CLI inside a project to scaffold a new test:
```bash
bv g t TestFeatureName
bv g t FeatureCheck --delsafe
```
This generates a test unit in `tests/` utilizing `TBVTestContext`:

```pascal
unit Test_FeatureName;

{$mode objfpc}{$H+}

interface

uses
  SysUtils, Classes, BVTestFramework, BVReactivity;

type
  TTestFeature = class(TBVTestCase)
  published
    procedure TestReactivityTrigger;
    procedure TestDOMPatching;
  end;

implementation

procedure TTestFeature.TestReactivityTrigger;
var
  Data: JSValue;
begin
  // Arrange & Act
  Data := CreateReactiveState;
  // Assert
  AssertTrue('State should notify subscriber', WasNotified);
end;

initialization
  RegisterTest(TTestFeature);
end.
```

---

## 6. Pull Request (PR) Checklist

Before submitting a Pull Request to `main`:
- [ ] Working branch was created from the latest `main`.
- [ ] CLI compiled cleanly with `./build.ps1` (or `fpc -FEbin bin/bv.pas`).
- [ ] Automated suites pass (`bv test --sdk`, `node tests/cli/cli_smoke.mjs`).
- [ ] New features or bug fixes have dedicated unit tests in `tests/`.
- [ ] Root [`CHANGELOG.md`](../../CHANGELOG.md) and relevant package changelogs updated under `[Unreleased]`.
- [ ] Relevant documentation updated in `doc/Documentation/` or `doc/Architecture/`.
- [ ] Commit messages follow the conventional format:
  - `feat: add BVSlider component to BlaiseUI`
  - `fix: prevent effect cycle in TBVDataSet LiveBindings`
  - `docs: update architecture overview for v0.1.0`

---

🛡️ **"In Pascal we trust. Let's build something great together."** ✨🏆🌍
