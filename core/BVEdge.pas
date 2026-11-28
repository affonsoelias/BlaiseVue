unit BVEdge;

{
  BVEdge - Serverless Edge (BlaiseEdge / wasm32-wasi) Client Bridge
  ------------------------------------------------------------------
  Provides opt-in, tree-shakeable Object Pascal access from browser SPAs
  to BlaiseEdge WASI / native microservices:
  - Base URL configuration ($edge.setBaseUrl / EdgeSetBaseUrl)
  - REST requests returning { ok, status, data, text, runtime, latencyMs }
  - Type-safe JSON-RPC 2.0 invocations ($edge.rpc / EdgeRpc)
  - Edge health checks ($edge.health / EdgeHealth)
}

{$mode objfpc}

interface

uses JS, Web, SysUtils;

type
  { TBVEdge: Serverless Edge Microservice Controller }
  TBVEdge = class
  public
    class procedure SetBaseUrl(const AUrl: string);
    class function GetBaseUrl: string;
    class function Fetch(const APath: string; const AMethod: string = 'GET'; ABody: JSValue = nil; AHeaders: JSValue = nil): JSValue;
    class function Rpc(const AService, AMethod: string; AParams: JSValue = nil): JSValue;
    class function Health: JSValue;
  end;

procedure EdgeSetBaseUrl(const AUrl: string);
function EdgeFetch(const APath: string; const AMethod: string = 'GET'; ABody: JSValue = nil): JSValue;
function EdgeRpc(const AService, AMethod: string; AParams: JSValue = nil): JSValue;
function EdgeHealth: JSValue;

implementation

class procedure TBVEdge.SetBaseUrl(const AUrl: string);
begin
  asm
    var e = window.__BV_CORE__ && window.__BV_CORE__.edge;
    if (e) e.setBaseUrl(AUrl);
  end;
end;

class function TBVEdge.GetBaseUrl: string;
var
  ResVal: JSValue;
begin
  asm
    var e = window.__BV_CORE__ && window.__BV_CORE__.edge;
    ResVal = e ? e.getBaseUrl() : '';
  end;
  Result := String(ResVal);
end;

class function TBVEdge.Fetch(const APath: string; const AMethod: string; ABody: JSValue; AHeaders: JSValue): JSValue;
var
  ResVal: JSValue;
begin
  asm
    var e = window.__BV_CORE__ && window.__BV_CORE__.edge;
    ResVal = e ? e.fetch(APath, AMethod, ABody, AHeaders) : Promise.reject(new Error('Edge bridge unavailable'));
  end;
  Result := ResVal;
end;

class function TBVEdge.Rpc(const AService, AMethod: string; AParams: JSValue): JSValue;
var
  ResVal: JSValue;
begin
  asm
    var e = window.__BV_CORE__ && window.__BV_CORE__.edge;
    ResVal = e ? e.rpc(AService, AMethod, AParams) : Promise.reject(new Error('Edge bridge unavailable'));
  end;
  Result := ResVal;
end;

class function TBVEdge.Health: JSValue;
var
  ResVal: JSValue;
begin
  asm
    var e = window.__BV_CORE__ && window.__BV_CORE__.edge;
    ResVal = e ? e.health() : Promise.reject(new Error('Edge bridge unavailable'));
  end;
  Result := ResVal;
end;

procedure EdgeSetBaseUrl(const AUrl: string);
begin
  TBVEdge.SetBaseUrl(AUrl);
end;

function EdgeFetch(const APath: string; const AMethod: string; ABody: JSValue): JSValue;
begin
  Result := TBVEdge.Fetch(APath, AMethod, ABody, nil);
end;

function EdgeRpc(const AService, AMethod: string; AParams: JSValue): JSValue;
begin
  Result := TBVEdge.Rpc(AService, AMethod, AParams);
end;

function EdgeHealth: JSValue;
begin
  Result := TBVEdge.Health;
end;

initialization
  asm
    if (typeof window !== 'undefined') {
      if (!window.__BV_CORE__) window.__BV_CORE__ = {};
      var bv = window.__BV_CORE__;

      if (!bv.edge) {
        var edgeState = {
          baseUrl: '',
          rpcSeq: 0
        };

        function resolveUrl(pathStr) {
          var p = String(pathStr || '/');
          if (/^https?:\/\//i.test(p)) return p;
          var base = String(edgeState.baseUrl || '').replace(/\/+$/, '');
          if (p.charAt(0) !== '/') p = '/' + p;
          return base + p;
        }

        var edgeBridge = {
          setBaseUrl: function(url) {
            edgeState.baseUrl = String(url || '').replace(/\/+$/, '');
          },

          getBaseUrl: function() {
            return edgeState.baseUrl;
          },

          fetch: function(pathStr, method, body, customHeaders) {
            if (typeof fetch !== 'function') {
              return Promise.reject(new Error('[BVEdge] Global fetch API unavailable'));
            }
            var reqMethod = String(method || 'GET').toUpperCase();
            var headers = Object.assign({}, customHeaders || {});
            var opts = { method: reqMethod, headers: headers };

            if (body !== undefined && body !== null && reqMethod !== 'GET' && reqMethod !== 'HEAD') {
              if (typeof body === 'string') {
                opts.body = body;
              } else {
                opts.body = JSON.stringify(body);
                if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
              }
            }

            var targetUrl = resolveUrl(pathStr);
            return fetch(targetUrl, opts).then(function(resp) {
              var runtime = (resp.headers && typeof resp.headers.get === 'function')
                ? (resp.headers.get('X-BlaiseEdge-Runtime') || '') : '';
              var latencyStr = (resp.headers && typeof resp.headers.get === 'function')
                ? (resp.headers.get('X-BlaiseEdge-Time-Ms') || '') : '';
              var latencyMs = latencyStr ? parseFloat(latencyStr) : 0;

              return resp.text().then(function(txt) {
                var parsed = null;
                try { parsed = txt ? JSON.parse(txt) : null; } catch (e) {}
                return {
                  ok: !!resp.ok,
                  status: resp.status,
                  data: parsed !== null ? parsed : txt,
                  text: txt,
                  runtime: runtime,
                  latencyMs: latencyMs
                };
              });
            });
          },

          rpc: function(service, method, params) {
            edgeState.rpcSeq += 1;
            var endpoint = '/api/rpc/' + String(service || '') + '.' + String(method || '');
            var payload = {
              jsonrpc: '2.0',
              id: edgeState.rpcSeq,
              method: String(service || '') + '.' + String(method || ''),
              params: params === undefined ? null : params
            };
            return edgeBridge.fetch(endpoint, 'POST', payload, { 'Content-Type': 'application/json' });
          },

          health: function() {
            return edgeBridge.fetch('/api/health', 'GET', null, null);
          }
        };

        bv.edge = edgeBridge;
        window.$edge = edgeBridge;
      }
    }
  end;

end.
