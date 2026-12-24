import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { Miniflare } from 'miniflare';
import { build } from 'esbuild';
import { MockAgent } from 'undici';

test('the Pages service binding and direct Worker enforce the same IP cap without a second key', { timeout: 30000 }, async () => {
  const script = await readFile(new URL('../pages-ai/public/_worker.js', import.meta.url), 'utf8');
  const settings = JSON.parse(await readFile(new URL('../pages-ai/wrangler.jsonc', import.meta.url), 'utf8'));
  const backend = JSON.parse(await readFile(new URL('../wrangler.ai.jsonc',import.meta.url), 'utf8'));
  const bound = settings.services[0];
  assert.equal(bound.service, backend.name);
  assert.deepEqual(Object.keys(settings).sort(), ['compatibility_date', 'name', 'pages_build_output_dir', 'services']);
  assert.equal(settings.services.length, 1);
  assert.equal(settings.pages_build_output_dir, './public');
  const code = await build({ entryPoints:[fileURLToPath(new URL('../worker/index.ts',import.meta.url))], bundle:true, platform:'browser', format:'esm', write:false });
  const site = 'https://syzhaoln-stack.github.io';
  const address = 'https://classroom.example';
  const mock = new MockAgent(); mock.disableNetConnect();
  mock.get('https://api.deepseek.com').intercept({path:'/chat/completions',method:'POST'}).reply(200,{
    choices:[{finish_reason:'stop',message:{role:'assistant',content:'{"summary":"Test"}'}}]
  }).times(3);
  const runtime = new Miniflare({
    workers:[
      {name:'pages',modules:true,script,compatibilityDate:settings.compatibility_date,
       serviceBindings:{[bound.binding]:bound.service}},
      {name:backend.name,routes:['https://backend.example/*'],modules:true,script:code.outputFiles[0].text,compatibilityDate:backend.compatibility_date,
       compatibilityFlags:backend.compatibility_flags,bindings:{...backend.vars,AI_IP_PER_DAY:'3',DEEPSEEK_API_KEY:'offline-test-placeholder'},
       durableObjects:{AI_QUOTA:{className:'AiQuota',useSQLite:true}},fetchMock:mock}
    ]
  });
  try {
    const init={method:'POST',headers:{Origin:site,'CF-Connecting-IP':'203.0.113.2','Content-Type':'application/json'},
     body:JSON.stringify({messages:[{role:'system',content:'json'},{role:'user',content:'test'}]})};
    const ask=(path,options)=>runtime.dispatchFetch(address+path,options);
    const status=await ask('/api/ai/status',{headers:{Origin:site}});
    assert.equal((await status.json()).ready,true);
    assert.equal(status.headers.get('Access-Control-Allow-Origin'),site);
    const path='/api/ai/chat';
    for(const [target,opts,expected] of [[path,{method:'OPTIONS',headers:{Origin:site}},204],
      [path+'?other=1',init,404],['/bad',init,404],[path,{...init,headers:{...init.headers,Origin:'https://other.example'}},403],
      [path,{...init,headers:{...init.headers,Authorization:'unused'}},400],[path,{method:'GET'},405]]) {
      assert.equal((await ask(target,opts)).status,expected);
    }
    assert.equal((await ask(path,init)).status,200);
    assert.equal((await runtime.dispatchFetch('https://backend.example'+path,init)).status,200);
    assert.equal((await ask(path,init)).status,200);
    const capped=await ask(path,init);
    assert.equal(capped.status,429);
    assert.equal(capped.headers.get('X-Tutor-Error'),'DAY_LIMIT');
    mock.assertNoPendingInterceptors();
  } finally {
    await runtime.dispose();
    await mock.close();
  }
});
