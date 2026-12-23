program studio_telemetry_test;

{
  BlaiseVue Studio Cockpit & Telemetry Bridge (Unit Tests)
  --------------------------------------------------------
  Verifies BlaiseX reactive time-travel snapshot emission,
  remote jump-to-snapshot restoration via TBVStudioClient,
  and RPC / WebSocket / DB telemetry ring-buffer metrics.
}

{$mode objfpc}

uses
  JS, Web, BVTestUtils, BVReactivity, BVStore, BlaiseStudio;

begin
  Describe('BlaiseVue Studio Cockpit & Telemetry Bridge', procedure
    begin
      It('tracks BlaiseX state snapshots and restores state via JumpToSnapshot', procedure
        var
          Store: TBVStore;
          Slice: TBVStoreSlice;
          InitState: TJSObject;
          Summary, Timelines, OrdersTl: TJSObject;
          Restored: Boolean;
        begin
          TBVStudioClient.EnsureBridge;
          Store := TBVStore.Create(nil);

          InitState := TJSObject.new;
          InitState['count'] := 10;
          InitState['status'] := 'draft';

          Slice := Store.DefineSlice('orders', InitState);
          Slice.Mutation('SET_COUNT', procedure(State: JSValue; Payload: JSValue)
            begin
              TJSObject(State)['count'] := Payload;
            end);
          Slice.Mutation('CONFIRM', procedure(State: JSValue; Payload: JSValue)
            begin
              TJSObject(State)['status'] := 'confirmed';
            end);

          Slice.Commit('SET_COUNT', 42);
          Slice.Commit('CONFIRM', nil);

          Expect(TJSObject(Slice.State)['count']).ToBe(42);
          Expect(TJSObject(Slice.State)['status']).ToBe('confirmed');

          Summary := TJSObject(TBVStudioClient.GetTelemetrySummary);
          Timelines := TJSObject(Summary['timelines']);
          OrdersTl := TJSObject(Timelines['orders']);
          Expect(OrdersTl['count']).ToBe(3);
          Expect(OrdersTl['cursor']).ToBe(2);

          Restored := TBVStudioClient.JumpToSnapshot('orders', 0);
          Expect(Restored).ToBe(True);
          Expect(TJSObject(Slice.State)['count']).ToBe(10);
          Expect(TJSObject(Slice.State)['status']).ToBe('draft');

          Summary := TJSObject(TBVStudioClient.GetTelemetrySummary);
          Timelines := TJSObject(Summary['timelines']);
          OrdersTl := TJSObject(Timelines['orders']);
          Expect(OrdersTl['cursor']).ToBe(0);

          Store.Free;
        end);

      It('records RPC latency/errors, WebSocket frames, and DB query telemetry', procedure
        var
          Summary, RpcItem, DbItem: TJSObject;
          RecentRpc, RecentDb: TJSArray;
        begin
          TBVStudioClient.TrackRpcCall('OrderService', 'CreateOrder', 12.5, 'ok', 'http', nil);
          TBVStudioClient.TrackRpcCall('OrderService', 'InvalidCall', 4.5, 'error', 'ws', nil);
          TBVStudioClient.TrackDbQuery('mORMot-ORM', 'SELECT', 'orders', 1.25, 8);
          TBVStudioClient.TrackWebSocketFrame('OUT', 'blaise-ws', 'ping');
          TBVStudioClient.TrackWebSocketFrame('IN', 'blaise-ws', 'pong');

          Summary := TJSObject(TBVStudioClient.GetTelemetrySummary);
          Expect(Boolean(Integer(Summary['rpcCount']) >= 2)).ToBe(True);
          Expect(Boolean(Integer(Summary['rpcErrors']) >= 1)).ToBe(True);
          Expect(Boolean(Integer(Summary['dbQueryCount']) >= 1)).ToBe(True);
          Expect(Boolean(Integer(Summary['wsOutCount']) >= 1)).ToBe(True);
          Expect(Boolean(Integer(Summary['wsInCount']) >= 1)).ToBe(True);

          RecentRpc := TJSArray(Summary['recentRpc']);
          RpcItem := TJSObject(RecentRpc[0]);
          Expect(RpcItem['service']).ToBe('OrderService');
          Expect(RpcItem['method']).ToBe('InvalidCall');
          Expect(RpcItem['status']).ToBe('error');

          RecentDb := TJSArray(Summary['recentDb']);
          DbItem := TJSObject(RecentDb[0]);
          Expect(DbItem['engine']).ToBe('mORMot-ORM');
          Expect(DbItem['operation']).ToBe('SELECT');
          Expect(DbItem['entity']).ToBe('orders');
        end);
    end);
end.
