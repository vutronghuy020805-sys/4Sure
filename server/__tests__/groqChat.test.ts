import {afterEach, describe, expect, it, vi} from 'vitest';
import {groqChat} from '../groqChat';
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
describe('Groq route',()=>{
  it('passes through when unconfigured',async()=>{
    vi.stubEnv('GROQ_API_KEY','');const next=vi.fn();
    await groqChat({} as any,{} as any,next);
    expect(next).toHaveBeenCalledOnce();
  });
  it('returns a safe quota error without leaking provider details',async()=>{
    vi.stubEnv('GROQ_API_KEY','test-secret');vi.stubEnv('AI_PROVIDER','');
    vi.stubGlobal('fetch',vi.fn(async()=>({ok:false,status:429})));
    const json=vi.fn();await groqChat({path:'/api/ai/chat-analyst',body:{message:'Hi'}} as any,{json} as any,vi.fn());
    expect(json).toHaveBeenCalledWith({ok:false,isFallback:true,provider:'groq',errorDetail:'QUOTA_EXCEEDED'});
  });
  it('preserves assistant context and uses the server key only',async()=>{
    vi.stubEnv('GROQ_API_KEY','server-secret');vi.stubEnv('AI_PROVIDER','');
    const fetcher=vi.fn(async()=>({ok:true,json:async()=>({choices:[{message:{content:'10 orders'},finish_reason:'stop'}]})}));vi.stubGlobal('fetch',fetcher);
    const json=vi.fn();await groqChat({path:'/api/ai/chat-analyst',body:{message:'How many?',apiKey:'browser-key',conversationHistory:[{role:'assistant',content:'10 orders'}]}} as any,{json} as any,vi.fn());
    const options=(fetcher.mock.calls[0] as unknown as [string,RequestInit])[1];
    expect((options.headers as any).Authorization).toBe('Bearer server-secret');
    expect(JSON.parse(options.body as string).messages[1]).toEqual({role:'assistant',content:'10 orders'});
    expect(json.mock.calls[0][0].reply).toBe('10 orders');
  });
});
