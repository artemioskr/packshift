import { build } from 'esbuild'
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
const read=path=>readFile(resolve(root,path),'utf8')
const data=async path=>'data:font/woff2;base64,'+(await readFile(resolve(root,'node_modules',path))).toString('base64')
const subsets={latin:'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',cyrillic:'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116'}
async function fonts(){
  let css=''
  for(const [subset,range] of Object.entries(subsets)) {
    const rubik=await data('@fontsource-variable/rubik/files/rubik-'+subset+'-wght-normal.woff2')
    const russo=await data('@fontsource/russo-one/files/russo-one-'+subset+'-400-normal.woff2')
    css+='@font-face{font-family:Rubik;font-weight:300 900;src:url('+rubik+') format("woff2");font-display:swap;unicode-range:'+range+'}'
    css+='@font-face{font-family:Russo;font-weight:400;src:url('+russo+') format("woff2");font-display:swap;unicode-range:'+range+'}'
  }
  return css
}
const compile=async (entry,props={})=>(await build({
  absWorkingDir:root,entryPoints:[entry],write:false,bundle:true,charset:'utf8',
  loader:{'.webp':'dataurl'},minify:true,target:'es2022',legalComments:'inline',...props
})).outputFiles[0].text
export async function buildGame(dev=false) {
  const [html,css,fontCss,js]=await Promise.all([
    read('src/index.html'),read('src/ui/style.css'),fonts(),compile('src/main.ts',{format:'iife'})
  ])
  const notices=(await read('THIRD_PARTY.txt')).replaceAll('--','- -')
  const embedded=html.replace('</html>',()=>`<!--
${notices}
-->
</html>`).replace('/*CSS*/',()=>fontCss+css).replace('/*JS*/',()=>js.replace(/<\/script/gi,'<\\/script'))
  await mkdir(resolve(root,'standalone'),{recursive:true})
  await writeFile(resolve(root,'standalone/index.html'),embedded)
  await build({
    absWorkingDir:root,entryPoints:['src/server/node.ts'],outfile:'standalone/server.mjs',format:'esm',platform:'node',bundle:true,target:'node22'
  })
  if(!dev) {
    await mkdir(resolve(root,'dist/server'),{recursive:true})
    await mkdir(resolve(root,'dist/.openai'),{recursive:true})
    await cp(resolve(root,'.openai/hosting.json'),resolve(root,'dist/.openai/hosting.json'))
    await cp(resolve(root,'drizzle'),resolve(root,'dist/drizzle'),{recursive:true})
    const worker=await compile('src/server/worker.ts',{format:'esm',define:{GAME_HTML:JSON.stringify(embedded)}})
    await writeFile(resolve(root,'dist/server/index.js'),worker)
    console.log('Worker: '+Buffer.byteLength(worker)+' bytes')
  }
  console.log('HTML: '+Buffer.byteLength(embedded)+' bytes')
}
if(resolve(process.argv[1])===fileURLToPath(import.meta.url)) await buildGame()
