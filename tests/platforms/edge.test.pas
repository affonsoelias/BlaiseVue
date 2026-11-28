program edge_test;

{$mode objfpc}

uses JS, Web, BVTestUtils, BVReactivity, BVCompiler, BVEdge, BlaiseVue;

begin
  Describe('BlaiseVue Serverless Edge Bridge ($edge / BVEdge)', procedure
    begin
      It('exposes global $edge and window.__BV_CORE__.edge', procedure
        var
          HasGlobalEdge: Boolean;
        begin
          asm
            HasGlobalEdge = Boolean(window.$edge && window.__BV_CORE__ && window.__BV_CORE__.edge);
          end;
          Expect(HasGlobalEdge).ToBe(True);
        end);

      It('injects $edge into TBlaiseVue reactive component scope', procedure
        var
          RootEl: TJSHTMLElement;
          Data, Methods: TJSObject;
          HasEdgeInInstance: Boolean;
        begin
          RootEl := TJSHTMLElement(document.createElement('div'));
          RootEl.setAttribute('id', 'edge-test-app');
          document.body.appendChild(RootEl);

          Data := TJSObject.new;
          Methods := TJSObject.new;
          TBlaiseVue.Create('#edge-test-app', Data, Methods, nil);

          asm
            HasEdgeInInstance = Boolean(Data.$edge);
          end;
          Expect(HasEdgeInInstance).ToBe(True);
        end);

      It('normalizes configured base URL cleanly', procedure
        begin
          EdgeSetBaseUrl('http://localhost:8787///');
          Expect(TBVEdge.GetBaseUrl).ToBe('http://localhost:8787');
          EdgeSetBaseUrl('');
        end);

      asm
        it('sends JSON-RPC 2.0 calls via EdgeRpc and parses runtime/latency headers', function() {
          var origFetch = window.fetch;
          var capturedUrl = '';
          var capturedMethod = '';
          var capturedBody = null;

          window.fetch = function(url, opts) {
            capturedUrl = url;
            capturedMethod = opts.method;
            capturedBody = JSON.parse(opts.body);
            return Promise.resolve({
              ok: true,
              status: 200,
              headers: {
                get: function(name) {
                  if (name === 'X-BlaiseEdge-Runtime') return 'wasm32-wasi';
                  if (name === 'X-BlaiseEdge-Time-Ms') return '0.142';
                  return null;
                }
              },
              text: function() {
                return Promise.resolve(JSON.stringify({ jsonrpc: '2.0', result: { echo: 'edge-pong' } }));
              }
            });
          };

          pas.BVEdge.EdgeSetBaseUrl('http://127.0.0.1:8787');
          return pas.BVEdge.EdgeRpc('EchoService', 'Ping', { msg: 'edge-pong' }).then(function(res) {
            window.fetch = origFetch;
            pas.BVEdge.EdgeSetBaseUrl('');
            expect(capturedUrl).toBe('http://127.0.0.1:8787/api/rpc/EchoService.Ping');
            expect(capturedMethod).toBe('POST');
            expect(capturedBody.jsonrpc).toBe('2.0');
            expect(capturedBody.method).toBe('EchoService.Ping');
            expect(capturedBody.params.msg).toBe('edge-pong');
            expect(res.ok).toBe(true);
            expect(res.runtime).toBe('wasm32-wasi');
            expect(res.latencyMs).toBeCloseTo(0.142, 3);
            expect(res.data.result.echo).toBe('edge-pong');
          });
        });

        it('queries EdgeHealth endpoint cleanly', function() {
          var origFetch = window.fetch;
          var capturedUrl = '';
          window.fetch = function(url) {
            capturedUrl = url;
            return Promise.resolve({
              ok: true,
              status: 200,
              headers: { get: function() { return 'native-pascal'; } },
              text: function() { return Promise.resolve('{"status":"ok","engine":"BlaiseEdge"}'); }
            });
          };

          return pas.BVEdge.EdgeHealth().then(function(res) {
            window.fetch = origFetch;
            expect(capturedUrl).toBe('/api/health');
            expect(res.ok).toBe(true);
            expect(res.runtime).toBe('native-pascal');
            expect(res.data.status).toBe('ok');
          });
        });
      end;
    end);
end.
