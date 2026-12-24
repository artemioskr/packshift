import { D1Store } from './store'
import type { D1 } from './store'
import { roomApi } from './api'

declare const GAME_HTML:string
export default {
  async fetch(req:Request,env:{DB:D1}) {
    const {pathname}=new URL(req.url)
    if(pathname==='/api/room') {
      try { return await roomApi(req,new D1Store(env.DB)) }
      catch {return Response.json({message:'Нет ответа от сервера комнаты'},{status:503})}
    }
    const download=pathname==='/Posylochnaya.html'
    if(pathname==='/'||pathname==='/index.html'||download) {
      const headers=new Headers({'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'})
      if(download)headers.set('Content-Disposition','attachment; filename="Posylochnaya.html"')
      return new Response(GAME_HTML,{headers})
    }
    return new Response('Не найдено',{status:404})
  }
}
