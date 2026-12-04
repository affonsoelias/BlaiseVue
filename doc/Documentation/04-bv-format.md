# 4. .bv Format (Single File Component)

The `.bv` file is the SFC format for BlaiseVue, inspired by Vue.js's `.vue` files. It combines template, logic, and style in a single file.

## Structure

```html
<template>
  <!-- Component HTML -->
</template>

<script uses="MyCustomUnit, uNpm_Dayjs">
  <!-- Pascal or DelSafe Logic -->
</script>

<style scoped>
  /* Component-isolated CSS (or plain <style> for global CSS) */
</style>
```

## `<template>` Section

Contains the component's HTML. It supports:

- **Interpolation:** `{{ variable }}`
- **Two-way binding:** `<input b-model="field">`
- **Events:** `<button @click="method">`
- **Attr binding:** `<div :class="className">`
- **Components:** `<my-component></my-component>`
- **Router view:** `<router-view></router-view>`

```html
<template>
  <div>
    <h1>{{ title }}</h1>
    <input type="text" b-model="name">
    <p>Hello, {{ name }}!</p>
    <button @click="greet">Click</button>
    <my-component></my-component>
  </div>
</template>
```

## `<script>` Section

Contains the component's logic in a declarative format.

### `uses` Attribute (Optional)

Imports additional **Custom Pascal Units**, **DelSafe modules**, or **generated npm bindings** (`uNpm_*`) that are not part of the core runtime:
```html
<script uses="MyBusinessLogic, DataModels, uNpm_Dayjs">
```

> [!NOTE]
> **Automatic Units**: BlaiseVue automatically links core units (`JS`, `Web`, `SysUtils`, `BVComponents`, `BVReactivity`) and detects optional framework modules (`BVStore`, `BVFSM`, `BVDataSet`, `BVRpc`, `BVPwa`, `BVFederation`, `BVEdge`, `BVWasm`, `BVRouting`, etc.) only when your code uses them. You only need `uses` for your own `.pas` services, `.dels` modules, or `uNpm_*` bindings.

### `<script lang="delsafe">` (Optional DelSafe Mode)

BlaiseVue SFCs also support writing component methods and computed helpers in **DelSafe** (`<script lang="delsafe">` or `<script lang="delsafe" uses="pricing, uFormatters">`):

```html
<script lang="delsafe" uses="pricing, uFormatters">
  data:
    unitPrice: double = 49.90;
    qty: integer = 3;

  methods:
    function computeTotal(p: Float64; q: Int32) return Float64 is
    begin
      return pricing.calculateTotal(p, q);
    end computeTotal;
</script>
```

- References in `uses="..."` automatically import `.dels` modules from `src/services/` (or configured `paths.delsafe`) and generate typed wrappers for Object Pascal `.pas` services.
- See **[59. DelSafe Language Integration & Zephyr Native Backend](59-delsafe-integration-and-zephyr-backend.md)** for complete details.

### `props:` Sub-section (Inputs from Parent)

Declares read-only inputs passed into the component as HTML attributes (`title="Hi"` or `:count="5"`):

```pascal
props:
  label: string = 'Save';
  count: integer = 0;
  showCount: boolean = false;
```

### `data:` Sub-section (Local Reactive State)

Defines reactive state owned by each component instance. Format: `name: type = defaultValue;`

```pascal
data:
  name: string = 'World';
  counter: integer = 0;
  price: double = 19.90;
  active: boolean = True;
```

**Supported types:** `string`, `integer`, `double` / `real`, `boolean`, arrays, and `TJSObject`.

### `computed:` Sub-section (Cached Derived Values)

Declares read-only Pascal functions whose return value is cached automatically until the reactive fields they read change:

```pascal
computed:
  function badgeText: string;
  begin
    Result := this.label + ' (' + IntToStr(this.count) + ')';
  end;
```

### `methods:` Sub-section

Defines event handlers and actions (`procedure` or `function`). You can access reactive fields directly via typed `this.fieldName` (or dynamic `this['fieldName']`):

```pascal
methods:
  procedure greet;
  begin
    window.alert('Hello!');
  end;

  procedure increment;
  begin
    this.counter := this.counter + 1;
  end;
```

### `watch:` & Lifecycle Hooks (`created:`, `mounted:`, `updated:`)

Run side effects when a reactive field changes or when the component mounts/updates:

```pascal
mounted:
  begin
    console.log('Component mounted with counter =', this.count);
  end;
```

> **Note:** BlaiseVue exposes global objects like `window`, `document`, and `console` via the `Web` unit, allowing native use without `asm`.

### `router:` Sub-section

Defines SPA routes (used in `app.bv`):

```
router:
  routes:
    '/': 'home-page';
    '/about': 'about-page';
    '/user/:id': 'user-profile-page';
```

## CSS Styling (Global vs Scoped Styles)

Every `.bv` file can contain `<style>`, `<style scoped>`, or even both at the same time:

| Tag | Scope | When to use |
| :--- | :--- | :--- |
| `<style scoped>` | **Only this component** | Default choice for component UI — `.btn` in Component A never overwrites `.btn` in Component B. |
| `<style>` | **Global across the whole app** | Shared typography, body/page layout rules, CSS variables, or animations shared everywhere. |
| `styles/<lib>.css` *(only in `--lib` projects)* | **Global library stylesheet** | Global theme tokens/resets and standalone CSS exported to external npm/HTML consumers (`"style"` in `package.json`). |

### How `<style scoped>` Works
During compilation, BlaiseVue generates a unique scope attribute per component file (for example `data-v-a1b2c3d4`), adds it to the HTML tags in `<template>`, and rewrites CSS selectors in `<style scoped>` automatically:

```html
<!-- Compiled HTML gets a unique attribute per component -->
<button class="btn" data-v-a1b2c3d4>Save</button>

<!-- Compiled CSS targets only elements with that attribute -->
.btn[data-v-a1b2c3d4] { background: #2563eb; color: #ffffff; }
.btn[data-v-a1b2c3d4]:hover { background: #1d4ed8; }
```

- `@media (...) { ... }`, `@supports`, `@layer`, and `@container` rules have their inner selectors scoped automatically.
- `@keyframes` and `@font-face` rules are preserved intact.
- Use `:deep(.child-selector)` (or `::v-deep(.child-selector)`) inside `<style scoped>` when a parent component intentionally needs to style inner elements of a child component (for example, `.card :deep(.child-title)` → `.card[data-v-xxx] .child-title`).
- You do **not** need pure `unit uMyComp; ...` wrappers inside `<script>`: BlaiseVue expects the declarative sections shown above directly inside `.bv` files.

## Full Example

```html
<template>
  <div class="card">
    <h2>{{ title }}</h2>
    <input type="text" b-model="message">
    <p>You typed: {{ message }}</p>
    <button class="btn" @click="clear">Clear</button>
  </div>
</template>

<script>
  data:
    title: string = 'My Component';
    message: string = '';

  methods:
    procedure clear;
    begin
      this.message := '';
    end;
</script>

<style scoped>
  .card { border: 1px solid #ddd; padding: 20px; border-radius: 8px; }
  .btn { background: #2563eb; color: #fff; border: none; padding: 6px 12px; border-radius: 6px; }
</style>
```
