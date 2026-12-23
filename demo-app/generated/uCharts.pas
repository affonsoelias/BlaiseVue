unit uCharts;

{$mode objfpc}
{$modeswitch externalclass}
{$COPERATORS ON}

interface

uses JS, Web, SysUtils, BVComponents, BVReactivity, BVDataSet, BVPascalDX, BlaiseCharts;

procedure Register_uCharts;

implementation

type
  TComponentThis = class external name 'Object' (TJSObject)
    universalType: string;
    clickedPointInfo: string;
    currentPalette: string;
    isDarkMode: Boolean;
  end;

procedure Register_uCharts;
var
  comp: TJSObject;
  m: TJSObject;
  _styleEl: TJSHTMLElement;
begin
  _styleEl := TJSHTMLElement(document.createElement('style'));
  _styleEl.textContent := '.chart-dashboard {     padding: 24px 0;     background: transparent;     min-height: 100vh;     box-sizing: border-box;   }   .header-card {     background: var(--bv-surface);     padding: 24px 28px;     border-radius: 14px;     box-shadow: var(--bv-shadow);     margin-bottom: 24px;     border: 1px solid var(--bv-border);     box-sizing: border-box;   }   .universal-card {     background: var(--bv-surface);     border: 1px solid var(--bv-border);     border-top: 4px solid #3b82f6;     box-sizing: border-box;     width: 100%;     min-width: 0;     overflow: hidden;   }   .chart-grid {     display: grid;     grid-template-columns: repeat(auto-fit, minmax(min(100%, 460px), 1fr));     gap: 24px;     width: 100%;   }   .chart-item {     background: var(--bv-surface);     padding: 20px 24px;     border-radius: 14px;     box-shadow: var(--bv-shadow);     border: 1px solid var(--bv-border);     display: flex;     flex-direction: column;     min-width: 0;     box-sizing: border-box;     width: 100%;     overflow: hidden;   }   .chart-header-row {     display: flex;     justify-content: space-between;     align-items: center;     width: 100%;     margin-bottom: 16px;     padding-bottom: 12px;     border-bottom: 1px solid var(--bv-border);     box-sizing: border-box;   }   .chart-item h3 {     margin: 0;     font-size: 1.05rem;     font-weight: 600;     color: var(--bv-text);   }   .badge-type {     font-size: 0.75rem;     padding: 4px 8px;     background: var(--bv-surface-subtle);     color: var(--bv-text-muted);     border: 1px solid var(--bv-border);     border-radius: 6px;     font-weight: 600;     text-transform: uppercase;   }   .btn-type-pill {     background: var(--bv-surface-subtle);     border: 1px solid var(--bv-border);     color: var(--bv-text);     padding: 5px 10px;     border-radius: 6px;     font-size: 0.8rem;     font-weight: 500;     cursor: pointer;     transition: all 0.15s ease;   }   .btn-type-pill:hover {     background: #3b82f6;     color: #ffffff;     border-color: #3b82f6;   }    .chart-info-banner {     margin-top: 18px;     padding: 10px 16px;     background: #e0f2fe;     border-left: 4px solid #0284c7;     border-radius: 6px;     font-size: 0.9rem;     color: #0369a1;     text-align: left;   }    .chart-dashboard.charts-dark .chart-info-banner,   html[data-bs-theme="dark"] .chart-info-banner,   html.theme-dark .chart-info-banner,   body.theme-dark .chart-info-banner {     background: rgba(14, 165, 233, 0.16);     border-left-color: #38bdf8;     color: #e0f2fe;   }    .chart-dashboard.charts-dark .chart-info-banner strong,   html[data-bs-theme="dark"] .chart-info-banner strong,   html.theme-dark .chart-info-banner strong,   body.theme-dark .chart-info-banner strong {     color: #7dd3fc;   }    /* Dark Mode Dashboard Styles */   .chart-dashboard.charts-dark {     --bv-text: #f8fafc;     --bv-text-muted: #94a3b8;     --bv-surface: #1e293b;     --bv-surface-subtle: #334155;     --bv-border: #334155;     background: #0f172a;     color: #f8fafc;   }   .chart-dashboard.charts-dark .header-card {     background: #1e293b;     border-color: #334155;     box-shadow: 0 4px 16px rgba(0,0,0,0.4);   }   .chart-dashboard.charts-dark .header-card h1 {     color: #f8fafc !important;   }   .chart-dashboard.charts-dark .header-card p {     color: #94a3b8 !important;   }   .chart-dashboard.charts-dark .universal-card,   .chart-dashboard.charts-dark .chart-item {     background: #1e293b;     border-color: #334155;     box-shadow: 0 4px 16px rgba(0,0,0,0.4);   }   .chart-dashboard.charts-dark .chart-item h3 {     color: #f1f5f9;   }   .chart-dashboard.charts-dark .chart-header-row {     border-bottom-color: #334155;   }   .chart-dashboard.charts-dark .chart-header-row p {     color: #94a3b8 !important;   }   .chart-dashboard.charts-dark .badge-type {     background: #334155;     color: #cbd5e1;   }   .chart-dashboard.charts-dark .btn-type-pill {     background: #1e293b;     border-color: #475569;     color: #cbd5e1;   }   .chart-dashboard.charts-dark .btn-type-pill:hover {     background: #3b82f6;     color: #ffffff;     border-color: #3b82f6;   }';
  document.head.appendChild(_styleEl);
  comp := TJSObject.new;
  comp['template'] :=
    '  <div class="chart-dashboard" :class="{ ''charts-dark'': isDarkMode }">' +
    '    <div class="header-card">' +
    '      <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 15px;">' +
    '        <div style="text-align: left;">' +
    '          <h1 style="margin: 0; font-size: 1.8rem; font-weight: 700; color: var(--bv-text);">' +
    '            📊 BlaiseCharts - Data Visualization Suite' +
    '          </h1>' +
    '          <p style="margin: 6px 0 0 0; color: var(--bv-text-muted); font-size: 0.95rem;">' +
    '            Official hardware-accelerated reactive charting suite via HTML5 Canvas (Chart.js), with strongly-typed Object Pascal data models (<strong>packages/blaise-charts</strong>).' +
    '          </p>' +
    '        </div>' +
    '        <div style="display: flex; gap: 10px; flex-wrap: wrap;">' +
    '          <bv-btn variant="primary" @click="randomizeData">🎲 Randomize Data</bv-btn>' +
    '          <bv-btn variant="secondary" @click="togglePalette">🎨 Cycle Palette ({{ currentPalette }})</bv-btn>' +
    '          <bv-btn variant="dark" @click="toggleDarkMode">🌓 {{ isDarkMode ? ''Light Mode'' : ''Dark Mode'' }}</bv-btn>' +
    '        </div>' +
    '      </div>' +
    '' +
    '      <div b-if="clickedPointInfo" class="chart-info-banner">' +
    '        <strong>🎯 Selected Data Point:</strong> {{ clickedPointInfo }}' +
    '      </div>' +
    '    </div>' +
    '' +
    '    <!-- 1. FEATURED: Universal <bv-chart> with Dynamic Type Switching -->' +
    '    <div class="chart-item universal-card" style="margin-bottom: 24px;">' +
    '      <div class="chart-header-row">' +
    '        <div>' +
    '          <h3>🌟 &lt;bv-chart&gt; - Universal Chart Component</h3>' +
    '          <p style="margin: 4px 0 0 0; font-size: 0.85rem; color: var(--bv-text-muted);">' +
    '            A single reactive component capable of rendering any chart geometry dynamically via prop <code>:type="{{ universalType }}"</code>:' +
    '          </p>' +
    '        </div>' +
    '        <div style="display: flex; gap: 6px; flex-wrap: wrap;">' +
    '          <button class="btn-type-pill" @click="setUniversalType(''bar'')">📊 Bar</button>' +
    '          <button class="btn-type-pill" @click="setUniversalType(''line'')">📈 Line</button>' +
    '          <button class="btn-type-pill" @click="setUniversalType(''pie'')">🍕 Pie</button>' +
    '          <button class="btn-type-pill" @click="setUniversalType(''doughnut'')">🍩 Doughnut</button>' +
    '          <button class="btn-type-pill" @click="setUniversalType(''radar'')">🕸️ Radar</button>' +
    '          <button class="btn-type-pill" @click="setUniversalType(''polarArea'')">❄️ Polar</button>' +
    '        </div>' +
    '      </div>' +
    '      <bv-chart :type="universalType" :data="barData" :options="chartOptions" height="340px" @chart-click="onPointClick"></bv-chart>' +
    '    </div>' +
    '' +
    '    <!-- 2. GRID: Specialized BlaiseCharts Components -->' +
    '    <div class="chart-grid">' +
    '      <!-- 2.1 Bar / Column (bv-bar-chart) -->' +
    '      <div class="chart-item">' +
    '        <div class="chart-header-row">' +
    '          <h3>📊 Quarterly Revenue (&lt;bv-bar-chart&gt;)</h3>' +
    '          <span class="badge-type">Bar / Column</span>' +
    '        </div>' +
    '        <bv-bar-chart :data="barData" :options="chartOptions" height="300px" @chart-click="onPointClick"></bv-bar-chart>' +
    '      </div>' +
    '' +
    '      <!-- 2.2 Line & Spline Trends (bv-line-chart) -->' +
    '      <div class="chart-item">' +
    '        <div class="chart-header-row">' +
    '          <h3>📈 Active WebSocket Connections (&lt;bv-line-chart&gt;)</h3>' +
    '          <span class="badge-type">Spline Line</span>' +
    '        </div>' +
    '        <bv-line-chart :data="lineData" :options="chartOptions" height="300px" @chart-click="onPointClick"></bv-line-chart>' +
    '      </div>' +
    '' +
    '      <!-- 2.3 Proportional Pie (bv-pie-chart) -->' +
    '      <div class="chart-item">' +
    '        <div class="chart-header-row">' +
    '          <h3>🍕 Traffic Distribution by Platform (&lt;bv-pie-chart&gt;)</h3>' +
    '          <span class="badge-type">Pie Chart</span>' +
    '        </div>' +
    '        <bv-pie-chart :data="pieData" :options="pieOptions" height="300px" @chart-click="onPointClick"></bv-pie-chart>' +
    '      </div>' +
    '' +
    '      <!-- 2.4 Doughnut (bv-doughnut-chart) -->' +
    '      <div class="chart-item">' +
    '        <div class="chart-header-row">' +
    '          <h3>🍩 Supported Deployment Runtimes (&lt;bv-doughnut-chart&gt;)</h3>' +
    '          <span class="badge-type">Doughnut</span>' +
    '        </div>' +
    '        <bv-doughnut-chart :data="doughnutData" :options="pieOptions" height="300px" @chart-click="onPointClick"></bv-doughnut-chart>' +
    '      </div>' +
    '' +
    '      <!-- 2.5 Polar Area (bv-polar-area-chart) -->' +
    '      <div class="chart-item">' +
    '        <div class="chart-header-row">' +
    '          <h3>❄️ Resource Allocation Matrix (&lt;bv-polar-area-chart&gt;)</h3>' +
    '          <span class="badge-type">Polar Area</span>' +
    '        </div>' +
    '        <bv-polar-area-chart :data="pieData" :options="pieOptions" height="300px" @chart-click="onPointClick"></bv-polar-area-chart>' +
    '      </div>' +
    '' +
    '      <!-- 2.6 Radar Matrix (bv-radar-chart) -->' +
    '      <div class="chart-item">' +
    '        <div class="chart-header-row">' +
    '          <h3>🕸️ Framework Performance Benchmark (&lt;bv-radar-chart&gt;)</h3>' +
    '          <span class="badge-type">Radar Matrix</span>' +
    '        </div>' +
    '        <bv-radar-chart :data="radarData" :options="chartOptions" height="300px" @chart-click="onPointClick"></bv-radar-chart>' +
    '      </div>' +
    '    </div>' +
    '  </div>';

  comp['data'] := function(): TJSObject
  var d: TJSObject;
  begin
    d := TJSObject.new;
    d['chartOptions'] := null;
    d['pieOptions'] := null;
    d['barData'] := null;
    d['lineData'] := null;
    d['pieData'] := null;
    d['doughnutData'] := null;
    d['radarData'] := null;
    d['universalType'] := 'bar';
    d['clickedPointInfo'] := '';
    d['currentPalette'] := 'Emerald';
    d['isDarkMode'] := False;
    Result := d;
  end;


  m := TJSObject.new;
  m['initCharts'] := procedure(_this: TJSObject)

    var
      BarModel, LineModel, PieModel, DoughnutModel, RadarModel: TBVChartData;
      OptsModel, PieOptsModel: TBVChartOptions;
    begin
      // 1. Chart Options
      OptsModel := TBVChartOptions.Create;
      OptsModel.Responsive(True)
      .MaintainAspectRatio(False)
      .Legend('top')
      .Tooltip(True)
      .Scales(True, True, True);
      _this['chartOptions'] := OptsModel.ToJS;
      PieOptsModel := TBVChartOptions.Create;
      PieOptsModel.Responsive(True)
      .MaintainAspectRatio(False)
      .Legend('bottom');
      _this['pieOptions'] := PieOptsModel.ToJS;
      // 2. Bar Chart Data (Typed TBVChartData)
      BarModel := TBVChartData.Create;
      BarModel.Labels(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']);
      BarModel.AddDataset('Revenue 2026', [14500, 21800, 18900, 27400, 31200, 42000], 'rgba(16, 185, 129, 0.6)', '#10b981');
      BarModel.AddDataset('Target 2026',  [12000, 18000, 20000, 25000, 30000, 38000], 'rgba(59, 130, 246, 0.5)', '#3b82f6');
      _this['barData'] := BarModel.ToJS;
      // 3. Line Chart Data (Typed TBVChartData)
      LineModel := TBVChartData.Create;
      LineModel.Labels(['00:00', '04:00', '08:00', '12:00', '16:00', '20:00']);
      LineModel.AddDataset('WebSocket Connections', [320, 180, 840, 1920, 2450, 1880], 'rgba(99, 102, 241, 0.2)', '#6366f1')
      .Fill(True)
      .Tension(0.35)
      .PointRadius(5);
      _this['lineData'] := LineModel.ToJS;
      // 4. Pie Chart Data (Typed Multi-Color)
      PieModel := TBVChartData.Create;
      PieModel.Labels(['Web (SPA)', 'Desktop (WebUI)', 'Mobile (Capacitor)', 'Backend REST']);
      PieModel.AddMultiColorDataset('Requests', [45, 25, 20, 10], ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6']);
      _this['pieData'] := PieModel.ToJS;
      // 5. Doughnut Chart Data
      DoughnutModel := TBVChartData.Create;
      DoughnutModel.Labels(['Windows x64', 'Linux ARM/x64', 'Android', 'macOS']);
      DoughnutModel.AddMultiColorDataset('Installations', [52, 28, 14, 6], ['#06b6d4', '#10b981', '#ec4899', '#f59e0b']);
      _this['doughnutData'] := DoughnutModel.ToJS;
      // 6. Radar Chart Data
      RadarModel := TBVChartData.Create;
      RadarModel.Labels(['Speed', 'Pascal Typing', 'Reactivity', 'Low Memory', 'Full-Stack', 'Multiplatform']);
      RadarModel.AddDataset('BlaiseVue Core', [98, 100, 95, 92, 97, 96], 'rgba(16, 185, 129, 0.3)', '#10b981')
      .Fill(True);
      _this['radarData'] := RadarModel.ToJS;
    end;
    
  m['setUniversalType'] := procedure(_this: TJSObject; newType: string)

    begin
      TComponentThis(_this).universalType := newType;
      TComponentThis(_this).clickedPointInfo := 'Chart type dynamically switched to: ' + newType;
    end;
    
  m['toggleDarkMode'] := procedure(_this: TJSObject)

    var
      NewDark: Boolean;
    begin
      NewDark := not TComponentThis(_this).isDarkMode;
      TComponentThis(_this).isDarkMode := NewDark;
      UpdateChartDarkMode(_this['chartOptions'], NewDark);
      UpdateChartDarkMode(_this['pieOptions'], NewDark);
      _this['chartOptions'] := ObjectAssign(NewObject, _this['chartOptions']);
      _this['pieOptions'] := ObjectAssign(NewObject, _this['pieOptions']);
      if NewDark then
        TComponentThis(_this).clickedPointInfo := 'Dark mode activated for charts!'
      else
        TComponentThis(_this).clickedPointInfo := 'Light mode activated for charts!';
    end;
    
  m['randomizeData'] := procedure(_this: TJSObject)

    var
      NewData: TJSArray;
      i, Val: Integer;
      Datasets: TJSArray;
      Ds0: TJSObject;
    begin
      NewData := TJSArray.new;
      for i := 0 to 5 do
      begin
        Val := 10000 + Random(35000);
        NewData.push(Val);
      end;
      if _this['barData'] <> nil then
      begin
        Datasets := TJSArray(TJSObject(_this['barData'])['datasets']);
        if (Datasets <> nil) and (Datasets.Length > 0) then
        begin
          Ds0 := TJSObject(Datasets[0]);
          Ds0['data'] := NewData;
          _this['barData'] := ObjectAssign(NewObject, _this['barData']);
        end;
      end;
      TComponentThis(_this).clickedPointInfo := 'Dataset values randomized!';
    end;
    
  m['togglePalette'] := procedure(_this: TJSObject)

    var
      Pal, PalBorder: TJSArray;
      Cur: string;
      Datasets: TJSArray;
    begin
      Cur := TComponentThis(_this).currentPalette;
      if Cur = 'Emerald' then
        TComponentThis(_this).currentPalette := 'Sunset'
      else if Cur = 'Sunset' then
        TComponentThis(_this).currentPalette := 'Cyberpunk'
      else if Cur = 'Cyberpunk' then
        TComponentThis(_this).currentPalette := 'Neon'
      else
        TComponentThis(_this).currentPalette := 'Emerald';
      Pal := TBVChartPalette.GetPalette(TComponentThis(_this).currentPalette, 0.65);
      PalBorder := TBVChartPalette.GetPalette(TComponentThis(_this).currentPalette, 1.0);
      // 1. Bar Data (Universal <bv-chart> and <bv-bar-chart>)
      if _this['barData'] <> nil then
      begin
        Datasets := TJSArray(TJSObject(_this['barData'])['datasets']);
        if (Datasets <> nil) and (Datasets.Length > 0) then
        begin
          TJSObject(Datasets[0])['backgroundColor'] := Pal[0];
          TJSObject(Datasets[0])['borderColor'] := PalBorder[0];
          if Datasets.Length > 1 then
          begin
            TJSObject(Datasets[1])['backgroundColor'] := Pal[1];
            TJSObject(Datasets[1])['borderColor'] := PalBorder[1];
          end;
          _this['barData'] := ObjectAssign(NewObject, _this['barData']);
        end;
      end;
      // 2. Line Data
      if _this['lineData'] <> nil then
      begin
        Datasets := TJSArray(TJSObject(_this['lineData'])['datasets']);
        if (Datasets <> nil) and (Datasets.Length > 0) then
        begin
          TJSObject(Datasets[0])['backgroundColor'] := Pal[2];
          TJSObject(Datasets[0])['borderColor'] := PalBorder[2];
          _this['lineData'] := ObjectAssign(NewObject, _this['lineData']);
        end;
      end;
      // 3. Pie Data
      if _this['pieData'] <> nil then
      begin
        Datasets := TJSArray(TJSObject(_this['pieData'])['datasets']);
        if (Datasets <> nil) and (Datasets.Length > 0) then
        begin
          TJSObject(Datasets[0])['backgroundColor'] := Pal;
          TJSObject(Datasets[0])['borderColor'] := PalBorder;
          _this['pieData'] := ObjectAssign(NewObject, _this['pieData']);
        end;
      end;
      // 4. Doughnut Data
      if _this['doughnutData'] <> nil then
      begin
        Datasets := TJSArray(TJSObject(_this['doughnutData'])['datasets']);
        if (Datasets <> nil) and (Datasets.Length > 0) then
        begin
          TJSObject(Datasets[0])['backgroundColor'] := Pal;
          TJSObject(Datasets[0])['borderColor'] := PalBorder;
          _this['doughnutData'] := ObjectAssign(NewObject, _this['doughnutData']);
        end;
      end;
      // 5. Radar Data
      if _this['radarData'] <> nil then
      begin
        Datasets := TJSArray(TJSObject(_this['radarData'])['datasets']);
        if (Datasets <> nil) and (Datasets.Length > 0) then
        begin
          TJSObject(Datasets[0])['backgroundColor'] := Pal[0];
          TJSObject(Datasets[0])['borderColor'] := PalBorder[0];
          _this['radarData'] := ObjectAssign(NewObject, _this['radarData']);
        end;
      end;
      TComponentThis(_this).clickedPointInfo := 'Palette updated to: ' + TComponentThis(_this).currentPalette;
    end;
    
  m['onPointClick'] := procedure(_this: TJSObject; ev: JSValue)

    var
      Lbl, Val, DsIdx: string;
    begin
      if Boolean(ev) and (GetFieldStr(ev, 'label') <> '') then
      begin
        Lbl := GetFieldStr(ev, 'label');
        Val := GetFieldStr(ev, 'value');
        DsIdx := IntToStr(GetFieldInt(ev, 'datasetIndex', 0) + 1);
        TComponentThis(_this).clickedPointInfo := 'Category: "' + Lbl + '", Value: ' + Val + ' (Series #' + DsIdx + ')';
      end;
    end;

  comp['methods'] := m;

  comp['created'] := procedure(_this: TJSObject)
    begin
      asm if (!_this) _this = this; end;

      CallMethod(_this, 'initCharts');
    end;

    ;
  RegisterComponent('charts-page', comp);
end;

end.
