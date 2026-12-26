import {build} from 'esbuild'
import {copyFile} from 'node:fs/promises'
await build({entryPoints:['web/main.jsx'], bundle:true, minify:true, outdir:'dist',
  loader:{'.woff2':'file','.woff':'file'}, define:{'process.env.NODE_ENV':'"production"'}})
await copyFile('web/index.html','dist/index.html')
await copyFile('web/forge.png','dist/forge.png')
