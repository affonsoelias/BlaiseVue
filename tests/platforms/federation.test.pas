program federation_test;

{$mode objfpc}

uses JS, Web, BVTestUtils, BVReactivity, BVCompiler, BVComponents, BVRouting, BVStore, BVFSM, BVFederation, BlaiseVue;

begin
  Describe('BlaiseVue Module Federation & Micro-Frontends ($mf)', procedure
    begin
      It('exposes global $mf and window.__BV_CORE__.federation', procedure
        var
          HasGlobalMF: Boolean;
        begin
          asm
            HasGlobalMF = Boolean(window.$mf && window.__BV_CORE__ && window.__BV_CORE__.federation);
          end;
          Expect(HasGlobalMF).ToBe(True);
        end);

      It('injects $mf into TBlaiseVue reactive instance scope', procedure
        var
          RootEl: TJSHTMLElement;
          Data, Methods: TJSObject;
          HasMFInInstance: Boolean;
        begin
          RootEl := TJSHTMLElement(document.createElement('div'));
          RootEl.setAttribute('id', 'mf-test-host');
          document.body.appendChild(RootEl);

          Data := TJSObject.new;
          Methods := TJSObject.new;
          TBlaiseVue.Create('#mf-test-host', Data, Methods, nil);

          asm
            HasMFInInstance = Boolean(Data.$mf);
          end;
          Expect(HasMFInInstance).ToBe(True);
        end);

      asm
        it('registers remote container, resolves RemoteComponent, and deduplicates LoadRemoteModule', function() {
          var getCalls = 0;
          var remoteComp = {
            name: 'billing-remote-widget',
            template: '<div class="billing-widget">Billing Remote Widget Ready</div>',
            data: function() { return { label: 'OK' }; }
          };

          pas.BVFederation.RegisterRemoteModule('billing', 'https://cdn.example.com/billing/remoteEntry.js');
          pas.BVFederation.RegisterRemoteContainer('billing', {
            name: 'billing',
            version: '0.1.0',
            exposes: { BillingWidget: 'billing-remote-widget' },
            get: function(name) {
              getCalls += 1;
              return name === 'BillingWidget' ? remoteComp : null;
            }
          });

          expect(pas.BVFederation.IsRemoteLoaded('billing')).toBe(true);
          var list = window.$mf.getRegisteredRemotes();
          expect(list.some(function(r) { return r.name === 'billing' && r.loaded === true; })).toBe(true);

          var loader = pas.BVFederation.RemoteComponent('billing', 'BillingWidget', '');
          return loader().then(function(resolved) {
            expect(resolved.template).toContain('Billing Remote Widget Ready');
            expect(getCalls).toBe(1);
            return pas.BVFederation.LoadRemoteModule('billing');
          }).then(function(c) {
            expect(c.name).toBe('billing');
          });
        });
      end;

      It('lazily mounts RemoteComponent route via TBVRouter.AddRoute and handles fallback on failure', procedure
        var
          RouterEl: TJSHTMLElement;
          Opts: TJSObject;
          Router: TBVRouter;
        begin
          RouterEl := TJSHTMLElement(document.createElement('div'));
          RouterEl.setAttribute('id', 'mf-router-root');
          RouterEl.innerHTML := '<router-view></router-view>';
          document.body.appendChild(RouterEl);

          asm
            Opts = {
              mode: 'hash',
              routes: [
                { path: '/', component: 'mf-home-stub' }
              ]
            };
            window.__BV_CORE__.components['mf-home-stub'] = { template: '<p>Host Home</p>' };
          end;

          Router := TBVRouter.Create(Opts);
          Router.Install(RouterEl);

          Router.AddRoute('/billing', RemoteComponent('billing', 'BillingWidget', ''));
          Expect(Router.HasRoute('/billing')).ToBe(True);

          Router.Push('/billing');
          Router.RenderCurrent;

          asm
            return new Promise(function(resolve) { setTimeout(resolve, 25); }).then(function() {
              expect(RouterEl.innerHTML).toContain('Billing Remote Widget Ready');

              Router.AddRoute('/broken', pas.BVFederation.RemoteComponent('missing_remote', 'MissingComp', ''));
              Router.Push('/broken');
              Router.RenderCurrent();
              return new Promise(function(resolve) { setTimeout(resolve, 25); });
            }).then(function() {
              expect(RouterEl.innerHTML).toContain('Remote module unavailable');
            });
          end;
        end);

      asm

        it('mounts federated <bv-remote> tag declaratively into host template', function() {
          var hostEl = document.createElement('div');
          hostEl.id = 'mf-declarative-host';
          hostEl.innerHTML = '<bv-remote module="billing" component="BillingWidget"></bv-remote>';
          document.body.appendChild(hostEl);

          window.__BV_CORE__.compile(hostEl, { FData: {}, Evaluate: function() { return ''; }, SetValue: function() {} }, {});

          return new Promise(function(resolve) { setTimeout(resolve, 25); }).then(function() {
            expect(hostEl.innerHTML).toContain('Billing Remote Widget Ready');
          });
        });
      end;

      It('shares BlaiseX global store slices and FSMs seamlessly between remote and host', procedure
        var
          InitState: TJSObject;
          RemoteSlice, HostSlice: TBVStoreSlice;
          InvoiceFsm: TBVStateMachine;
          CountAfterCommit, CountAfterUndo: Integer;
        begin
          InitState := TJSObject.new;
          InitState['invoicesCount'] := 10;
          RemoteSlice := DefineStore('fed_billing', InitState);

          asm
            RemoteSlice.Mutation('addInvoice', function(st) {
              st.invoicesCount = Number(st.invoicesCount || 0) + 1;
            });
          end;

          InvoiceFsm := TBVStateMachine.Create('invoiceFlow');
          InvoiceFsm.Initial('idle');
          InvoiceFsm.State('idle').On('SUBMIT', 'submitted');
          InvoiceFsm.State('submitted');
          RemoteSlice.AttachMachine('invoiceFlow', InvoiceFsm);

          HostSlice := GetStore('fed_billing');
          Expect(HostSlice <> nil).ToBe(True);

          HostSlice.Commit('addInvoice', nil);
          HostSlice.FSM('invoiceFlow').Send('SUBMIT');

          asm
            CountAfterCommit = Number(HostSlice.FState.invoicesCount || 0);
          end;
          Expect(CountAfterCommit).ToBe(11);
          Expect(HostSlice.FSM('invoiceFlow').Current).ToBe('submitted');

          Expect(HostSlice.Undo).ToBe(True);
          asm
            CountAfterUndo = Number(HostSlice.FState.invoicesCount || 0);
          end;
          Expect(CountAfterUndo).ToBe(10);
        end);

      asm
        it('cleans up remote scoped styles via unmountStyles on reload or unregister', function() {
          var styleEl = document.createElement('style');
          styleEl.setAttribute('data-bv-mf-remote', 'temp_remote');
          styleEl.textContent = '.mf-temp { color: red; }';
          document.head.appendChild(styleEl);

          pas.BVFederation.RegisterRemoteModule('temp_remote', 'https://cdn.example.com/temp/remoteEntry.js');
          pas.BVFederation.RegisterRemoteContainer('temp_remote', {
            name: 'temp_remote',
            unmountStyles: function() {
              if (styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
            }
          });

          expect(document.querySelectorAll('style[data-bv-mf-remote="temp_remote"]').length).toBe(1);
          pas.BVFederation.UnregisterRemoteModule('temp_remote');
          expect(document.querySelectorAll('style[data-bv-mf-remote="temp_remote"]').length).toBe(0);
          expect(pas.BVFederation.IsRemoteLoaded('temp_remote')).toBe(false);
        });
      end;
    end);
end.
