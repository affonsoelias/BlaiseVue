program ssr_hydration_test;

{$mode objfpc}

uses JS, Web, BVTestUtils, BlaiseVue;

var
  App: TBlaiseVue;
  AppEl: TJSElement;
  Opts, SsrPayload, SsrRead: TJSObject;
begin
  Describe('mORMot Dynamic SSR Hydration (BlaiseVue Core)', procedure
    begin
      It('engages zero-flicker hydration and binds $ssr data when data-bv-ssr="true" is present', procedure
        begin
          document.body.innerHTML :=
            '<div id="app" data-bv-ssr="true" data-bv-ssr-route="/products/1">' +
            '<div class="bv-ssr-view" data-route="/products/:id"><h1>Product 1</h1></div>' +
            '</div>';

          asm
            window.__BV_SSR_DATA__ = {
              route: '/products/1',
              pattern: '/products/:id',
              params: { id: '1' },
              data: { id: 1, name: 'Product 1', price: 35.5 },
              status: 200
            };
          end;

          Opts := TJSObject.new;
          Opts['el'] := '#app';
          Opts['data'] := new(['title', 'SSR Product']);
          App := TBlaiseVue.Create(Opts);

          AppEl := document.querySelector('#app');
          Expect(AppEl.getAttribute('data-bv-hydrated')).ToBe('true');

          SsrRead := TJSObject(TBlaiseVue.GetSsrData);
          Expect(SsrRead['route']).ToBe('/products/1');
          Expect(TJSObject(SsrRead['data'])['name']).ToBe('Product 1');
          Expect(TJSObject(TJSObject(App.Data.FData)['$ssr'])['status']).ToBe(200);
        end);

      It('leaves data-bv-hydrated unset and $ssr null on plain client-only CSR mounts', procedure
        begin
          document.body.innerHTML := '<div id="app"><span>{{ msg }}</span></div>';
          asm
            window.__BV_SSR_DATA__ = null;
          end;

          Opts := TJSObject.new;
          Opts['el'] := '#app';
          Opts['data'] := new(['msg', 'CSR Only']);
          App := TBlaiseVue.Create(Opts);

          AppEl := document.querySelector('#app');
          Expect(AppEl.hasAttribute('data-bv-hydrated')).ToBe(False);
          Expect(TBlaiseVue.GetSsrData = nil).ToBe(True);
        end);
    end);
end.
