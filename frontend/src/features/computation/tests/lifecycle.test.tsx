import { act,renderHook,waitFor } from '@testing-library/react';
import {afterEach,expect,test,vi} from 'vitest';
import {useLocalComputations} from '../useLocalComputations';
import {sampleData} from '../../data-input/model';
import {handleWorkerMessage} from '../workerProtocol';
import type {WorkerRequest} from '../types';
let workers: DeferredWorker[]=[];
class DeferredWorker {
 onmessage:((event:MessageEvent)=>void)|null=null;
 onerror:((event:ErrorEvent)=>void)|null=null;
 onmessageerror:(()=>void)|null=null;
 request?:WorkerRequest;
 terminate=vi.fn();
 constructor(){workers.push(this);queueMicrotask(()=>this.onmessage?.({data:{type:'ready'}} as MessageEvent));}
 postMessage(request:WorkerRequest){this.request=request;}
 complete(){if(this.request)this.onmessage?.({data:handleWorkerMessage(this.request)} as MessageEvent);}
}
afterEach(()=>{vi.unstubAllGlobals();workers=[];});
test('input updates discard in-flight responses and clean up workers',async()=>{
 vi.stubGlobal('Worker',DeferredWorker);
 const {result,rerender,unmount}=renderHook(({data})=>useLocalComputations(data),{initialProps:{data:{...sampleData}}});
 act(()=>{void result.current.runTask('monthlySavings');});
 await waitFor(()=>expect(workers[0].request).toBeTruthy());
 rerender({data:{...sampleData,monthlyIncome:'6000'}});
 expect(workers[0].terminate).toHaveBeenCalledOnce();
 act(()=>workers[0].complete());
 expect(result.current.results).toEqual({});expect(result.current.history).toEqual([]);expect(result.current.running).toBe(false);
 act(()=>{void result.current.runTask('annualIncome');});
 await waitFor(()=>expect(workers[1].request).toBeTruthy());
 unmount();expect(workers[1].terminate).toHaveBeenCalledOnce();
});
test('clear results cancels pending work without retaining stale history or changing profile',async()=>{
 vi.stubGlobal('Worker',DeferredWorker);
 const data={...sampleData};const {result,unmount}=renderHook(()=>useLocalComputations(data));
 act(()=>{void result.current.runAll();});await waitFor(()=>expect(workers[0].request).toBeTruthy());
 act(()=>result.current.clearResults());act(()=>workers[0].complete());
 expect(result.current.results).toEqual({});expect(result.current.history).toEqual([]);expect(data).toEqual(sampleData);expect(workers).toHaveLength(1);unmount();
});
