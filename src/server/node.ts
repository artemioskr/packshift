import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { roomApi } from './api'
import { MemoryStore } from './store'

const store=new MemoryStore()
const home=new URL('./index.html',import.meta.url)
const dev=process.env.PACK_DEV==='1'
const initial=await readFile(home)
const compressed=gzipSync(initial)
const portArg=process.argv.indexOf('--port')
const hostArg=process.argv.indexOf('--host')
const port=Number(portArg!==-1?process.argv[portArg+1]:process.env.PORT||3000)
const host=hostArg!==-1?process.argv[hostArg+1]:process.env.HOST||'0.0.0.0'
const server=createServer(async (req,res)=>{
  try {
    const url=new URL(req.url||'/', 'http://'+(req.headers.host||'localhost'))
    if(url.pathname==='/api/room') {
      if(req.method!=='POST') {res.writeHead(405);res.end();return}
      const chunks:Buffer[]=[]
      let size=0
      for await(const part of req) {
        size+=part.length
        if(size>24576) {res.writeHead(413);res.end();return}
        chunks.push(part)
      }
      const headers=new Headers()
      for(const field of ['content-length','content-type','origin','sec-fetch-site']){
        const v=req.headers[field]
        if(typeof v==='string') headers.set(field,v)
      }
      const data=await roomApi(new Request(url,{method:'POST',headers,body:Buffer.concat(chunks).toString()}),store)
      res.writeHead(data.status,Object.fromEntries(data.headers))
      res.end(await data.text())
    } else if(url.pathname==='/'||url.pathname==='/index.html'||url.pathname==='/Posylochnaya.html') {
      if(url.pathname==='/Posylochnaya.html')res.setHeader('content-disposition','attachment; filename="Posylochnaya.html"')
      const gzip=!dev&&req.headers['accept-encoding']?.includes('gzip')
      const body=dev?await readFile(home):gzip?compressed:initial
      if(gzip) res.setHeader('content-encoding','gzip')
      res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-cache','referrer-policy':'no-referrer','vary':'Accept-Encoding'})
      res.end(body)
    } else {res.writeHead(404);res.end()}
  } catch {
    if(!res.headersSent) res.writeHead(400,{'content-type':'application/json'})
    res.end(JSON.stringify({message:'Не получилось обработать запрос'}))
  }
})
// The standalone version stores live rooms in this Node process.
setInterval(()=>void store.sweep(Date.now()),60_000).unref()
server.listen(port,host,()=>console.log('Посылочная! http://'+host+':'+port))
