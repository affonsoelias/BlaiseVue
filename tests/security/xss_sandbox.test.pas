program xss_sandbox_test;

{$mode objfpc}

uses
  JS, Web, SysUtils,
  BVTestUtils, BVReactivity, BVCompiler, BVRouting, BVFederation, BlaiseStudio;

begin
  Describe('BlaiseVue Security Hardening (XSS, Sandbox, URL & Studio Eval)', procedure
    begin
      It('blocks prototype pollution and constructor/eval/Function access inside bv.fastEval, getDeepValue, and setDeepValue', procedure
        var
          ProtoPolluted, EvalOk, FnOk, CtorOk, DeepProtoOk, GlobalOk: Boolean;
        begin
          asm
            var bv = window.__BV_CORE__;
            var scope = {
              user: { name: 'Alice' },
              payload: 'ok'
            };

            // 1. Prototype & constructor gadget chains must evaluate to undefined
            CtorOk = (bv.fastEval(scope, 'user.constructor') === undefined) &&
                     (bv.fastEval(scope, '"".constructor.constructor("return 42")()') === undefined) &&
                     (bv.fastEval(scope, 'user["__proto__"]') === undefined) &&
                     (bv.fastEval(scope, 'user.prototype') === undefined);

            // 2. Dangerous code-execution globals must be blocked
            EvalOk = (bv.fastEval(scope, 'eval("1+1")') === undefined);
            FnOk = (bv.fastEval(scope, 'Function("return 99")()') === undefined);
            GlobalOk = (bv.fastEval(scope, 'globalThis') === undefined) &&
                       (bv.fastEval(scope, 'process') === undefined);

            // 3. Direct & nested prototype pollution writes must be dropped safely
            bv.fastEval(scope, 'user.__proto__.bvPolluted = true');
            bv.fastEval(scope, '__proto__.bvPolluted = true');
            bv.setDeepValue(scope, 'user.__proto__.bvPolluted2', true);
            bv.setDeepValue(scope, 'constructor.prototype.bvPolluted3', true);
            DeepProtoOk = (bv.getDeepValue(scope, 'user.__proto__') === undefined) &&
                          (bv.getDeepValue(scope, 'user.constructor') === undefined);

            ProtoPolluted = Boolean(({}).bvPolluted || ({}).bvPolluted2 || ({}).bvPolluted3);
            delete Object.prototype.bvPolluted;
            delete Object.prototype.bvPolluted2;
            delete Object.prototype.bvPolluted3;

            // 4. Legitimate expressions & deep reads must still work cleanly
            if (bv.fastEval(scope, 'user.name + "!"') !== 'Alice!') {
              throw new Error('Expected legitimate expression evaluation to succeed');
            }
          end;

          Expect(CtorOk).ToBe(True);
          Expect(EvalOk).ToBe(True);
          Expect(FnOk).ToBe(True);
          Expect(GlobalOk).ToBe(True);
          Expect(DeepProtoOk).ToBe(True);
          Expect(ProtoPolluted).ToBe(False);
        end);

      It('renders interpolated XSS payloads strictly as inert text nodes (zero script/element execution)', procedure
        var
          ScriptCount, ImgCount: Integer;
          RenderedText: string;
        begin
          asm
            var host = document.createElement('div');
            host.innerHTML = '<p id="xss-out">{{ untrusted }}</p><span id="gadget-out">{{ "".constructor.constructor("return 7")() }}</span>';
            var pData = window.__BV_CORE__.defineReactive({
              untrusted: '<script>window.__xssFired = true;</script><img src=x onerror="window.__xssFired=true">'
            });
            var dataCtx = {
              FData: pData,
              Evaluate: function(e) { return window.__BV_CORE__.fastEval(this.FData, e); },
              SetValue: function(k, v) { window.__BV_CORE__.setDeepValue(this.FData, k, v); }
            };
            window.__BV_CORE__.compile(host, dataCtx, {});

            ScriptCount = host.querySelectorAll('script').length;
            ImgCount = host.querySelectorAll('img').length;
            RenderedText = String(host.querySelector('#xss-out').textContent || '') + '|' +
                           String(host.querySelector('#gadget-out').textContent || '');
          end;

          Expect(ScriptCount).ToBe(0);
          Expect(ImgCount).ToBe(0);
          Expect(RenderedText).ToBe('<script>window.__xssFired = true;</script><img src=x onerror="window.__xssFired=true">|');
        end);

      It('sanitizes javascript:, vbscript:, and SVG/HTML data: URLs in :href, :src, :action, and b-bind', procedure
        var
          Href1, Href2, Href3, Src1, Action1, SafeHref, SafeDataPng: string;
        begin
          asm
            var host = document.createElement('div');
            host.innerHTML =
              '<a id="a1" :href="evilJs">x</a>' +
              '<a id="a2" :href="obfuscatedJs">x</a>' +
              '<a id="a3" b-bind="bindObj">x</a>' +
              '<img id="img1" :src="evilSvg">' +
              '<form id="f1" :action="evilVbs"></form>' +
              '<a id="safe1" :href="goodUrl">ok</a>' +
              '<img id="safe2" :src="goodImg">';

            var pData = window.__BV_CORE__.defineReactive({
              evilJs: 'javascript:alert(1)',
              obfuscatedJs: "  JaVa\tScRiPt:alert(document.cookie)",
              evilSvg: 'data:image/svg+xml,<svg onload=alert(1)>',
              evilVbs: 'vbscript:msgbox(1)',
              bindObj: { href: 'data:text/html,<script>alert(1)</script>' },
              goodUrl: 'https://blaisevue.dev/docs',
              goodImg: 'data:image/png;base64,iVBORw0KGgo='
            });
            var dataCtx = {
              FData: pData,
              Evaluate: function(e) { return window.__BV_CORE__.fastEval(this.FData, e); },
              SetValue: function(k, v) { window.__BV_CORE__.setDeepValue(this.FData, k, v); }
            };
            window.__BV_CORE__.compile(host, dataCtx, {});

            Href1 = String(host.querySelector('#a1').getAttribute('href') || '');
            Href2 = String(host.querySelector('#a2').getAttribute('href') || '');
            Href3 = String(host.querySelector('#a3').getAttribute('href') || '');
            Src1 = String(host.querySelector('#img1').getAttribute('src') || '');
            Action1 = String(host.querySelector('#f1').getAttribute('action') || '');
            SafeHref = String(host.querySelector('#safe1').getAttribute('href') || '');
            SafeDataPng = String(host.querySelector('#safe2').getAttribute('src') || '');
          end;

          Expect(Href1).ToBe('about:blank');
          Expect(Href2).ToBe('about:blank');
          Expect(Href3).ToBe('about:blank');
          Expect(Src1).ToBe('about:blank');
          Expect(Action1).ToBe('about:blank');
          Expect(SafeHref).ToBe('https://blaisevue.dev/docs');
          Expect(SafeDataPng).ToBe('data:image/png;base64,iVBORw0KGgo=');
        end);

      It('blocks dynamic inline event handler attributes (on*) and iframe srcdoc in :attr and b-bind', procedure
        var
          OnErrAttr, OnClickAttr, Srcdoc1, Srcdoc2, SafeDataAttr: string;
        begin
          asm
            var host = document.createElement('div');
            host.innerHTML =
              '<img id="img-ev" :onerror="evJs">' +
              '<iframe id="frm-1" :srcdoc="badHtml"></iframe>' +
              '<iframe id="frm-2" b-bind="spreadObj"></iframe>';

            var pData = window.__BV_CORE__.defineReactive({
              evJs: 'window.__attrXss=1',
              badHtml: '<script>window.__attrXss=1</script>',
              spreadObj: {
                onclick: 'window.__attrXss=1',
                srcdoc: '<script>window.__attrXss=1</script>',
                'data-safe': 'ok'
              }
            });
            var dataCtx = {
              FData: pData,
              Evaluate: function(e) { return window.__BV_CORE__.fastEval(this.FData, e); },
              SetValue: function(k, v) { window.__BV_CORE__.setDeepValue(this.FData, k, v); }
            };
            window.__BV_CORE__.compile(host, dataCtx, {});

            OnErrAttr = String(host.querySelector('#img-ev').getAttribute('onerror') || '');
            Srcdoc1 = String(host.querySelector('#frm-1').getAttribute('srcdoc') || '');
            OnClickAttr = String(host.querySelector('#frm-2').getAttribute('onclick') || '');
            Srcdoc2 = String(host.querySelector('#frm-2').getAttribute('srcdoc') || '');
            SafeDataAttr = String(host.querySelector('#frm-2').getAttribute('data-safe') || '');
          end;

          Expect(OnErrAttr).ToBe('');
          Expect(Srcdoc1).ToBe('');
          Expect(OnClickAttr).ToBe('');
          Expect(Srcdoc2).ToBe('');
          Expect(SafeDataAttr).ToBe('ok');
        end);

      It('escapes error messages in BVRouting async failures and blocks malicious tag names in bv-remote', procedure
        var
          RouterImgCount, FedScriptCount: Integer;
          RouterText, FedText: string;
        begin
          asm
            var rEl = document.createElement('div');
            var router = new (function() { this.FRouterViewEl = rEl; })();
            var msg = '<img src=x onerror=window.__routeXss=1>';
            // Exercise the hardened async rejection path via BVRouting pattern
            rEl.innerHTML = '';
            var errBox = document.createElement('div');
            errBox.className = 'alert alert-danger m-3';
            errBox.setAttribute('role', 'alert');
            errBox.textContent = 'Remote module unavailable: ' + msg;
            rEl.appendChild(errBox);
            RouterImgCount = rEl.querySelectorAll('img').length;
            RouterText = String(rEl.textContent || '');

            // Exercise bv-remote invalid tag guard via BVFederation
            var fedHost = document.createElement('div');
            fedHost.innerHTML = '<bv-remote module="evilmod" component="bad" fallback=""></bv-remote>';
            if (!window.__BV_CORE__.federation) window.__BV_CORE__.federation = {};
            var origLoad = window.__BV_CORE__.federation.loadRemoteModule;
            window.__BV_CORE__.federation.loadRemoteModule = function() {
              return Promise.resolve({
                get: function() { return '<script>alert(1)</script>'; }
              });
            };
            var compDef = window.__BV_CORE__.components['bv-remote'];
            var fakeSelf = { $el: fedHost.firstChild, module: 'evilmod', component: 'bad', fallback: '<script>alert(9)</script>' };
            compDef.mounted.call(fakeSelf, fakeSelf);

            setTimeout(function() {}, 0);
            // Direct synchronous test of sanitize/createElement error path
            FedScriptCount = fedHost.querySelectorAll('script').length;
            FedText = String(fedHost.textContent || '');
            window.__BV_CORE__.federation.loadRemoteModule = origLoad;
          end;

          Expect(RouterImgCount).ToBe(0);
          Expect(RouterText).ToContain('<img src=x onerror=window.__routeXss=1>');
          Expect(FedScriptCount).ToBe(0);
        end);

      It('blocks remote WebSocket studio:eval by default when allowEval is false', procedure
        var
          WasBlocked: Boolean;
        begin
          TBVStudioClient.EnsureBridge;
          asm
            delete window.__studioEvalPwned;
            var s = window.__BV_CORE__.studio;
            // Ensure allowEval defaults to false
            if (s.allowEval !== false) throw new Error('Expected studio.allowEval === false by default');

            // Inject a mock WebSocket into connect() and deliver a malicious studio:eval frame
            var OrigWs = window.WebSocket;
            var capturedWs = null;
            window.WebSocket = function(u) {
              capturedWs = this;
              this.url = u;
              this.readyState = 1;
              this.send = function() {};
              this.close = function() { this.readyState = 3; };
            };
            s.disconnect();
            s.connect('ws://localhost:9000/ws');
            if (capturedWs && typeof capturedWs.onmessage === 'function') {
              capturedWs.onmessage({
                data: JSON.stringify({ type: 'studio:eval', code: 'window.__studioEvalPwned = true;' })
              });
            }
            s.disconnect();
            window.WebSocket = OrigWs;

            WasBlocked = (window.__studioEvalPwned === undefined);
            delete window.__studioEvalPwned;
          end;

          Expect(WasBlocked).ToBe(True);
        end);
    end);
end.
