program pwa_test;

{$mode objfpc}

uses JS, Web, BVTestUtils, BVReactivity, BVCompiler, BVPwa, BVDataSet, BlaiseVue;

begin
  Describe('BlaiseVue Progressive Web App Engine ($pwa)', procedure
    begin
      It('exposes global $pwa and window.__BV_CORE__.pwa', procedure
        var
          HasGlobalPwa: Boolean;
        begin
          asm
            HasGlobalPwa = Boolean(window.$pwa && window.__BV_CORE__ && window.__BV_CORE__.pwa);
          end;
          Expect(HasGlobalPwa).ToBe(True);
        end);

      It('injects $pwa into TBlaiseVue reactive component scope', procedure
        var
          RootEl: TJSHTMLElement;
          Data, Methods: TJSObject;
          HasPwaInInstance: Boolean;
        begin
          RootEl := TJSHTMLElement(document.createElement('div'));
          RootEl.setAttribute('id', 'pwa-test-app');
          document.body.appendChild(RootEl);

          Data := TJSObject.new;
          Methods := TJSObject.new;
          TBlaiseVue.Create('#pwa-test-app', Data, Methods, nil);

          asm
            HasPwaInInstance = Boolean(Data.$pwa);
          end;
          Expect(HasPwaInInstance).ToBe(True);
        end);

      It('tracks install prompt and calls promptInstall when beforeinstallprompt fires', procedure
        var
          PromptCalled: Boolean;
          CanInstallBefore, CanInstallAfter: Boolean;
        begin
          PromptCalled := False;
          asm
            var mockPromptEvt = new Event('beforeinstallprompt');
            mockPromptEvt.prompt = function() { PromptCalled = true; };
            mockPromptEvt.userChoice = Promise.resolve({ outcome: 'accepted' });
            window.dispatchEvent(mockPromptEvt);
          end;

          CanInstallBefore := TBVPwa.CanInstall;
          Expect(CanInstallBefore).ToBe(True);

          TBVPwa.PromptInstall(nil);

          CanInstallAfter := TBVPwa.CanInstall;
          Expect(PromptCalled).ToBe(True);
          Expect(CanInstallAfter).ToBe(False);
        end);

      asm
        it('registers background sync and posts sync config for active service worker', function() {
          var postedType = '';
          var postedEndpoint = '';
          var postedTable = '';
          var syncTagRegistered = '';
          var origSWDesc = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker');
          var mockReg = {
            active: {
              postMessage: function(msg) {
                postedType = msg.type || '';
                postedEndpoint = msg.endpoint || '';
                postedTable = msg.table || '';
              }
            },
            sync: {
              register: function(tag) {
                syncTagRegistered = tag;
                return Promise.resolve();
              }
            }
          };

          Object.defineProperty(navigator, 'serviceWorker', {
            configurable: true,
            value: {
              controller: mockReg.active,
              ready: Promise.resolve(mockReg),
              register: function() { return Promise.resolve(mockReg); },
              addEventListener: function() {}
            }
          });

          return window.$pwa.register('./sw.js', null).then(function() {
            return window.$pwa.requestBackgroundSync('bv-dataset-sync', '/api/orders/apply', 'orders');
          }).then(function(ok) {
            if (origSWDesc) Object.defineProperty(navigator, 'serviceWorker', origSWDesc);
            expect(ok).toBe(true);
            expect(postedType).toBe('BV_PWA_SET_SYNC_CONFIG');
            expect(postedEndpoint).toBe('/api/orders/apply');
            expect(postedTable).toBe('orders');
            expect(syncTagRegistered).toBe('bv-dataset-sync');
          });
        });
      end;

      It('automatically triggers PWA background sync when TBVDataSet saves pending deltas to IndexedDB', procedure
        var
          DS: TBVDataSet;
          CapturedTag, CapturedEndpoint, CapturedTable: string;
          OrigReqSync: JSValue;
        begin
          CapturedTag := '';
          CapturedEndpoint := '';
          CapturedTable := '';

          asm
            OrigReqSync = window.__BV_CORE__.pwa.requestBackgroundSync;
            window.__BV_CORE__.pwa.requestBackgroundSync = function(tag, ep, tbl) {
              CapturedTag = tag || '';
              CapturedEndpoint = ep || '';
              CapturedTable = tbl || '';
              return Promise.resolve(true);
            };
          end;

          DS := TBVDataSet.Create;
          try
            DS.TableName := 'invoices';
            DS.AddField('total', ftFloat);
            asm
              DS.FAutoSyncEndpoint = '/api/invoices/apply';
            end;
            DS.Append;
            DS.FieldByName('total').AsFloat := 199.90;
            DS.Post;
            DS.SaveToIndexedDB('invoices', nil, nil);
          finally
            asm
              window.__BV_CORE__.pwa.requestBackgroundSync = OrigReqSync;
            end;
          end;

          Expect(CapturedTag).ToBe('bv-dataset-sync');
          Expect(CapturedEndpoint).ToBe('/api/invoices/apply');
          Expect(CapturedTable).ToBe('invoices');
        end);

      asm
        it('handles ClearCaches gracefully without throwing', function() {
          var deletedCount = -1;
          var origCaches = window.caches;
          window.caches = {
            keys: function() { return Promise.resolve(['bv-static-v1', 'bv-runtime-v1']); },
            delete: function() { return Promise.resolve(true); }
          };
          return window.$pwa.clearCaches(function(n) { deletedCount = n; }).then(function(resCount) {
            window.caches = origCaches;
            expect(deletedCount).toBe(2);
            expect(resCount).toBe(2);
          });
        });
      end;
    end);
end.
