unit BVFederation;

{
  BVFederation - Micro-Frontends & Dynamic Module Federation
  ------------------------------------------------------------------
  Provides runtime dynamic remote container registration, script loading
  with in-flight deduplication, lazy route helpers (RemoteComponent),
  declarative <bv-remote> mounting, shared BlaiseX store interoperability,
  and hot-reload style cleanup without inflating non-federated bundles.
}

{$mode objfpc}

interface

uses JS, Web, SysUtils, BVComponents, BVReactivity, BVStore, BVFSM;

type
  { TBVFederation: Micro-Frontend Host & Remote Orchestrator }
  TBVFederation = class
  public
    class procedure RegisterRemoteModule(const AName, AEntryUrl: string; AOptions: JSValue = nil);
    class procedure UnregisterRemoteModule(const AName: string);
    class procedure RegisterRemoteContainer(const AName: string; AContainer: JSValue);
    class function LoadRemoteModule(const AName: string; AForceReload: Boolean = False): JSValue;
    class function ReloadRemoteModule(const AName: string): JSValue;
    class function RemoteComponent(const ARemoteName, AExposedName: string; const AFallbackHtml: string = ''): JSValue;
    class function IsRemoteLoaded(const AName: string): Boolean;
    class function GetRegisteredRemotes: TJSArray;
  end;

procedure RegisterRemoteModule(const AName, AEntryUrl: string; AOptions: JSValue = nil);
procedure UnregisterRemoteModule(const AName: string);
procedure RegisterRemoteContainer(const AName: string; AContainer: JSValue);
function LoadRemoteModule(const AName: string; AForceReload: Boolean = False): JSValue;
function ReloadRemoteModule(const AName: string): JSValue;
function RemoteComponent(const ARemoteName, AExposedName: string; const AFallbackHtml: string = ''): JSValue;
function IsRemoteLoaded(const AName: string): Boolean;
procedure _MFSharedKernelKeepAlive;

implementation

class procedure TBVFederation.RegisterRemoteModule(const AName, AEntryUrl: string; AOptions: JSValue);
begin
  asm
    var f = window.__BV_CORE__ && window.__BV_CORE__.federation;
    if (f) f.registerRemoteModule(AName, AEntryUrl, AOptions);
  end;
end;

class procedure TBVFederation.UnregisterRemoteModule(const AName: string);
begin
  asm
    var f = window.__BV_CORE__ && window.__BV_CORE__.federation;
    if (f) f.unregisterRemoteModule(AName);
  end;
end;

class procedure TBVFederation.RegisterRemoteContainer(const AName: string; AContainer: JSValue);
begin
  asm
    var f = window.__BV_CORE__ && window.__BV_CORE__.federation;
    if (f) f.registerRemoteContainer(AName, AContainer);
  end;
end;

class function TBVFederation.LoadRemoteModule(const AName: string; AForceReload: Boolean): JSValue;
var
  ResVal: JSValue;
begin
  asm
    var f = window.__BV_CORE__ && window.__BV_CORE__.federation;
    ResVal = f ? f.loadRemoteModule(AName, AForceReload) : Promise.reject(new Error('Federation bridge unavailable'));
  end;
  Result := ResVal;
end;

class function TBVFederation.ReloadRemoteModule(const AName: string): JSValue;
var
  ResVal: JSValue;
begin
  asm
    var f = window.__BV_CORE__ && window.__BV_CORE__.federation;
    ResVal = f ? f.reloadRemoteModule(AName) : Promise.reject(new Error('Federation bridge unavailable'));
  end;
  Result := ResVal;
end;

class function TBVFederation.RemoteComponent(const ARemoteName, AExposedName: string; const AFallbackHtml: string): JSValue;
var
  ResVal: JSValue;
begin
  asm
    var f = window.__BV_CORE__ && window.__BV_CORE__.federation;
    ResVal = f ? f.remoteComponent(ARemoteName, AExposedName, AFallbackHtml) : null;
  end;
  Result := ResVal;
end;

class function TBVFederation.IsRemoteLoaded(const AName: string): Boolean;
var
  ResVal: JSValue;
begin
  asm
    var f = window.__BV_CORE__ && window.__BV_CORE__.federation;
    ResVal = f ? f.isRemoteLoaded(AName) : false;
  end;
  Result := Boolean(ResVal);
end;

class function TBVFederation.GetRegisteredRemotes: TJSArray;
var
  ResVal: JSValue;
begin
  asm
    var f = window.__BV_CORE__ && window.__BV_CORE__.federation;
    ResVal = f ? f.getRegisteredRemotes() : [];
  end;
  Result := TJSArray(ResVal);
end;

procedure RegisterRemoteModule(const AName, AEntryUrl: string; AOptions: JSValue);
begin
  TBVFederation.RegisterRemoteModule(AName, AEntryUrl, AOptions);
end;

procedure UnregisterRemoteModule(const AName: string);
begin
  TBVFederation.UnregisterRemoteModule(AName);
end;

procedure RegisterRemoteContainer(const AName: string; AContainer: JSValue);
begin
  TBVFederation.RegisterRemoteContainer(AName, AContainer);
end;

function LoadRemoteModule(const AName: string; AForceReload: Boolean): JSValue;
begin
  Result := TBVFederation.LoadRemoteModule(AName, AForceReload);
end;

function ReloadRemoteModule(const AName: string): JSValue;
begin
  Result := TBVFederation.ReloadRemoteModule(AName);
end;

function RemoteComponent(const ARemoteName, AExposedName: string; const AFallbackHtml: string): JSValue;
begin
  Result := TBVFederation.RemoteComponent(ARemoteName, AExposedName, AFallbackHtml);
end;

function IsRemoteLoaded(const AName: string): Boolean;
begin
  Result := TBVFederation.IsRemoteLoaded(AName);
end;

{ Retains shared BlaiseX Store & FSM symbols in Host bundles so federated remotes can share Host's pas.BVStore/BVFSM without WPO pruning mismatches. }
procedure _MFSharedKernelKeepAlive;
var
  s: TBVStore;
  sl: TBVStoreSlice;
  m: TBVStateMachine;
begin
  s := GetStore;
  sl := GetStore('');
  sl := DefineStore('', TJSObject.new);
  sl.Mutation('', nil);
  sl.Action('', nil);
  sl.Getter('', nil);
  sl.AttachMachine('', nil);
  sl.Commit('', nil);
  sl.Dispatch('', nil);
  sl.Get('');
  m := sl.FSM('');
  sl.Undo;
  sl.Redo;
  sl.Patch(nil);
  sl.Reset;
  m := TBVStateMachine.Create('');
  m.Initial('');
  m.State('').On('', '');
  m.Send('');
  m.Can('');
  m.Matches('');
  m.Reset;
  RegisterRemoteModule('', '');
  UnregisterRemoteModule('');
  RegisterRemoteContainer('', nil);
  LoadRemoteModule('');
  ReloadRemoteModule('');
  RemoteComponent('', '', '');
  if IsRemoteLoaded('') then;
  if TBVFederation.GetRegisteredRemotes = nil then;
  if s = nil then;
end;

initialization
  if JS.isObject(window) then
  begin
    if TJSObject(window)['__BV_CORE__'] = nil then
      TJSObject(window)['__BV_CORE__'] := TJSObject.new;
    TJSObject(TJSObject(window)['__BV_CORE__'])['_mfKeepAlive'] := @_MFSharedKernelKeepAlive;
  end;
  asm
    if (typeof window !== 'undefined') {
      if (!window.__BV_CORE__) window.__BV_CORE__ = {};
      if (!window.__BV_MF_REMOTES__) window.__BV_MF_REMOTES__ = {};
      var bv = window.__BV_CORE__;

      if (!bv.federation) {
        var registry = {};
        var inFlight = {};

        function cleanupRemoteDom(name) {
          if (typeof document === 'undefined') return;
          var oldScript = document.querySelector('script[data-bv-mf-script="' + name + '"]');
          if (oldScript && oldScript.parentNode) oldScript.parentNode.removeChild(oldScript);
          var existing = window.__BV_MF_REMOTES__[name];
          if (existing && typeof existing.unmountStyles === 'function') {
            try { existing.unmountStyles(); } catch (e) {}
          }
          var styleNodes = document.querySelectorAll('style[data-bv-mf-remote="' + name + '"]');
          Array.prototype.forEach.call(styleNodes, function(st) {
            if (st.parentNode) st.parentNode.removeChild(st);
          });
        }

        function resolveContainerComponent(container, remoteName, exposedName) {
          if (!container) return Promise.reject(new Error('Remote container "' + remoteName + '" is empty'));
          var raw = null;
          if (typeof container.get === 'function') {
            raw = container.get(exposedName);
          } else if (container.exposes && container.exposes[exposedName]) {
            var tagKey = String(container.exposes[exposedName]).toLowerCase();
            raw = (bv.components && bv.components[tagKey]) ? bv.components[tagKey] : tagKey;
          }
          return Promise.resolve(raw).then(function(resolved) {
            var comp = (resolved && resolved.default) ? resolved.default : resolved;
            if (typeof comp === 'string') {
              var regComp = bv.components ? bv.components[comp.toLowerCase()] : null;
              if (regComp && typeof regComp === 'object') {
                if (!regComp.name) regComp.name = comp;
                return regComp;
              }
              return comp;
            }
            if (comp && typeof comp === 'object') {
              if (!comp.name) {
                var mappedTag = (container.exposes && container.exposes[exposedName])
                  ? String(container.exposes[exposedName])
                  : (remoteName + '-' + exposedName).toLowerCase().replace(/[^a-z0-9-]/g, '-');
                comp.name = mappedTag;
              }
              if (!bv.components) bv.components = {};
              bv.components[comp.name.toLowerCase()] = comp;
              return comp;
            }
            throw new Error('Exposed component "' + exposedName + '" not found in remote "' + remoteName + '"');
          });
        }

        var fedBridge = {
          registerRemoteModule: function(name, entryUrl, opts) {
            if (!name) return;
            registry[name] = Object.assign({
              name: name,
              entry: entryUrl || '',
              loaded: !!window.__BV_MF_REMOTES__[name],
              timeoutMs: 15000
            }, opts || {});
          },

          unregisterRemoteModule: function(name) {
            if (!name) return;
            cleanupRemoteDom(name);
            delete registry[name];
            delete inFlight[name];
            delete window.__BV_MF_REMOTES__[name];
          },

          registerRemoteContainer: function(name, container) {
            if (!name || !container) return;
            window.__BV_MF_REMOTES__[name] = container;
            if (!registry[name]) {
              registry[name] = { name: name, entry: '', loaded: true };
            } else {
              registry[name].loaded = true;
            }
          },

          isRemoteLoaded: function(name) {
            return !!(window.__BV_MF_REMOTES__ && window.__BV_MF_REMOTES__[name]);
          },

          getRegisteredRemotes: function() {
            return Object.keys(registry).map(function(k) {
              var item = registry[k];
              return {
                name: item.name,
                entry: item.entry,
                loaded: !!window.__BV_MF_REMOTES__[k]
              };
            });
          },

          loadRemoteModule: function(name, forceReload) {
            if (!name) return Promise.reject(new Error('Remote module name is required'));
            if (!forceReload && window.__BV_MF_REMOTES__ && window.__BV_MF_REMOTES__[name]) {
              return Promise.resolve(window.__BV_MF_REMOTES__[name]);
            }
            if (!forceReload && inFlight[name]) {
              return inFlight[name];
            }

            var meta = registry[name];
            if (!meta || !meta.entry) {
              return Promise.reject(new Error('Remote module "' + name + '" is not registered'));
            }
            if (typeof document === 'undefined') {
              return Promise.reject(new Error('DOM unavailable to load remote "' + name + '"'));
            }

            var promise = new Promise(function(resolve, reject) {
              if (forceReload) cleanupRemoteDom(name);

              var url = meta.entry;
              if (forceReload) {
                url += (url.indexOf('?') === -1 ? '?' : '&') + 'v=' + Date.now();
              }

              var script = document.createElement('script');
              script.src = url;
              script.async = true;
              script.setAttribute('data-bv-mf-script', name);

              var settled = false;
              var timeoutMs = meta.timeoutMs || 15000;
              var timer = timeoutMs > 0 ? setTimeout(function() {
                if (settled) return;
                settled = true;
                delete inFlight[name];
                reject(new Error('Timed out loading remote module "' + name + '" from ' + meta.entry));
              }, timeoutMs) : null;

              script.onload = function() {
                if (settled) return;
                settled = true;
                if (timer) clearTimeout(timer);
                delete inFlight[name];
                var container = window.__BV_MF_REMOTES__ ? window.__BV_MF_REMOTES__[name] : null;
                if (container) {
                  meta.loaded = true;
                  resolve(container);
                } else {
                  reject(new Error('Remote entry "' + meta.entry + '" loaded without registering container "' + name + '"'));
                }
              };

              script.onerror = function() {
                if (settled) return;
                settled = true;
                if (timer) clearTimeout(timer);
                delete inFlight[name];
                reject(new Error('Failed to load remote script "' + meta.entry + '" for "' + name + '"'));
              };

              document.head.appendChild(script);
            });

            inFlight[name] = promise;
            return promise;
          },

          reloadRemoteModule: function(name) {
            return fedBridge.loadRemoteModule(name, true);
          },

          remoteComponent: function(remoteName, exposedName, fallbackHtml) {
            return function() {
              return fedBridge.loadRemoteModule(remoteName, false).then(function(container) {
                return resolveContainerComponent(container, remoteName, exposedName);
              }).catch(function(err) {
                if (fallbackHtml) {
                  return {
                    name: ('bv-mf-fallback-' + remoteName + '-' + exposedName).toLowerCase(),
                    template: '<div class="bv-remote-fallback">' + fallbackHtml + '</div>'
                  };
                }
                throw err;
              });
            };
          }
        };

        bv.federation = fedBridge;
        window.$mf = fedBridge;
      }
    }
  end;

  RegisterComponent('bv-remote', nil);
  asm
    if (window.__BV_CORE__ && window.__BV_CORE__.components) {
      window.__BV_CORE__.components['bv-remote'] = {
        name: 'bv-remote',
        props: ['module', 'component', 'fallback'],
        template: '<div class="bv-remote-host" data-bv-remote-host="true"></div>',
        mounted: function(ctx) {
          var self = ctx || this;
          var hostEl = self.$el;
          if (!hostEl) return;
          var modName = self.module || '';
          var compName = self.component || '';
          var fallbackMsg = self.fallback || '';
          var fed = window.__BV_CORE__ && window.__BV_CORE__.federation;
          if (!fed || !modName || !compName) {
            hostEl.innerHTML = fallbackMsg || '<div class="alert alert-warning">Invalid &lt;bv-remote&gt; configuration</div>';
            return;
          }
          hostEl.setAttribute('data-bv-remote-module', modName);
          fed.loadRemoteModule(modName, false).then(function(container) {
            return container && typeof container.get === 'function' ? container.get(compName) : null;
          }).then(function(resolved) {
            var comp = (resolved && resolved.default) ? resolved.default : resolved;
            var tagName = '';
            if (typeof comp === 'string') {
              tagName = comp.toLowerCase();
            } else if (comp && typeof comp === 'object') {
              tagName = (comp.name || ('remote-' + modName + '-' + compName)).toLowerCase();
              comp.name = tagName;
              window.__BV_CORE__.components[tagName] = comp;
            }
            if (!tagName || !/^[a-zA-Z][a-zA-Z0-9-]*$/.test(tagName) || !window.__BV_CORE__.components[tagName]) {
              throw new Error('Remote component "' + compName + '" missing in "' + modName + '"');
            }
            hostEl.innerHTML = '';
            var mountBox = document.createElement('div');
            mountBox.className = 'bv-remote-content';
            mountBox.appendChild(document.createElement(tagName));
            hostEl.appendChild(mountBox);
            if (window.__BV_CORE__.compile) {
              var compileData = { FData: self, Evaluate: function(e) { return window.__BV_CORE__.fastEval(self, e); }, SetValue: function() {} };
              window.__BV_CORE__.compile(mountBox, compileData, {});
            }
          }).catch(function(err) {
            var msg = (err && err.message) ? String(err.message) : String(err || 'Remote load failed');
            hostEl.innerHTML = '';
            var fbBox = document.createElement('div');
            fbBox.className = 'alert alert-danger bv-remote-fallback';
            fbBox.textContent = fallbackMsg || msg;
            hostEl.appendChild(fbBox);
          });
        },
        unmounted: function(ctx) {
          var self = ctx || this;
          var hostEl = self.$el;
          if (!hostEl || !hostEl.children) return;
          Array.prototype.forEach.call(hostEl.querySelectorAll('*'), function(ch) {
            if (typeof ch['bvUnmount'] === 'function') {
              try { ch['bvUnmount'](); } catch (e) {}
            }
          });
        }
      };
    }
  end;

end.
