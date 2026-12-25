# 37. Full-Stack Pascal with mORMot 2 (bv mormot)

BlaiseVue brings **Full-Stack Pascal** capability by uniting the modern reactive web frontend of **BlaiseVue** with the world's fastest native Object Pascal backend framework: **Synopse mORMot 2**.

With this architecture, Pascal developers can write **both frontend components and backend microservices in 100% Pascal**:
- **Frontend**: Reactive Single File Components (`.bv`), transpile to standard JavaScript/WebAssembly via `pas2js`.
- **Backend**: Native compiled x86_64/ARM64 binary using **Free Pascal** and **mORMot 2**, handling tens of thousands of requests per second with sub-millisecond response times, asynchronous REST endpoints, bidirectional WebSockets, and zero external dependencies.

---

## 🏛️ Full-Stack Architecture Overview

```text
┌────────────────────────────────────────────────────────┐
│         BlaiseVue Reactive Frontend (.bv / SPA)        │
│    Built-in $api (REST Client) & $ws (WebSocket Client)│
└──────────────────────────┬─────────────────────────────┘
                           │ HTTP REST (JSON) & WebSocket Frames
                           │ (ws://localhost:8090/blaise-ws)
┌──────────────────────────▼─────────────────────────────┐
│          Synopse mORMot 2 Native Backend Server        │
│    (server-mormot/server.lpr, server-mormot/ServerApp) │
├────────────────────────────────────────────────────────┤
│  [+] Asynchronous Non-blocking HTTP Server Engine      │
│  [+] Real-time WebSocket Protocol (TWebSocketServer)   │
│  [+] Built-in CORS Handler for Seamless Web Dev        │
│  [+] Static SPA Host (dist/) with History Fallback     │
│  [+] Shared Records / DTOs (ServerModels.pas)          │
└────────────────────────────────────────────────────────┘
```

---

## 🛠️ CLI Commands (`bv mormot`)

The BlaiseVue CLI provides end-to-end tooling to scaffold, build, run, and inspect the native mORMot 2 server.

```bash
# 1. Initialize the mORMot 2 backend inside a project (isolated server-mormot/):
bv mormot init

# 2. Multi-Version Management (Upgrade, Switch, List, Clean):
bv mormot versions                      # Lists active, bundled and cached user versions with disk usage
bv mormot upgrade                       # Interactive version picker fetching tags from Synopse GitHub
bv mormot upgrade --tag=v2.2            # Downloads specific tag into ~/.blaisevue/versions/mormot/v2.2
bv mormot use v2.2                      # Configures project to use specific mORMot 2 version
bv mormot use bundled                   # Reverts project to factory bundled version (vendor/mormot2)
bv mormot remove-version                # Interactively choose a cached version to delete (frees disk space)
bv mormot remove-version v2.2 -y        # Deletes specific cached version without prompt

# 3. DEBUG Build Mode (includes debug symbols and diagnostic output):
bv mormot build

# 3. RELEASE Build Mode (maximum compiler optimization -O3, stripped symbols):
bv mormot build --release

# 4. Launch the native server:
bv mormot run                          # Starts on default port 8090 (Debug mode)
bv mormot run --port 8080              # Starts on custom port 8080
bv mormot run --release                # Compiles frontend (bv build --release), backend (-O3) & starts in RELEASE mode
bv mormot run --release --port 8080    # Starts in RELEASE mode on custom port 8080
bv mormot run --fresh                  # Auto-terminates lingering server instances and starts clean
bv mormot kill                         # Two-stage termination and socket verification

# 5. Check running server status and health:
bv mormot status                       # Queries http://localhost:8090/api/status
bv mormot status --port 8080           # Queries custom port

# 6. Package standalone production bundle for deployment:
bv mormot deploy                       # Generates standalone deploy/server-mormot/ directory
bv mormot deploy --zip                 # Generates deploy/server-mormot/ and deploy.zip
bv mormot deploy --zip --port 80       # Customizes startup port in start.bat/start.sh

# 7. Safely remove mORMot 2 backend from project:
bv mormot remove                       # Asks confirmation before deleting server-mormot/
bv mormot remove -y                    # Deletes server-mormot/ without confirmation prompt
```

---

## 🧩 Architectural Flexibility: Frontend-Only & Alternative Backends

While mORMot 2 is the official enterprise default, **BlaiseVue is fully decoupled**:

### 1. Using Only the Frontend (Frontend-Only Mode)
You do not have to use a Pascal backend. If you want to use BlaiseVue purely as a modern reactive frontend:
- Compile your SPA with `bv build` or `bv build --release`.
- Host `dist/` on any static provider (Netlify, Vercel, AWS S3, Cloudflare Pages, Nginx, Apache).
- Connect to your existing REST, GraphQL, or gRPC backend (written in Node.js, Go, Python, C#, Java, etc.) using BlaiseVue's built-in `$api` (`fetch`) or `$ws` (WebSocket) clients.
- If your project has a `server-mormot/` (or legacy `server/`) directory and you want to purge it, run:
  ```bash
  bv mormot remove -y
  ```

### 2. Using the Zephyr DelSafe Backend (`server-zephyr/`, Port `8091`)
For DelSafe-native full-stack services with OWASP security headers, static SPA serving, and WebSockets:
- Scaffold via `bv zephyr init` (or `bv create my-app --backend=zephyr`), run with `bv zephyr run`, deploy with `bv zephyr deploy [--zip]`, or remove cleanly with `bv zephyr remove -y`.
- Runs in isolated `server-zephyr/` so it coexists cleanly with `server-mormot/`.
- See **[59. DelSafe Language Integration & Zephyr Native Backend](59-delsafe-integration-and-zephyr-backend.md)**, the **[Zephyr Documentation Hub](../../vendor/zephyr/doc/README.md)**, and the **[Zephyr 12-Module Course](../../vendor/zephyr/doc/Course/README.md)**.

### 3. Using the Alternative Horse Microframework (`server-horse/`)
If you want a lightweight, Express.js-style Pascal microframework instead of enterprise mORMot 2:
- Install the co-official `blaise-horse` developer tool:
  ```bash
  bv tool install blaise-horse
  ```
- Scaffold the isolated Horse backend:
  ```bash
  bv horse init
  ```
  This creates `server-horse/` (completely isolated from `server-mormot/` and `server-zephyr/`).
- Run and build:
  ```bash
  bv horse run
  bv horse build --release
  ```
- If you later choose to remove it:
  ```bash
  bv horse remove -y
  ```

### 4. Using Serverless Edge (`server-edge/`, WASI `server.wasm`)
For edge functions / Cloudflare Workers / Fastly Compute or `node:wasi` microservices:
- Scaffold via `bv edge init`, compile with `bv edge build` (`ppcrosswasm32 -Twasi` to `dist/edge/server.wasm`, with automatic native FPC fallback), and invoke from your frontend via `$edge`.
- See **[62. Serverless Edge Computing (bv edge / BlaiseEdge)](62-serverless-edge-blaiseedge.md)**.

### Comparing Server-Side Execution Targets

| Backend Option | Language & Compiler | Binary Output | Best Used For |
| :--- | :--- | :--- | :--- |
| **`bv mormot`** (`server-mormot/`) | Object Pascal (`fpc`) | Native server executable | Enterprise monoliths, Delphi/Lazarus teams, complex mORMot 2 ORM/SOA & multi-DB |
| **`bv zephyr`** (`server-zephyr/`) | DelSafe (`delsafec --target=c` or `pascal`) | Native C99 `-O3` / FPC executable | High-throughput APIs, WebSockets, SQLite3/PostgreSQL ORM, JWT/RBAC, jobs, PDF & OpenAPI |
| **`bv horse`** (`server-horse/`) | Object Pascal (`fpc` + `blaise-horse`) | Native server executable | Lightweight Express-style Pascal REST APIs |
| **`bv edge`** (`server-edge/`) | Pure Object Pascal (`ppcrosswasm32` / `fpc`) | `server.wasm` (`wasm32-wasi`) or native fallback | Stateless edge handlers, Cloudflare Workers, Fastly Compute |
| **External Backend** | Node.js, Go, Python, C#, Java, etc. | Any | Integrating an existing API with a BlaiseVue SPA/Mobile/Desktop frontend via `$api`/`$ws` |

---

## 🚀 Standalone Production Deployment (`deploy/server-mormot/`)

When running `bv mormot deploy`, BlaiseVue automates the complete production build pipeline:
1. **Frontend Production Build**: Executes `bv build --release`, generating minified JavaScript with cache-busting hashes in `dist/`.
2. **Backend Native Release Build**: Compiles `server-mormot/server.lpr` with maximum Free Pascal optimizations (`-O3 -Xs`), producing a stripped native binary under 2 MB.
3. **Standalone Folder Assembly**: Assembles `deploy/server-mormot/`:
   - `server.exe` (or `server` on Linux)
   - `dist/` (static SPA files)
   - `start.bat` / `start.sh` (1-click startup scripts)
   - `README.txt`
4. **Zero Server Prerequisites**: The target production server **does not need Node.js, npm, Lazarus, or Free Pascal**. Simply copy `deploy/server-mormot/` or upload `deploy.zip`, extract, and launch!

---

## 📂 Directory Structure (`server-mormot/`)

Scaffolding the backend creates a clean, decoupled directory structure inside your BlaiseVue project *(legacy `server/` folders are still auto-detected)*:

```text
my-project/
├── server-mormot/
│   ├── server.lpi           # Lazarus IDE project file (with mormot2 package dependency)
│   ├── server.lpr           # Console entry point, banner, and CLI parser
│   ├── ServerApp.pas        # HTTP router, WebSocket protocol, static SPA file server
│   ├── ServerModels.pas     # Shared Pascal records and JSON DTOs
│   ├── README.md            # Backend documentation
│   ├── bin/                 # Compiled native server executable (server.exe or server)
│   └── lib/                 # Compiled FPC unit output (.ppu, .o)
├── src/                     # BlaiseVue reactive frontend components
├── dist/                    # Compiled SPA web assets (served automatically by backend)
├── app.cfg                  # BlaiseVue project config
└── package.json             # NPM dependencies & scripts
```

---

## 💻 Developing with Lazarus IDE

The mORMot 2 backend can be opened and developed natively in **Lazarus IDE**:

> [!IMPORTANT]
> **mORMot 2 is pre-bundled with BlaiseVue** inside the embedded `vendor/mormot2/` directory! You do **not** need to download, clone, or install mORMot 2 from external repositories. Using this embedded version guarantees 100% compatibility with BlaiseVue's full-stack architecture, CLI code generation, and WebSocket protocols.

### 📦 Installing the Embedded mORMot 2 Package in Lazarus:

1. Launch **Lazarus IDE**.
2. Go to the menu: **Package -> Open Package File (.lpk)...**
3. Select the package file from the **embedded framework `vendor/` directory**:
   - **Windows**: `<BlaiseVue-Root>\vendor\mormot2\packages\lazarus\mormot2.lpk`
   - **Linux / macOS**: `<BlaiseVue-Root>/vendor/mormot2/packages/lazarus/mormot2.lpk`
   *(From an individual project directory, you can also use `..\vendor\mormot2\packages\lazarus\mormot2.lpk`)*
4. In the package manager window:
   - Click **Compile** to build the units.
   - Click **Use -> Install** (or **Use -> Add to Project** if you prefer not to rebuild the entire Lazarus IDE).
   - If you chose **Install**, Lazarus will prompt to recompile and restart with mORMot 2 registered.
   *(Optional: If you also want the UI design controls, open and compile `vendor\mormot2\packages\lazarus\mormot2ui.lpk`)*

### 🚀 Opening and Running the Server Project:

1. In Lazarus IDE, go to **Project -> Open Project...** and select `server/server.lpi`.
2. Choose your target build mode in **Project -> Project Options -> Build Modes** (`Debug` or `Release`).
3. Press **F9** (Run) to compile and launch the server directly from Lazarus!

> [!TIP]
> The generated `server.lpi` includes pre-configured relative search paths pointing directly to `vendor/mormot2/src/...` (`core`, `net`, `db`, `crypt`, `rest`, `soa`, `orm`, `misc`), allowing immediate compilation even before the package is globally installed in the IDE.

---

## ⚡ High-Performance Features

### 1. Asynchronous REST Endpoints
mORMot 2 delivers industry-leading throughput with tiny memory footprints. Endpoints are dispatched with sub-millisecond overhead:

```pascal
// REST API: GET /api/status
if (Ctxt.Method = 'GET') and (Ctxt.Url = '/api/status') then
begin
  Ctxt.OutContentType := JSON_CONTENT_TYPE;
  Ctxt.OutContent :=
    '{"status":"online"' +
    ',"framework":"BlaiseVue 4.3 Full-Stack"' +
    ',"engine":"Synopse mORMot 2"' +
    ',"port":' + FPort +
    ',"uptimeSeconds":' + IntToStr(SecondsBetween(Now, FStartTime)) +
    ',"requestsServed":' + IntToStr(FRequestCount) +
    ',"activeWebSockets":' + IntToStr(FServer.WebSocketConnections) +
    ',"itemsCount":' + IntToStr(Length(FItems)) + '}';
  Result := HTTP_SUCCESS;
  Exit;
end;
```

### 2. Bidirectional Real-Time WebSockets (`blaise-ws`)
Real-time messaging between Pascal backend services and reactive frontend components:

```pascal
procedure TBlaiseServerApp.BroadcastEvent(const EventName, DataJson: RawUtf8);
var
  Frame: TWebSocketFrame;
begin
  Frame.opcode := focText;
  Frame.payload := '{"event":"' + EventName + '","data":' + DataJson + '}';
  FServer.WebSocketBroadcast(Frame);
end;
```

### 3. Automatic CORS Handling
Pre-flight `OPTIONS` and standard cross-origin headers are configured automatically to allow seamless local development (`http://localhost:5173` talking to `http://localhost:8090`):

```pascal
Ctxt.OutCustomHeaders := 'Access-Control-Allow-Origin: *'#13#10 +
                         'Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With'#13#10 +
                         'Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS';
if Ctxt.Method = 'OPTIONS' then
begin
  Ctxt.OutContent := '';
  Result := HTTP_SUCCESS;
  Exit;
end;
```

### 4. Static SPA Hosting with HTML5 History Fallback
In production, the backend directly serves the compiled BlaiseVue frontend from `../dist/`. Non-file URLs automatically serve `index.html`, enabling client-side SPA routing (`/dashboard`, `/settings`, etc.) without requiring Nginx or Apache:

```pascal
if (FDistPath <> '') and DirectoryExists(FDistPath) then
begin
  LocalFile := FDistPath + DirectorySeparator + Copy(Ctxt.Url, 2, MaxInt);
  if FileExists(LocalFile) and not DirectoryExists(LocalFile) then
    Exit(Ctxt.SetOutFile(LocalFile, False));

  DistIndex := FDistPath + DirectorySeparator + 'index.html';
  if FileExists(DistIndex) then
    Exit(Ctxt.SetOutFile(DistIndex, False));
end;
```

---

## 🌐 Frontend Reactivity: `$api` & `$ws`

BlaiseVue exposes `$api` and `$ws` directly inside all Single File Components and Object Pascal views:

### REST Client (`$api`) API Methods

| Method | Parameters | Description |
|---|---|---|
| `$api.setBaseUrl(Url)` | `Url: string` | Configures the default REST API base URL |
| `$api.setHeader(Key, Value)` | `Key, Value: string` | Adds a default HTTP header to all subsequent requests |
| `$api.setToken(Token)` | `Token: string` | Sets `Authorization: Bearer <token>` |
| `$api.clearToken` | - | Clears the authorization token |
| `$api.get(Endpoint, Callback)` | `Endpoint: string, Callback: TBVApiCallback` | Performs an HTTP GET request |
| `$api.post(Endpoint, Body, Callback)` | `Endpoint: string, Body: string, Callback: TBVApiCallback` | Performs an HTTP POST request |
| `$api.put(Endpoint, Body, Callback)` | `Endpoint: string, Body: string, Callback: TBVApiCallback` | Performs an HTTP PUT request |
| `$api.delete(Endpoint, Callback)` | `Endpoint: string, Callback: TBVApiCallback` | Performs an HTTP DELETE request |

### WebSocket Client (`$ws`) API Methods

| Method | Parameters | Description |
|---|---|---|
| `$ws.connect(Url, Protocol)` | `Url: string, Protocol: string = 'blaise-ws'` | Establishes a WebSocket connection |
| `$ws.send(Message)` | `Message: string` | Sends raw message to server |
| `$ws.emit(EventName, DataJson)` | `EventName, DataJson: string` | Emits structured JSON event `{"event":"...", "data": ...}` |
| `$ws.on(EventName, Handler)` | `EventName: string, Handler: TBVWsEventHandler` | Registers event listener for incoming server broadcasts |
| `$ws.off(EventName)` | `EventName: string` | Removes event listener |
| `$ws.close` | - | Closes active WebSocket connection |
| `$ws.isConnected` | - | Returns boolean indicating live connection status |
| `$ws.status` | - | Returns connection state (`connected`, `connecting`, `closed`) |

---

## 📝 Complete Example: Reactive Component with Backend Sync

```pascal
unit ItemsManager;

interface
uses
  BlaiseVue, BVClient;

type
  TItemsManager = class(TBVComponent)
  public
    function Template: string; override;
    procedure Mounted; override;
    procedure AddNewTask(const Title: string);
  end;

implementation

function TItemsManager.Template: string;
begin
  Result :=
    '<div class="items-card">' +
    '  <h2>Full-Stack Pascal Items (mORMot 2 Sync)</h2>' +
    '  <p>Connection: <strong>{{ $ws.status }}</strong></p>' +
    '  <ul>' +
    '    <li v-for="item in items" :key="item.id">' +
    '      {{ item.title }} - <em>{{ item.category }}</em>' +
    '    </li>' +
    '  </ul>' +
    '</div>';
end;

procedure TItemsManager.Mounted;
begin
  // Configure REST backend URL
  $api.setBaseUrl('http://localhost:8090/api');

  // Load initial dataset from native mORMot 2 server
  $api.get('/items', procedure(Resp: TBVApiResponse)
  begin
    if Resp.ok then
      Data['items'] := Resp.data;
  end);

  // Connect to real-time WebSockets
  $ws.connect('ws://localhost:8090/blaise-ws');

  // Listen for real-time broadcasts
  $ws.on('item_created', procedure(Payload: JSValue)
  begin
    // Re-fetch or update list in real time!
    Mounted;
  end);
end;

procedure TItemsManager.AddNewTask(const Title: string);
begin
  $api.post('/items', '{"title":"' + Title + '","category":"FullStack"}', procedure(Resp: TBVApiResponse)
  begin
    if Resp.ok then
      Emit('item-created', Resp.data);
  end);
end;

end.
```

---

## ⚡ Full-Stack CRUD & ORM Generator (`bv mormot crud`)

With BlaiseVue, developer velocity is multiplied through the **Full-Stack CRUD & ORM Generator**. In a single command, BlaiseVue generates the entire stack: typed Pascal backend contracts, an ultra-fast mORMot 2 REST API service with real-time WebSocket notifications, a reactive Single File Component with data tables and modal dialogs, and route registration in `src/app.bv`.

### 1. Command Syntax & Supported Types

```bash
bv mormot crud <ModelName> [field:type...] [--protected]
```

Pass `--protected` to enforce Bearer JWT authentication (`FAuthService.RequireAuth`, auto-scaffolding `AuthService.pas` if absent) on all generated `/api/<models>` endpoints, and always set `BLAISE_JWT_SECRET` and `BLAISE_CORS_ORIGIN` in production environments (`ServerApp.pas` automatically emits `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, and `Referrer-Policy`). See **[64. Security & Production Hardening Guide](64-security-and-production-hardening.md)**.

| Type Identifier | Pascal Backend Type | JavaScript Frontend Type | Input Element |
|---|---|---|---|
| `string` / `text` | `RawUtf8` | `string` | `<input type="text">` |
| `integer` / `int` / `int64` | `Integer` | `number` | `<input type="number">` |
| `currency` / `double` / `float` | `Double` | `number` | `<input type="number" step="0.01">` |
| `boolean` / `bool` | `Boolean` | `boolean` | `<input type="checkbox">` |
| `date` / `datetime` | `RawUtf8` | `string` | `<input type="date">` |

*(Note: `ID: Integer` and `CreatedAt: RawUtf8` are always automatically created and managed by the engine).*

### 2. Concrete Examples

```bash
# E-Commerce Product Catalog
bv mormot crud Product name:string price:currency stock:integer category:string

# Customer Relationship Management (CRM)
bv mormot crud Customer name:string email:string phone:string active:boolean

# Project Management Tasks
bv mormot crud Task title:string priority:integer done:boolean dueDate:date
```

### 3. What Gets Generated Automatically

1. **`server/ServerModels.pas`**:
   - Declares strongly typed Pascal records `T<Model>` and `T<Model>DynArray`.
   - Formats serializable JSON contracts for seamless mORMot 2 data marshaling.

2. **`server/Crud<ModelName>.pas`**:
   - Implements `TCrud<ModelName>Service` with high-throughput RESTful endpoints:
     - `GET    /api/<models>`: Lists all records serialized in microsecond JSON.
     - `GET    /api/<models>/:id`: Fetches single record by ID.
     - `POST   /api/<models>`: Inserts new record from JSON body and fires `<model>_created` WebSocket broadcast.
     - `PUT    /api/<models>/:id`: Updates existing record and fires `<model>_updated` WebSocket broadcast.
     - `DELETE /api/<models>/:id`: Removes record and fires `<model>_deleted` WebSocket broadcast.
   - Generates 3 initial seed items for immediate testing upon creation.

3. **`server/ServerApp.pas`**:
   - Automatically registers unit in `uses`.
   - Declares and instantiates `FCrud<Model>: TCrud<ModelName>Service;` in `Create`.
   - Links real-time event broadcasting: `FCrud<Model>.OnBroadcast := BroadcastEvent;`.
   - Wires incoming requests in `DoRequest`: `if FCrud<Model>.HandleRequest(Ctxt, CleanUrl, Result) then Exit;`.
   - Safely frees instance in `Destroy`.

4. **`src/views/<ModelName>View.bv`**:
   - Responsive, modern data table with real-time sync indicators.
   - Instant search and filtering across all record fields with zero latency.
   - Add/Edit modal dialog with form inputs styled for the specific field types.
   - Delete confirmation with instant feedback.
   - Real-time WebSocket synchronization (`$ws.on`) updating the view seamlessly across multiple connected browser tabs.

5. **`src/app.bv`**:
   - Registers route in `router: routes:` (e.g. `'/products': 'product-view-page';`).
   - Injects navigation link in top navbar `<div class="nav-links">`.
   - Injects drawer navigation link in `<bv-drawer>`.

---

## 🔐 Enterprise Authentication & Route Guards (`bv mormot auth`)

BlaiseVue includes an enterprise-grade security layer integrating native mORMot 2 server authentication with reactive frontend route guards and the `$auth` global helper.

### 1. Scaffolding with `bv mormot auth`

To generate complete authentication infrastructure in your project, simply run:

```bash
bv mormot auth
```

The CLI executes a 5-step automated workflow:
1. **Server Verification**: Ensures the `server/` directory and mORMot 2 architecture exist.
2. **Models Registration**: Injects `TAuthUser`, `TAuthUserDynArray`, `TUserWithPassword`, and `TUserWithPasswordDynArray` in `server/ServerModels.pas`.
3. **Native Security Engine**: Generates `server/AuthService.pas` featuring salted SHA-256 password hashing and RFC 7519 HMAC-SHA256 JWT generation and validation without external libraries.
4. **Endpoint Wiring**: Wires `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`, and `/api/auth/register` directly into `server/ServerApp.pas` with real-time WebSocket broadcast (`user_logged_in`, `user_registered`).
5. **Frontend View & Routing**: Creates `src/views/LoginView.bv`, registers route `'/login': 'login-view-page'`, and injects dynamic session links in `src/app.bv`.

---

### 2. Pre-Seeded Accounts

Out-of-the-box seed accounts are created for development and testing:

| Role | Email | Password | Permissions |
|---|---|---|---|
| **Admin** | `admin@blaisevue.dev` | `admin123` | Full administrative access, inherits all roles |
| **Manager** | `manager@blaisevue.dev` | `manager123` | Management & moderation access |
| **User** | `user@blaisevue.dev` | `user123` | Standard authenticated user |

---

### 3. Frontend `$auth` Helper API

The reactive `$auth` helper is injected globally into all components and available as `this.$auth` or `$auth`:

```typescript
// Authentication
$auth.login(email, password): Promise<{ success: boolean, token: string, user: TAuthUser }>
$auth.logout(): void

// Reactive State
$auth.isAuthenticated: boolean
$auth.user: { id: number, name: string, email: string, role: string, createdAt: string } | null
$auth.token: string

// Role-Based Access Control (RBAC)
$auth.hasRole('admin' | 'manager' | 'user'): boolean

// Navigation Guard Protection
$auth.initRouterGuard(router): void
```

When a user logs in, the JWT token is automatically synchronized with:
- `localStorage.getItem('bv_auth_token')`
- `$api.setToken(token)` for automatic `Authorization: Bearer <token>` on all future REST calls
- WebSocket connection headers

---

### 4. Route Guards (`requiresAuth`)

Routes can be protected using route metadata:

```pascal
router:
  routes:
    '/dashboard': (component: 'dashboard-page', meta: (requiresAuth: true));
    '/admin': (component: 'admin-page', meta: (requiresAuth: true, roles: ['admin']));
```

When an unauthenticated user attempts to access a protected route, the route guard intercepts the transition, saves the intended path in `$auth.redirectAfterLogin`, and smoothly redirects to `#/login`. Upon successful authentication, the user is automatically redirected back to their intended target!

---

## 📜 Auto-Generated Swagger & OpenAPI 3.0 (`/api/docs` & `bv mormot docs`)

BlaiseVue provides instant, zero-configuration API documentation and interactive testing directly within the mORMot 2 server.

### 1. Scaffolding with `bv mormot docs`

To scaffold or update Swagger documentation in your project, run:

```bash
bv mormot docs
```
*(Alias: `bv mormot swagger`)*

The CLI performs:
1. **Service Generation**: Generates `server/SwaggerService.pas` containing the RFC-compliant OpenAPI 3.0.3 specification and styled Swagger UI explorer.
2. **Server Wiring**: Integrates `TSwaggerService` into `server/ServerApp.pas` to handle `/api/docs` and `/api/openapi.json`.
3. **Frontend Integration**: Adds quick documentation links in `src/app.bv` (navigation bar and drawer).

---

### 2. Live Endpoints

| Endpoint | Content-Type | Description |
|---|---|---|
| `GET /api/docs` | `text/html` | Embedded interactive Swagger UI explorer |
| `GET /api/openapi.json` | `application/json` | OpenAPI 3.0.3 machine-readable specification |
| `GET /api/docs/swagger.json` | `application/json` | Alias for OpenAPI 3.0.3 specification |

---

### 3. Interactive Testing in Browser

Visiting `http://localhost:8090/api/docs`:
- **Interactive UI**: Fully functional Swagger UI bundle pre-configured to point to `/api/openapi.json`.
- **JWT Authorization**: Click the **Authorize 🔓** button in the top right, enter your Bearer token (generated from `/api/auth/login`), and execute protected calls like `GET /api/auth/me` with a single click.
- **One-Click "Try it out"**: Execute real `GET`, `POST`, `PUT`, and `DELETE` requests directly against the running native server without needing Postman, Insomnia, or external tools.
- **Persistence**: Token authorization persists across page refreshes during your development session.

---

## 🐳 Cloud-Native Micro-Containers (`bv mormot docker`)

BlaiseVue provides first-class support for containerized cloud deployment with zero runtime bloat. The CLI command `bv mormot docker` generates production-hardened container infrastructure optimized specifically for mORMot 2 and BlaiseVue apps.

### 1. Scaffolding with `bv mormot docker`

To scaffold containerization files in your project, run:

```bash
bv mormot docker
```
*(Alias: `bv mormot container`)*

The CLI performs:
1. **Docker Environment Detection**: Checks if `docker` is available in PATH via `HasCommand('docker')`. If Docker CLI is absent, it does not fail—it gracefully creates all required files and outputs an educational guide for cloud deployment.
2. **Multi-Stage `Dockerfile`**: Generates a high-performance, two-stage Docker build:
   - **Stage 1 (Builder)**: `debian:bookworm-slim` with Free Pascal Compiler (`fpc`), compiling a stripped, static 64-bit Linux binary (`fpc -O3 -Xs -XX`).
   - **Stage 2 (Runtime)**: `alpine:3.20` containing only libc compatibility (`gcompat`, `libgcc`), CA certificates, and curl for healthchecks.
   - **Security**: Creates a non-root system user and group (`blaise:blaise`, UID 1001).
   - **Healthcheck**: Configures native health monitoring hitting `http://localhost:8090/api/status` every 30 seconds.
   - **Total Image Size**: Under **20 MB** (compare to 800MB–1.2GB for typical Node.js/Python containers).
3. **`docker-compose.yml`**: Generates ready-to-run container orchestration with port mapping `8090:8090`, restart policy `unless-stopped`, and healthcheck integration.
4. **`.dockerignore`**: Pre-configures exclusion rules for local Windows/macOS binaries (`*.exe`, `*.o`, `*.ppu`), `node_modules/`, and git history to ensure lean and rapid builds.

---

### 2. Optional Build Flag (`--build`)

If Docker is installed on the host machine, you can automatically build the image in one step:

```bash
bv mormot docker --build
```

---

### 3. Container Commands Reference

Once generated, run your containerized stack with standard Docker commands:

```bash
# Start container in background
docker compose up -d

# Check health status
docker compose ps

# View real-time logs
docker compose logs -f

# Stop container
docker compose down
```

---

## ⚡ Node-Free Dynamic Server-Side Rendering (`bv mormot ssr`)

BlaiseVue delivers **Dynamic Server-Side Rendering inside the native mORMot 2 binary** without requiring Node.js or headless browsers on the server. When crawlers or browsers request dynamic URLs directly, mORMot renders full HTML with SEO metadata, injects `window.__BV_SSR_DATA__`, and lets Pas2JS hydrate zero-flicker on arrival.

### 1. Generating the SSR Route Manifest

Every `bv build` automatically generates `dist/ssr-manifest.json` from `src/app.bv` routes. You can also regenerate and inspect the active SSR routes at any time:

```bash
bv mormot ssr
```

This emits `dist/ssr-manifest.json` mapping static and dynamic paths so `TBlaiseSsrEngine` can match both declarative manifest routes and live Pascal data providers.

### 2. Native Pascal Route Engine (`SsrRenderer.pas`)

Each mORMot backend project (`server-mormot/SsrRenderer.pas`) embeds `TBlaiseSsrEngine`, which intercepts incoming `GET` routes before the static SPA fallback:

- **Parameterized & Wildcard Patterns**: Supports exact paths (`/`), named segments (`/products/:id`, `/orders/:id`, `/blog/:slug`), and catch-all wildcards (`*wildcard`).
- **Dynamic Data Providers (`TSsrDataProvider`)**: Register Pascal callbacks via `FSsrEngine.RegisterRoute` to query live ORM/CRUD data (`FCrudProduct.GetByIdJson`, `FCrudCustomer.GetByIdJson`, etc.) and return semantic HTTP codes (`200 OK` or `404 Not Found` HTML).
- **SEO & OpenGraph Injection**: Automatically populates `<title>`, `<meta name="description">`, `og:title`, `og:description`, `og:type`, `og:url`, and `<link rel="canonical">`.
- **XSS-Safe Escaping**: Uses `SsrHtmlEncode`, `SsrJsonEscape`, and `SsrSafeJsonForScript` (`<` → `\u003c`, `>` → `\u003e`) to prevent HTML or inline `<script>` breakout inside `window.__BV_SSR_DATA__`.
- **Microsecond Telemetry**: Attaches `X-BlaiseVue-SSR: hit` and `X-BlaiseVue-SSR-Time-Us` headers and exposes live metrics at `GET /api/ssr/status`.

### 3. Zero-Flicker Pas2JS Hydration

The server marks `<div id="app" data-bv-ssr="true" data-bv-ssr-route="...">` and injects `<script id="__BV_SSR_STATE__">window.__BV_SSR_DATA__=...;</script>` ahead of `main.js`. When `TBlaiseVue.Create` boots on the client:

- It detects `data-bv-ssr="true"`, marks `data-bv-hydrated="true"` and `window.__BV_CORE__.ssrHydrated = true`, and engages reactive hydration.
- It binds `window.__BV_SSR_DATA__` automatically to reactive `App.Data.FData['$ssr']` (and exposes `TBlaiseVue.GetSsrData` for components and views).

---
## 🎯 Summary

BlaiseVue delivers on the complete vision of **Full-Stack Pascal**:
- **One language**: Pascal on the client, Pascal on the server.
- **Ultra-lean**: No bulky runtimes or container layers needed.
- **Blazing speed**: Free Pascal native machine code on the server, high-performance reactive JavaScript/WebAssembly in the browser.
- **Enterprise-ready**: mORMot 2 proven asynchronous architecture, battle-tested in mission-critical environments.
