import {build} from 'esbuild';
await build({stdin:{contents:"export * from 'three'; export {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';",resolveDir:process.cwd(),sourcefile:'three-entry.js'},outfile:'public/generated/three.js',bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,legalComments:'eof'});
