unit BlaiseStudio;

{
  =============================================================================
  🛡️ BlaiseVue Studio - Real-time Developer Cockpit & Telemetry Bridge
  =============================================================================
  Part of the BlaiseVue Universal Reactive Framework for Object Pascal.
  Package: @blaise-studio / Core Telemetry Client
  
  OVERVIEW:
  This unit provides a high-throughput WebSocket telemetry bridge connecting
  running BlaiseVue client applications directly to the BlaiseVue Studio
  cockpit and browser DevTools extension.

  KEY RESPONSIBILITIES:
  • Real-time Component State Inspection:
    Captures and streams reactive component state mutations, props, and
    lifecycle events to the Studio inspector.
  • WebSocket Frame Tracking:
    Observes and records bidirectional WebSocket messages exchanged with
    mORMot 2 servers or custom backends.
  • Structured Telemetry & Diagnostics:
    Provides standardized logging (SendLog), event emission (SendEvent),
    and status reporting without interfering with production UI performance.
  • Resilient Dual-Mode Execution:
    Operates transparently when connected to a live Studio server, or acts
    as a zero-overhead no-op when running standalone in production.
  =============================================================================
}

{$mode objfpc}

interface

uses
  JS, Web, SysUtils;

type
  { TBVStudioClient - Live Developer Telemetry & Studio Bridge }
  TBVStudioClient = class
  private
    class var FConnected: Boolean;
    class var FSocket: JSValue;
    class var FUrl: string;
    class procedure HandleOpen(ev: JSValue);
    class procedure HandleClose(ev: JSValue);
    class procedure HandleError(ev: JSValue);
    class procedure HandleMessage(ev: JSValue);
  public
    class procedure EnsureBridge;
    class procedure Connect(const AUrl: string = 'ws://localhost:9000/ws');
    class procedure Disconnect;
    class procedure SendEvent(const AEventName: string; const APayload: JSValue = nil);
    class procedure SendLog(const ALevel, AMessage: string; const AData: JSValue = nil);
    class procedure InspectState(const AComponentName: string; const AState: JSValue);
    class procedure TrackWebSocketFrame(const ADirection, AChannel: string; const APayload: JSValue);
    class procedure TrackRpcCall(const AService, AMethod: string; ADurationMs: Double; const AStatus: string = 'ok'; const ATransport: string = 'http'; const APayload: JSValue = nil);
    class procedure TrackDbQuery(const AEngine, AOperation, AEntity: string; ADurationMs: Double; ARowCount: Integer = 0);
    class procedure RecordStateSnapshot(const ASliceName, AMutation: string; ACursor, ACount: Integer; const AStateJSON: string; ASnapshots: JSValue = nil; ARestoreFn: JSValue = nil);
    class function JumpToSnapshot(const ASliceName: string; AIndex: Integer): Boolean;
    class function GetTelemetrySummary: JSValue;
    class function IsConnected: Boolean;
    class function GetUrl: string;
  end;

  TBVStudio = TBVStudioClient;

procedure InitStudio;

implementation

procedure InitStudio;
begin
  TBVStudioClient.EnsureBridge;
end;

class procedure TBVStudioClient.EnsureBridge;
begin
  asm
    if (!window.__BV_CORE__) window.__BV_CORE__ = {};
    if (!window.__BV_CORE__.studio) {
      const isLoopbackEnv = function() {
        try {
          const h = (typeof window !== 'undefined' && window.location && window.location.hostname)
            ? String(window.location.hostname).toLowerCase() : '';
          return h === '' || h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]';
        } catch(e) { return false; }
      };

      const studioBridge = {
        connected: false,
        allowEval: false,
        socket: null,
        url: 'ws://localhost:9000/ws',
        metrics: {
          rpcCount: 0,
          rpcTotalMs: 0,
          rpcErrors: 0,
          wsInCount: 0,
          wsOutCount: 0,
          dbQueryCount: 0,
          dbTotalMs: 0,
          snapshotCount: 0
        },
        timelines: {},
        recentRpc: [],
        recentDb: [],
        recentWs: [],
        
        connect: function(url) {
          if (this.socket && this.connected) return;
          this.url = url || 'ws://localhost:9000/ws';
          try {
            this.socket = new WebSocket(this.url);
            this.socket.onopen = (e) => {
              this.connected = true;
              console.log('%c[BlaiseStudio]%c Connected to Studio at ' + this.url, 'background:#3b82f6;color:white;padding:2px 6px;border-radius:4px;', '');
              this.send('studio:client-connected', {
                userAgent: navigator.userAgent,
                time: new Date().toISOString(),
                url: window.location.href
              });
              // Flush existing state timelines when Studio attaches
              Object.keys(this.timelines).forEach((sliceKey) => {
                const tl = this.timelines[sliceKey];
                this.send('studio:state-snapshot', {
                  slice: tl.slice,
                  mutation: tl.mutation,
                  cursor: tl.cursor,
                  count: tl.count,
                  stateJson: tl.stateJson,
                  snapshots: tl.snapshots
                });
              });
            };
            this.socket.onclose = () => {
              this.connected = false;
              this.socket = null;
            };
            this.socket.onerror = (err) => {
              this.connected = false;
            };
            this.socket.onmessage = (msg) => {
              try {
                const data = JSON.parse(msg.data);
                if (data.type === 'studio:eval') {
                  if (this.allowEval === true && isLoopbackEnv()) {
                    console.log('[BlaiseStudio Eval]', eval(data.code));
                  } else {
                    console.warn('[BlaiseStudio] Blocked remote studio:eval (allowEval=false or non-loopback origin)');
                  }
                } else if (data.type === 'studio:time-travel' && data.payload) {
                  const ok = this.jumpToSnapshot(data.payload.slice || 'default', Number(data.payload.index));
                  this.send('studio:time-travel-ack', {
                    slice: data.payload.slice || 'default',
                    index: Number(data.payload.index),
                    restored: ok
                  });
                }
              } catch(e) {}
            };
          } catch(e) {
            this.connected = false;
          }
        },

        disconnect: function() {
          if (this.socket) {
            try { this.socket.close(); } catch(e) {}
            this.socket = null;
            this.connected = false;
          }
        },

        send: function(type, payload) {
          if (!this.socket || this.socket.readyState !== 1) return;
          try {
            this.socket.send(JSON.stringify({
              type: type,
              payload: payload,
              time: new Date().toISOString(),
              source: 'blaisevue-client'
            }));
          } catch(e) {}
        },

        sendLog: function(level, message, data) {
          this.send('studio:log', { level: level || 'info', message: message, data: data });
        },

        sendEvent: function(eventName, payload) {
          this.send('studio:event', { name: eventName, payload: payload });
        },

        inspectState: function(componentName, state) {
          this.send('studio:inspect-state', { component: componentName, state: state });
        },

        trackWsFrame: function(direction, channel, payload) {
          const dir = String(direction || 'IN').toUpperCase();
          if (dir === 'OUT') this.metrics.wsOutCount++;
          else this.metrics.wsInCount++;
          const entry = {
            direction: dir,
            channel: channel || 'blaise-ws',
            payload: payload,
            time: new Date().toISOString()
          };
          this.recentWs.unshift(entry);
          if (this.recentWs.length > 100) this.recentWs.pop();
          this.send('studio:ws-frame', entry);
        },

        trackRpcCall: function(service, method, durationMs, status, transport, payload) {
          const dur = Number(durationMs) || 0;
          const ok = String(status || 'ok').toLowerCase() !== 'error';
          this.metrics.rpcCount++;
          this.metrics.rpcTotalMs += dur;
          if (!ok) this.metrics.rpcErrors++;
          const entry = {
            service: service || 'UnknownService',
            method: method || 'call',
            durationMs: Math.round(dur * 100) / 100,
            status: ok ? 'ok' : 'error',
            transport: transport || 'http',
            payload: payload,
            time: new Date().toISOString()
          };
          this.recentRpc.unshift(entry);
          if (this.recentRpc.length > 100) this.recentRpc.pop();
          this.send('studio:rpc-call', entry);
          if (window.__BV_DEVTOOLS_HOOK__) {
            window.__BV_DEVTOOLS_HOOK__.emit('studio:rpc-call', entry);
          }
        },

        trackDbQuery: function(engine, operation, entity, durationMs, rowCount) {
          const dur = Number(durationMs) || 0;
          this.metrics.dbQueryCount++;
          this.metrics.dbTotalMs += dur;
          const entry = {
            engine: engine || 'mORMot-ORM',
            operation: operation || 'SELECT',
            entity: entity || '',
            durationMs: Math.round(dur * 100) / 100,
            rowCount: Number(rowCount) || 0,
            time: new Date().toISOString()
          };
          this.recentDb.unshift(entry);
          if (this.recentDb.length > 100) this.recentDb.pop();
          this.send('studio:db-query', entry);
          if (window.__BV_DEVTOOLS_HOOK__) {
            window.__BV_DEVTOOLS_HOOK__.emit('studio:db-query', entry);
          }
        },

        recordStateSnapshot: function(sliceName, mutation, cursor, count, stateJson, snapshots, restoreFn) {
          const key = sliceName || 'default';
          this.metrics.snapshotCount++;
          const timelineEntry = {
            slice: key,
            mutation: mutation || '@@MUTATION',
            cursor: Number(cursor),
            count: Number(count),
            stateJson: stateJson || '{}',
            snapshots: Array.isArray(snapshots) ? snapshots : [],
            restoreFn: (typeof restoreFn === 'function') ? restoreFn : (this.timelines[key] && this.timelines[key].restoreFn) || null,
            time: new Date().toISOString()
          };
          this.timelines[key] = timelineEntry;
          this.send('studio:state-snapshot', {
            slice: timelineEntry.slice,
            mutation: timelineEntry.mutation,
            cursor: timelineEntry.cursor,
            count: timelineEntry.count,
            stateJson: timelineEntry.stateJson,
            snapshots: timelineEntry.snapshots,
            time: timelineEntry.time
          });
          if (window.__BV_DEVTOOLS_HOOK__) {
            window.__BV_DEVTOOLS_HOOK__.emit('studio:state-snapshot', {
              slice: timelineEntry.slice,
              mutation: timelineEntry.mutation,
              cursor: timelineEntry.cursor,
              count: timelineEntry.count
            });
          }
        },

        jumpToSnapshot: function(sliceName, index) {
          const key = sliceName || 'default';
          const tl = this.timelines[key];
          if (!tl || typeof tl.restoreFn !== 'function') return false;
          try {
            return Boolean(tl.restoreFn(Number(index)));
          } catch(e) {
            return false;
          }
        },

        getTelemetrySummary: function() {
          const rpcAvgMs = this.metrics.rpcCount > 0 ? Math.round((this.metrics.rpcTotalMs / this.metrics.rpcCount) * 100) / 100 : 0;
          const dbAvgMs = this.metrics.dbQueryCount > 0 ? Math.round((this.metrics.dbTotalMs / this.metrics.dbQueryCount) * 100) / 100 : 0;
          const sliceOut = {};
          Object.keys(this.timelines).forEach((k) => {
            const tl = this.timelines[k];
            sliceOut[k] = {
              slice: tl.slice,
              mutation: tl.mutation,
              cursor: tl.cursor,
              count: tl.count,
              stateJson: tl.stateJson,
              snapshots: tl.snapshots
            };
          });
          return {
            rpcCount: this.metrics.rpcCount,
            rpcAvgMs: rpcAvgMs,
            rpcErrors: this.metrics.rpcErrors,
            wsInCount: this.metrics.wsInCount,
            wsOutCount: this.metrics.wsOutCount,
            wsFramesCount: this.metrics.wsInCount + this.metrics.wsOutCount,
            dbQueryCount: this.metrics.dbQueryCount,
            dbAvgMs: dbAvgMs,
            snapshotCount: this.metrics.snapshotCount,
            slices: Object.keys(this.timelines),
            timelines: sliceOut,
            recentRpc: this.recentRpc.slice(0, 20),
            recentDb: this.recentDb.slice(0, 20),
            recentWs: this.recentWs.slice(0, 20)
          };
        },

        isConnected: function() {
          return this.connected && this.socket && this.socket.readyState === 1;
        }
      };

      // Connect DevTools hook to Studio if available
      if (window.__BV_DEVTOOLS_HOOK__) {
        window.__BV_DEVTOOLS_HOOK__.on('*', function(ev) {
          studioBridge.send('studio:devtools-event', ev);
        });
      }

      window.__BV_CORE__.studio = studioBridge;
      window.$studio = studioBridge;
    }
  end;
end;

class procedure TBVStudioClient.Connect(const AUrl: string);
begin
  EnsureBridge;
  FUrl := AUrl;
  asm
    window.$studio.connect(AUrl);
  end;
end;

class procedure TBVStudioClient.Disconnect;
begin
  EnsureBridge;
  asm
    window.$studio.disconnect();
  end;
end;

class procedure TBVStudioClient.SendEvent(const AEventName: string; const APayload: JSValue);
begin
  EnsureBridge;
  asm
    window.$studio.sendEvent(AEventName, APayload);
  end;
end;

class procedure TBVStudioClient.SendLog(const ALevel, AMessage: string; const AData: JSValue);
begin
  EnsureBridge;
  asm
    window.$studio.sendLog(ALevel, AMessage, AData);
  end;
end;

class procedure TBVStudioClient.InspectState(const AComponentName: string; const AState: JSValue);
begin
  EnsureBridge;
  asm
    window.$studio.inspectState(AComponentName, AState);
  end;
end;

class procedure TBVStudioClient.TrackWebSocketFrame(const ADirection, AChannel: string; const APayload: JSValue);
begin
  EnsureBridge;
  asm
    window.$studio.trackWsFrame(ADirection, AChannel, APayload);
  end;
end;

class procedure TBVStudioClient.TrackRpcCall(const AService, AMethod: string; ADurationMs: Double; const AStatus: string; const ATransport: string; const APayload: JSValue);
begin
  EnsureBridge;
  asm
    window.$studio.trackRpcCall(AService, AMethod, ADurationMs, AStatus, ATransport, APayload);
  end;
end;

class procedure TBVStudioClient.TrackDbQuery(const AEngine, AOperation, AEntity: string; ADurationMs: Double; ARowCount: Integer);
begin
  EnsureBridge;
  asm
    window.$studio.trackDbQuery(AEngine, AOperation, AEntity, ADurationMs, ARowCount);
  end;
end;

class procedure TBVStudioClient.RecordStateSnapshot(const ASliceName, AMutation: string; ACursor, ACount: Integer; const AStateJSON: string; ASnapshots: JSValue; ARestoreFn: JSValue);
begin
  EnsureBridge;
  asm
    window.$studio.recordStateSnapshot(ASliceName, AMutation, ACursor, ACount, AStateJSON, ASnapshots, ARestoreFn);
  end;
end;

class function TBVStudioClient.JumpToSnapshot(const ASliceName: string; AIndex: Integer): Boolean;
begin
  EnsureBridge;
  asm
    return window.$studio.jumpToSnapshot(ASliceName, AIndex);
  end;
end;

class function TBVStudioClient.GetTelemetrySummary: JSValue;
begin
  EnsureBridge;
  asm
    return window.$studio.getTelemetrySummary();
  end;
end;

class function TBVStudioClient.IsConnected: Boolean;
begin
  EnsureBridge;
  asm
    return window.$studio.isConnected();
  end;
end;

class function TBVStudioClient.GetUrl: string;
begin
  EnsureBridge;
  asm
    return window.$studio.url;
  end;
end;

class procedure TBVStudioClient.HandleOpen(ev: JSValue);
begin
  FConnected := True;
end;

class procedure TBVStudioClient.HandleClose(ev: JSValue);
begin
  FConnected := False;
end;

class procedure TBVStudioClient.HandleError(ev: JSValue);
begin
  FConnected := False;
end;

class procedure TBVStudioClient.HandleMessage(ev: JSValue);
begin
end;

initialization
  InitStudio;

end.
