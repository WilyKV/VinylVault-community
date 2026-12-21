// @vitest-environment node
import { expect, it } from 'vitest';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';

// The hosted Linux runner includes Chrome. Test the real shell with offline fixtures.
it.skipIf(!process.env.GITHUB_ACTIONS && !process.env.CHROME_BIN)('keeps bars, sleeves and cards in the viewport on mobile',async()=>{
  const stub=resolve('tests/mobile/stubs.tsx');
  const server=await createServer({
    configFile:false,plugins:[react()],optimizeDeps:{entries:['tests/mobile/shell.tsx']},server:{hmr:false,host:'127.0.0.1',port:0},
    resolve:{alias:[
      {find:/^@\/(?:contexts\/(?:ModalContext|VinylDataContext)|shared\/(?:auth\/AuthContext|subscription\/(?:SubscriptionContext|SubscriptionErrorModal)|ui\/(?:CookieBanner|InstallPWA|PWAPrompt|OfflineIndicator|GrandfatheringBanner|GlobalToastHost)))$/,replacement:stub},
      {find:'@',replacement:resolve('src')},
    ]},
  });
  const dir=await mkdtemp(resolve(tmpdir(),'vv-layout-'));
  try {
    await server.listen();
    const url=server.resolvedUrls!.local[0]+'tests/mobile/index.html';
    const {stdout}=await promisify(execFile)(process.env.CHROME_BIN || 'google-chrome',[
      '--headless','--disable-gpu','--user-data-dir='+dir,'--virtual-time-budget=15000','--dump-dom',url
    ],{timeout:45000,maxBuffer:5000000});
    console.log(stdout.slice(-750));
    expect(stdout).toContain('data-result="passed"');
  } finally { await server.close(); await rm(dir,{recursive:true,force:true}); }
},60000);
