program scoped_css_test;

{$mode objfpc}

uses JS, Web, BVTestUtils, uScopedAlpha, uScopedBeta;

var
  AlphaWrap, BetaWrap: TWrapper;
  StyleEls: TJSNodeList;
  AlphaScope, BetaScope, AlphaCss, GlobalCss: string;
  I: Integer;

function ExtractScopeAttr(El: TJSElement): string;
var
  k: Integer;
  nm: string;
begin
  Result := '';
  if (El = nil) or (El.attributes = nil) then Exit;
  for k := 0 to El.attributes.length - 1 do
  begin
    nm := El.attributes.item(k).name;
    if Pos('data-v-', nm) = 1 then
      Exit(nm);
  end;
end;

begin
  Register_uScopedAlpha;
  Register_uScopedBeta;
  // Calling twice must not duplicate <style data-bv-scope="...">
  Register_uScopedAlpha;

  Describe('SFC <style scoped> isolation', procedure
    begin
      It('assigns distinct data-v-* scope attributes to components sharing the same classes', procedure
        begin
          AlphaWrap := Mount('scoped-alpha');
          BetaWrap := Mount('scoped-beta');

          AlphaScope := ExtractScopeAttr(AlphaWrap.Find('.btn'));
          BetaScope := ExtractScopeAttr(BetaWrap.Find('.btn'));

          Expect(Pos('data-v-', AlphaScope) = 1).ToBe(True);
          Expect(Pos('data-v-', BetaScope) = 1).ToBe(True);
          Expect(AlphaScope <> BetaScope).ToBe(True);

          // Self-closing <input />, conditional v-if element, and child root fallthrough receive AlphaScope
          Expect(AlphaWrap.Find('.field').hasAttribute(AlphaScope)).ToBe(True);
          Expect(AlphaWrap.Find('.cond').hasAttribute(AlphaScope)).ToBe(True);
          Expect(AlphaWrap.Find('.nested-beta').hasAttribute(AlphaScope)).ToBe(True);
          Expect(AlphaWrap.Find('.nested-beta').hasAttribute(BetaScope)).ToBe(True);
          Expect(AlphaWrap.Find('.btn').getAttribute('disabled')).ToBe(nil);
        end);

      It('rewrites scoped selectors, pseudo-elements, :deep, and @media without scoping @keyframes or global <style>', procedure
        begin
          StyleEls := document.head.querySelectorAll('style[data-bv-scope]');
          Expect(StyleEls.length).ToBe(2);

          AlphaCss := document.head.querySelector('style[data-bv-scope="' + AlphaScope + '"]').textContent;

          Expect(AlphaCss).ToContain('.btn[' + AlphaScope + ']');
          Expect(AlphaCss).ToContain('.btn[' + AlphaScope + ']:hover');
          Expect(AlphaCss).ToContain('.card > .btn[' + AlphaScope + ']::after');
          Expect(AlphaCss).ToContain('.card[' + AlphaScope + '] .child-inner');
          Expect(AlphaCss).ToContain('@media (min-width: 100px)');
          Expect(AlphaCss).ToContain('.card[' + AlphaScope + ']');
          // Keyframes stops must never get [data-v-*]
          Expect(AlphaCss).ToContain('0% { opacity: 0; }');
          Expect(AlphaCss).ToContain('100% { opacity: 1; }');
          Expect(AlphaCss).NotToContain('0%[');

          // Global <style> stays unscoped in a separate <style> tag
          GlobalCss := '';
          StyleEls := document.head.querySelectorAll('style');
          for I := 0 to StyleEls.length - 1 do
          begin
            if not TJSElement(StyleEls[I]).hasAttribute('data-bv-scope') then
              GlobalCss := GlobalCss + ' ' + StyleEls[I].textContent;
          end;
          Expect(GlobalCss).ToContain('.global-badge');
          Expect(GlobalCss).NotToContain('data-v-');

          // Scoped CSS selector from Alpha only matches Alpha DOM nodes, never Beta
          AlphaWrap := Mount('scoped-alpha');
          BetaWrap := Mount('scoped-beta');
          Expect(window.getComputedStyle(AlphaWrap.Find('.btn')).getPropertyValue('color')).ToBe('rgb(255, 0, 0)');
          Expect(window.getComputedStyle(BetaWrap.Find('.btn')).getPropertyValue('color')).ToBe('rgb(0, 128, 0)');
          Expect(document.querySelectorAll('.btn[' + AlphaScope + ']').length > 0).ToBe(True);
          Expect(BetaWrap.Find('.btn').matches('.btn[' + AlphaScope + ']')).ToBe(False);
          Expect(AlphaWrap.Find('.btn').matches('.btn[' + BetaScope + ']')).ToBe(False);
        end);
    end);
end.
