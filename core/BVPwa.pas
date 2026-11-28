unit BVPwa;

{
  BVPwa - Progressive Web App Engine & Service Worker Bridge
  ---------------------------------------------------------------
  Provides opt-in, tree-shakeable Object Pascal access to:
  - Service Worker lifecycle (register, update detection, skipWaiting apply)
  - Web App Install Prompt (beforeinstallprompt / standalone detection)
  - Network connectivity state & online/offline reactive callbacks
  - Background Sync for offline TBVDataSet deltas (bv_offline_db -> /api/dataset/apply)
  - Web Push subscription (VAPID) & local notifications
  - Cache Storage inspection and cleanup
}

{$mode objfpc}

interface

uses JS, Web, SysUtils;

type
  { TBVPwa: Progressive Web App & Service Worker Controller }
  TBVPwa = class
  public
    class function IsSupported: Boolean;
    class function IsOnline: Boolean;
    class function IsStandalone: Boolean;
    class function CanInstall: Boolean;
    class function HasUpdate: Boolean;
    class function Register(const SwPath: string = './sw.js'; OnUpdate: JSValue = nil): JSValue;
    class procedure PromptInstall(OnResult: JSValue = nil);
    class procedure ApplyUpdate;
    class procedure RequestBackgroundSync(const Tag: string = 'bv-dataset-sync'; const Endpoint: string = ''; const TableName: string = '');
    class procedure OnSync(Callback: JSValue);
    class procedure OnInstallPrompt(Callback: JSValue);
    class procedure OnUpdateAvailable(Callback: JSValue);
    class procedure SetOnlineHandler(OnChange: JSValue);
    class procedure SubscribePush(const VapidPublicKey: string; OnSuccess: JSValue = nil; OnError: JSValue = nil);
    class procedure ShowNotification(const Title: string; const Body: string = ''; const Icon: string = './icons/icon-192.png');
    class procedure ClearCaches(OnDone: JSValue = nil);
  end;

function PwaRegister(const SwPath: string = './sw.js'; OnUpdate: JSValue = nil): JSValue;
procedure PwaPromptInstall(OnResult: JSValue = nil);
procedure PwaApplyUpdate;
procedure PwaSync(const Tag: string = 'bv-dataset-sync'; const Endpoint: string = ''; const TableName: string = '');
procedure PwaSubscribe(const VapidPublicKey: string; OnSuccess: JSValue = nil; OnError: JSValue = nil);

implementation

class function TBVPwa.IsSupported: Boolean;
var
  ResVal: JSValue;
begin
  asm
    var p = window.__BV_CORE__ && window.__BV_CORE__.pwa;
    ResVal = p ? p.isSupported() : false;
  end;
  Result := Boolean(ResVal);
end;

class function TBVPwa.IsOnline: Boolean;
var
  ResVal: JSValue;
begin
  asm
    var p = window.__BV_CORE__ && window.__BV_CORE__.pwa;
    ResVal = p ? p.isOnline() : true;
  end;
  Result := Boolean(ResVal);
end;

class function TBVPwa.IsStandalone: Boolean;
var
  ResVal: JSValue;
begin
  asm
    var p = window.__BV_CORE__ && window.__BV_CORE__.pwa;
    ResVal = p ? p.isStandalone() : false;
  end;
  Result := Boolean(ResVal);
end;

class function TBVPwa.CanInstall: Boolean;
var
  ResVal: JSValue;
begin
  asm
    var p = window.__BV_CORE__ && window.__BV_CORE__.pwa;
    ResVal = p ? p.canInstall() : false;
  end;
  Result := Boolean(ResVal);
end;

class function TBVPwa.HasUpdate: Boolean;
var
  ResVal: JSValue;
begin
  asm
    var p = window.__BV_CORE__ && window.__BV_CORE__.pwa;
    ResVal = p ? p.hasUpdate() : false;
  end;
  Result := Boolean(ResVal);
end;

class function TBVPwa.Register(const SwPath: string; OnUpdate: JSValue): JSValue;
var
  ResVal: JSValue;
begin
  asm
    var p = window.__BV_CORE__ && window.__BV_CORE__.pwa;
    ResVal = p ? p.register(SwPath, OnUpdate) : Promise.resolve(null);
  end;
  Result := ResVal;
end;

class procedure TBVPwa.PromptInstall(OnResult: JSValue);
begin
  asm
    var p = window.__BV_CORE__ && window.__BV_CORE__.pwa;
    if (p) p.promptInstall(OnResult);
  end;
end;

class procedure TBVPwa.ApplyUpdate;
begin
  asm
    var p = window.__BV_CORE__ && window.__BV_CORE__.pwa;
    if (p) p.applyUpdate();
  end;
end;

class procedure TBVPwa.RequestBackgroundSync(const Tag: string; const Endpoint: string; const TableName: string);
begin
  asm
    var p = window.__BV_CORE__ && window.__BV_CORE__.pwa;
    if (p) p.requestBackgroundSync(Tag, Endpoint, TableName);
  end;
end;

class procedure TBVPwa.OnSync(Callback: JSValue);
begin
  asm
    var p = window.__BV_CORE__ && window.__BV_CORE__.pwa;
    if (p) p.onSync(Callback);
  end;
end;

class procedure TBVPwa.OnInstallPrompt(Callback: JSValue);
begin
  asm
    var p = window.__BV_CORE__ && window.__BV_CORE__.pwa;
    if (p) p.onInstallPrompt(Callback);
  end;
end;

class procedure TBVPwa.OnUpdateAvailable(Callback: JSValue);
begin
  asm
    var p = window.__BV_CORE__ && window.__BV_CORE__.pwa;
    if (p) p.onUpdateAvailable(Callback);
  end;
end;

class procedure TBVPwa.SetOnlineHandler(OnChange: JSValue);
begin
  asm
    var p = window.__BV_CORE__ && window.__BV_CORE__.pwa;
    if (p) p.setOnlineHandler(OnChange);
  end;
end;

class procedure TBVPwa.SubscribePush(const VapidPublicKey: string; OnSuccess: JSValue; OnError: JSValue);
begin
  asm
    var p = window.__BV_CORE__ && window.__BV_CORE__.pwa;
    if (p) p.subscribePush(VapidPublicKey, OnSuccess, OnError);
  end;
end;

class procedure TBVPwa.ShowNotification(const Title: string; const Body: string; const Icon: string);
begin
  asm
    var p = window.__BV_CORE__ && window.__BV_CORE__.pwa;
    if (p) p.showNotification(Title, Body, Icon);
  end;
end;

class procedure TBVPwa.ClearCaches(OnDone: JSValue);
begin
  asm
    var p = window.__BV_CORE__ && window.__BV_CORE__.pwa;
    if (p) p.clearCaches(OnDone);
  end;
end;

function PwaRegister(const SwPath: string; OnUpdate: JSValue): JSValue;
begin
  Result := TBVPwa.Register(SwPath, OnUpdate);
end;

procedure PwaPromptInstall(OnResult: JSValue);
begin
  TBVPwa.PromptInstall(OnResult);
end;

procedure PwaApplyUpdate;
begin
  TBVPwa.ApplyUpdate;
end;

procedure PwaSync(const Tag: string; const Endpoint: string; const TableName: string);
begin
  TBVPwa.RequestBackgroundSync(Tag, Endpoint, TableName);
end;

procedure PwaSubscribe(const VapidPublicKey: string; OnSuccess: JSValue; OnError: JSValue);
begin
  TBVPwa.SubscribePush(VapidPublicKey, OnSuccess, OnError);
end;

initialization
  asm
    if (typeof window !== 'undefined') {
      if (!window.__BV_CORE__) window.__BV_CORE__ = {};
      var bv = window.__BV_CORE__;

      if (!bv.pwa) {
        var state = {
          registration: null,
          deferredPrompt: null,
          updateReady: false,
          syncQueueCount: 0,
          installCallbacks: [],
          updateCallbacks: [],
          syncCallbacks: [],
          onlineCallbacks: []
        };

        function urlBase64ToUint8Array(base64String) {
          var padding = '='.repeat((4 - (base64String.length % 4)) % 4);
          var base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
          var rawData = atob(base64);
          var outputArray = new Uint8Array(rawData.length);
          for (var i = 0; i < rawData.length; ++i) {
            outputArray[i] = rawData.charCodeAt(i);
          }
          return outputArray;
        }

        function notifyUpdate(reg) {
          state.updateReady = true;
          for (var i = 0; i < state.updateCallbacks.length; i++) {
            try { state.updateCallbacks[i](reg); } catch (e) {}
          }
        }

        function attachRegistration(reg, onUpdateCb) {
          state.registration = reg || null;
          if (!reg) return reg;

          if (reg.waiting) {
            notifyUpdate(reg);
            if (typeof onUpdateCb === 'function') {
              try { onUpdateCb(reg); } catch (e) {}
            }
          }

          if (typeof reg.addEventListener === 'function') {
            reg.addEventListener('updatefound', function() {
              var newWorker = reg.installing;
              if (!newWorker || typeof newWorker.addEventListener !== 'function') return;
              newWorker.addEventListener('statechange', function() {
                if (newWorker.state === 'installed' && navigator.serviceWorker && navigator.serviceWorker.controller) {
                  notifyUpdate(reg);
                  if (typeof onUpdateCb === 'function') {
                    try { onUpdateCb(reg); } catch (e) {}
                  }
                }
              });
            });
          }

          return reg;
        }

        window.addEventListener('beforeinstallprompt', function(e) {
          if (e && typeof e.preventDefault === 'function') e.preventDefault();
          state.deferredPrompt = e;
          for (var i = 0; i < state.installCallbacks.length; i++) {
            try { state.installCallbacks[i](e); } catch (err) {}
          }
        });

        window.addEventListener('appinstalled', function() {
          state.deferredPrompt = null;
        });

        window.addEventListener('online', function() {
          for (var i = 0; i < state.onlineCallbacks.length; i++) {
            try { state.onlineCallbacks[i](true); } catch (err) {}
          }
        });

        window.addEventListener('offline', function() {
          for (var i = 0; i < state.onlineCallbacks.length; i++) {
            try { state.onlineCallbacks[i](false); } catch (err) {}
          }
        });

        if (typeof navigator !== 'undefined' && navigator.serviceWorker && typeof navigator.serviceWorker.addEventListener === 'function') {
          navigator.serviceWorker.addEventListener('message', function(event) {
            var data = event && event.data ? event.data : null;
            if (!data || data.type !== 'BV_DATASET_SYNCED') return;
            state.syncQueueCount = Math.max(0, state.syncQueueCount - 1);
            for (var i = 0; i < state.syncCallbacks.length; i++) {
              try { state.syncCallbacks[i](data); } catch (err) {}
            }
            if (typeof CustomEvent === 'function') {
              try {
                window.dispatchEvent(new CustomEvent('bv:pwa-sync', { detail: data }));
              } catch (err) {}
            }
          });
        }

        var pwaBridge = {
          isSupported: function() {
            return typeof navigator !== 'undefined' && ('serviceWorker' in navigator);
          },

          isOnline: function() {
            return typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean' ? navigator.onLine : true;
          },

          isStandalone: function() {
            try {
              var mq = typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches;
              var iosStandalone = typeof navigator !== 'undefined' && !!navigator.standalone;
              return !!(mq || iosStandalone);
            } catch (e) {
              return false;
            }
          },

          canInstall: function() {
            return !!state.deferredPrompt;
          },

          hasUpdate: function() {
            return !!state.updateReady;
          },

          getRegistration: function() {
            return state.registration;
          },

          register: function(swPath, onUpdate) {
            var path = swPath || './sw.js';
            if (typeof onUpdate === 'function' && state.updateCallbacks.indexOf(onUpdate) === -1) {
              state.updateCallbacks.push(onUpdate);
            }
            if (!pwaBridge.isSupported()) {
              return Promise.resolve(null);
            }
            return navigator.serviceWorker.register(path).then(function(reg) {
              return attachRegistration(reg, onUpdate);
            }).catch(function(err) {
              console.warn('[BVPwa] Service Worker registration failed:', err);
              return null;
            });
          },

          promptInstall: function(onResult) {
            var promptEvt = state.deferredPrompt;
            if (!promptEvt) {
              if (typeof onResult === 'function') onResult({ outcome: 'unavailable' });
              return Promise.resolve({ outcome: 'unavailable' });
            }
            state.deferredPrompt = null;
            try {
              promptEvt.prompt();
              if (promptEvt.userChoice && typeof promptEvt.userChoice.then === 'function') {
                return promptEvt.userChoice.then(function(choice) {
                  if (typeof onResult === 'function') onResult(choice);
                  return choice;
                });
              }
            } catch (err) {
              if (typeof onResult === 'function') onResult({ outcome: 'error', error: err });
            }
            return Promise.resolve({ outcome: 'dismissed' });
          },

          applyUpdate: function() {
            var reg = state.registration;
            if (reg && reg.waiting && typeof reg.waiting.postMessage === 'function') {
              if (navigator.serviceWorker && typeof navigator.serviceWorker.addEventListener === 'function') {
                var reloading = false;
                navigator.serviceWorker.addEventListener('controllerchange', function() {
                  if (reloading) return;
                  reloading = true;
                  if (window.location && typeof window.location.reload === 'function') {
                    window.location.reload();
                  }
                });
              }
              reg.waiting.postMessage({ type: 'SKIP_WAITING' });
              state.updateReady = false;
              return true;
            }
            return false;
          },

          requestBackgroundSync: function(tag, endpoint, tableName) {
            var syncTag = tag || 'bv-dataset-sync';
            state.syncQueueCount += 1;

            if (!pwaBridge.isSupported()) {
              return Promise.resolve(false);
            }

            function postConfig(reg) {
              var target = (reg && reg.active) || navigator.serviceWorker.controller;
              if (target && typeof target.postMessage === 'function' && endpoint) {
                try {
                  target.postMessage({
                    type: 'BV_PWA_SET_SYNC_CONFIG',
                    endpoint: endpoint,
                    table: tableName || 'default'
                  });
                } catch (e) {}
              }
            }

            if (state.registration) {
              postConfig(state.registration);
              if (state.registration.sync && typeof state.registration.sync.register === 'function') {
                return state.registration.sync.register(syncTag).then(function() {
                  return true;
                }).catch(function() {
                  return false;
                });
              }
            }

            if (navigator.serviceWorker.ready && typeof navigator.serviceWorker.ready.then === 'function') {
              return navigator.serviceWorker.ready.then(function(reg) {
                state.registration = reg || state.registration;
                postConfig(reg);
                if (reg && reg.sync && typeof reg.sync.register === 'function') {
                  return reg.sync.register(syncTag).then(function() {
                    return true;
                  });
                }
                return false;
              }).catch(function() {
                return false;
              });
            }

            return Promise.resolve(false);
          },

          onSync: function(cb) {
            if (typeof cb === 'function') state.syncCallbacks.push(cb);
          },

          onInstallPrompt: function(cb) {
            if (typeof cb === 'function') state.installCallbacks.push(cb);
          },

          onUpdateAvailable: function(cb) {
            if (typeof cb === 'function') state.updateCallbacks.push(cb);
          },

          setOnlineHandler: function(cb) {
            if (typeof cb === 'function') state.onlineCallbacks.push(cb);
          },

          subscribePush: function(vapidPublicKey, onSuccess, onError) {
            if (!pwaBridge.isSupported() || typeof navigator.serviceWorker.ready === 'undefined') {
              if (typeof onError === 'function') onError(new Error('Push notifications not supported'));
              return;
            }
            var askPermission = (typeof Notification !== 'undefined' && typeof Notification.requestPermission === 'function')
              ? Notification.requestPermission()
              : Promise.resolve('granted');

            Promise.resolve(askPermission).then(function(perm) {
              if (perm !== 'granted') {
                throw new Error('Notification permission: ' + perm);
              }
              return navigator.serviceWorker.ready;
            }).then(function(reg) {
              if (!reg || !reg.pushManager || typeof reg.pushManager.subscribe !== 'function') {
                throw new Error('PushManager unavailable');
              }
              var options = { userVisibleOnly: true };
              if (vapidPublicKey) {
                options.applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);
              }
              return reg.pushManager.subscribe(options);
            }).then(function(sub) {
              if (typeof onSuccess === 'function') onSuccess(sub);
            }).catch(function(err) {
              if (typeof onError === 'function') onError(err);
            });
          },

          showNotification: function(title, body, icon) {
            var opts = {
              body: body || '',
              icon: icon || './icons/icon-192.png'
            };
            if (state.registration && typeof state.registration.showNotification === 'function') {
              return state.registration.showNotification(title, opts);
            }
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              return Promise.resolve(new Notification(title, opts));
            }
            return Promise.resolve(null);
          },

          clearCaches: function(onDone) {
            if (typeof caches === 'undefined' || typeof caches.keys !== 'function') {
              if (typeof onDone === 'function') onDone(0);
              return Promise.resolve(0);
            }
            return caches.keys().then(function(keys) {
              return Promise.all(keys.map(function(k) { return caches.delete(k); })).then(function() {
                if (typeof onDone === 'function') onDone(keys.length);
                return keys.length;
              });
            }).catch(function() {
              if (typeof onDone === 'function') onDone(0);
              return 0;
            });
          }
        };

        bv.pwa = pwaBridge;
        window.$pwa = pwaBridge;
      }
    }
  end;

end.
