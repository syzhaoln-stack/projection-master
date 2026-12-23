import {resolve} from 'node:path';
import {build} from 'vite';

// The guide and the printable sheets must also work when opened directly.
// Keep their small standalone bundle separate from Three.js and the CAD kernel.
export async function prepareTutor(dir) {
  await build({
    configFile:false, publicDir:false, logLevel:'error',
    build:{
      outDir:resolve(dir,'tutor'), emptyOutDir:true,
      lib:{entry:resolve('tutor/standalone.js'),name:'MechanicalTutor',formats:['iife'],
        fileName:()=> 'assistant.js',cssFileName:'assistant'}
    }
  });
}
