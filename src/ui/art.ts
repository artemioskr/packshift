import duck from '../art/duck.webp'
import rocket from '../art/rocket.webp'
import pad from '../art/pad.webp'
import paper from '../art/paper.webp'
import bubble from '../art/bubble.webp'
import foam from '../art/foam.webp'
import parcel from '../art/parcel.webp'
import labelled from '../art/labelled.webp'
import yellow from '../art/yellow.webp'
import blue from '../art/blue.webp'
import pink from '../art/pink.webp'
import mint from '../art/mint.webp'
import level0 from '../art/level0.webp'
import level1 from '../art/level1.webp'
import level2 from '../art/level2.webp'
import { FILLS, TOYS, FILL_KEYS, TOY_KEYS } from '../game/levels'
import type { Item } from '../game/world'

const art:Record<string,string>={duck,rocket,pad,paper,bubble,foam,parcel,labelled,yellow,blue,pink,mint,level0,level1,level2}
const icons:Record<string,string>={
  play:'<path fill="currentColor" stroke="none" d="M5 4c0-2 2-3 3.8-2L22 10c1.6 1 1.6 3 0 4L8.8 22C7 23 5 22 5 20Z"/>',
  pause:'<rect x="4" y="2.5" width="6.2" height="19" rx="2" fill="currentColor" stroke="none"/><rect x="14" y="2.5" width="6.2" height="19" rx="2" fill="currentColor" stroke="none"/>',
  people:'<path d="M16 3.4a4.2 4.2 0 0 1 .3 8.3 7 7 0 0 0-1.6-1.1 6.7 6.7 0 0 0 1.3-7.2Zm2.1 10.1c3 0 5.9 1.4 5.9 5.1v1a1.5 1.5 0 0 1-1.5 1.5h-3.1a9.3 9.3 0 0 0-1.3-7.6Z" fill="currentColor" stroke="none"/><circle cx="8.7" cy="7" r="4.85" fill="currentColor" stroke="none"/><path d="M0 19c0-4.1 3.1-6.1 8.7-6.1s8.6 2 8.6 6.1c0 1.7-.7 2.6-2.6 2.6H2.6C.7 21.6 0 20.7 0 19Z" fill="currentColor" stroke="none"/>',
  plus:'<path d="M12 4v16M4 12h16"/>',
  check:'<path d="m4 12 5 5L20 6" stroke-width="3.3"/>',
  close:'<path d="m5 5 14 14m0-14L5 19" stroke-width="3.1"/>',
  sound:'<path d="M2 9a1 1 0 0 1 1-1h3l5-4v16l-5-4H3a1 1 0 0 1-1-1Z" fill="currentColor"/><path d="M15.5 8a6 6 0 0 1 0 8m3.3-11a10.5 10.5 0 0 1 0 14"/>',
  mute:'<path d="M2 9a1 1 0 0 1 1-1h3l5-4v16l-5-4H3a1 1 0 0 1-1-1Z" fill="currentColor"/><path d="m16 9 6 6m0-6-6 6"/>',
  settings:'<path fill="currentColor" stroke="none" fill-rule="evenodd" d="m9.5 1-1 2.7-1.9.9-2.7-.9-2.6 4.5 2 2.1v3.4l-2 2.1 2.6 4.5 2.7-.9 1.9.9 1 2.7h5l1-2.7 1.9-.9 2.7.9 2.6-4.5-2-2.1v-3.4l2-2.1-2.6-4.5-2.7.9-1.9-.9-1-2.7Zm2.5 6.8a4.2 4.2 0 1 0 .1 0Z"/>',
  full:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  collapse:'<path d="M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3"/>',
  down:'<path d="m5 9 7 7 7-7" stroke-width="3"/>',
  book:'<path d="M12 6C8 3 3 4 2 4v15c2-1 6-1 10 1.5 4-2.5 8-2.5 10-1.5V4c-1 0-6-1-10 2Zm0 0v14"/>',
  help:'<circle cx="12" cy="12" r="10.8" fill="currentColor" stroke="none"/><path d="M8.8 8.5c.3-3.3 6.8-3.5 6.5 0-.1 2.2-3.4 2.7-3.4 5.2" stroke="#263956" stroke-width="2.8"/><circle cx="11.9" cy="17.6" r="1.55" fill="#263956" stroke="none"/>',
  clock:'<circle cx="12" cy="13.5" r="8.9"/><path d="M12 9v5l3 2M9.3 1.4h5.4M12 1.5v3M18.5 6l1.9-2" stroke-width="2.6"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 4V3a1 1 0 0 0-1-1H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h1"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  exit:'<path d="M10 3H4a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h6m6-4 5-5-5-5m5 5H9"/>',
  link:'<path d="m10 14 4-4M9 8l2-2 1.5-1.5a5 5 0 0 1 7 7L16 15m-1 1-2 2-1.5 1.5a5 5 0 0 1-7-7L8 9"/>',
  restart:'<path d="M4 6v6h6M4 12a8.6 8.6 0 1 1 1.8 5.3"/>',
  box:'<path d="m12 2 10 5v10l-10 5-10-5V7Zm0 20V12l10-5M2 7l10 5M7 4.5l10 5V13"/>',
  hand:'<path d="M5.5 12V6.8a1.7 1.7 0 0 1 3.4 0v4.1-7.1a1.7 1.7 0 0 1 3.4 0V11 5a1.7 1.7 0 0 1 3.4 0v6.8-4a1.7 1.7 0 0 1 3.4 0v8c0 3-2.5 6.2-6 6.2h-1.5c-2.2 0-3.9-1-5.3-2.9l-4.1-5.6a1.7 1.7 0 0 1 2.4-2.3l2.4 2"/>',
  dash:'<path d="m5 5 7 7-7 7m9-14 7 7-7 7" stroke-width="3.5"/>',
  drop:'<path d="M4 15v5h16v-5M12 2v13m-5-5 5 5 5-5"/>',
  ping:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2"/>',
  mouse:'<rect x="5" y="2" width="14" height="20" rx="6.5"/><path d="M12 7v3"/>',
  map:'<path d="M2 5.3 8.5 2v16.7L2 22ZM8.5 2l7 3.3V22l-7-3.3ZM15.5 5.3 22 2v16.7L15.5 22Z" stroke-width="1.9"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',
  music:'<path d="M9 17V5l12-3v12M9 9l12-3"/><ellipse cx="6" cy="17.5" rx="3.1" ry="2.7"/><ellipse cx="18" cy="14.5" rx="3.1" ry="2.7"/>',
  home:'<path d="m2 11 10-9 10 9M5 9v12h5v-6h4v6h5V9"/>',
  crown:'<path d="m2 6 5 4 5-7 5 7 5-4-3 12H5ZM6 21h12" fill="currentColor" stroke-width="1.6"/>',
  spark:'<path fill="currentColor" stroke="none" d="M12 0C11 9 9 11 0 12c9 1 11 3 12 12 1-9 3-11 12-12C15 11 13 9 12 0Z"/>',
  alert:'<path d="M12 3 2 21h20ZM12 10v4m0 3.2v.1"/>',
  barcode:'<path d="M3 4v16M7 4v13m5-13v16m5-16v13m4-13v16"/>'
}
export function icon(name:string,cls=''){
  return '<svg class="icon '+cls+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.3" aria-hidden="true">'+icons[name]+'</svg>'
}
export function star(active=true) {
  return `<svg class="star${active?'':' empty'}" viewBox="0 0 40 40" aria-hidden="true">
    <path d="M18 3Q20-.5 22 3l5.2 10.2 10 1.3q3.7.6 1 3.5l-7.6 7.6 1.9 10.2q.5 3.7-2.8 2L20 32.6l-9.7 5.2q-3.3 1.7-2.8-2l1.9-10.2L1.8 18q-2.7-2.9 1-3.5l10-1.3Z" fill="${active?'#ef8520':'#344661'}" stroke="${active?'#6c361c':'#15253c'}" stroke-width="1.6"/>
    <path d="m20 3 5.5 11 12 1.8-8.8 8.5 2 11.6L20 30l-10.7 5.9 2-11.6-8.8-8.5 12-1.8Z" fill="${active?'#ffc42c':'#50627e'}"/>
    <path d="M3 15.8 15 14l5-11 1 14.8-10 5.7Z" fill="${active?'#ffeb79':'#637995'}"/>
    ${active?'<path d="m19.7 6-4.1 9.2-7.6 1.1" fill="none" stroke="#fff9bc" stroke-width="2" stroke-linecap="round"/>':''}
  </svg>`
}
export function image(name:string,alt='',cls='') {
  return '<img src="'+art[name]+'" class="art '+cls+'" alt="'+alt+'" draggable="false">'
}
export const artToy=(i:number)=>image(TOY_KEYS[i],TOYS[i])
export const artFill=(i:number)=>image(FILL_KEYS[i],FILLS[i])
export const artItem=(it:Item)=>it.kind==='fill'?artFill(it.type):it.kind==='toy'?artToy(it.type):image(it.labeled?'labelled':'parcel','Посылка')
export const artPlayer=(i:number)=>image(['yellow','blue','pink','mint'][i],'','avatar')
export const escapeHtml=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')
export const keys=(...names:string[])=>'<span class="keys">'+names.map(k=>'<kbd>'+k+'</kbd>').join('')+'</span>'
export const mapArt=`<svg class="map-art" viewBox="0 0 50 46" fill="none" aria-hidden="true">
 <g stroke="#122038" stroke-width="2" stroke-linejoin="round"><path fill="#9ad5e9" d="m2 13 15-6 15 5 14-5 2 31-15 5-15-5-15 5Z"/><path d="m4 15 13-6 1 26-13 5Zm29 0 11-5 2 26-12 5Z" fill="#7cca8b" stroke="none"/><path d="m18 9 13 5 1 26-13-5Z" fill="#4aab7c" stroke="none"/><path stroke="#ffe8a8" stroke-width="4" d="m5 31 12-9 14 8 14-11M9 13l5 11 4 11m13-5 8 9"/><path d="M24 13a10 10 0 1 1 20 0c0 7-10 16-10 16S24 20 24 13Z" fill="#f25746"/><circle cx="34" cy="12" r="3.8" fill="#fffbed" stroke="none"/></g>
</svg>`
export const brand=`<div class="brand" aria-label="Посылочная!">
<svg class="logo" viewBox="0 0 101 78" aria-hidden="true">
<g transform="rotate(-9 64 37)" stroke-linejoin="round" stroke-linecap="round">
 <path stroke="#121d32" stroke-width="11" d="M46 20H13m29 15H5m39 15H18"/>
 <path stroke="#ffe06b" stroke-width="6.5" d="M46 20H13m29 15H5m39 15H18"/>
 <path d="M35 17 64 5l31 12v37L65 71 35 55Z" fill="#081529" stroke="#081529" stroke-width="7"/>
 <path d="M34 16 64 5l31 12v36L65 69 34 54Z" fill="#ffb629"/>
 <path d="m34 16 31 12 30-11L64 5Z" fill="#ffde65"/>
 <path d="m65 28 30-11v36L65 69Z" fill="#ec7a21"/>
 <path d="m39 50 26 13 25-13v-6L65 56 39 44Z" fill="#a8491d" opacity=".23"/>
 <path d="M34 16 64 5l31 12v36L65 69 34 54Zm0 0 31 12 30-11M65 28v41" stroke="#603617" stroke-width="2.6" fill="none"/>
 <path d="M45 12 76 24v14l5-4 5 1V20L55 8Z" fill="#fff4cc"/>
 <path d="m76 24 10-4v15l-5-1-5 4Z" fill="#ffdf91"/>
 <path d="m41 35 15 6v11l-15-6Z" fill="#ffffec"/>
 <path d="m44 39 9 4m-9-.1 6 2.5" stroke="#5d3c35" stroke-width="1.8"/>
 <path d="M39 20v9m0-9 11 4" stroke="#fff197" stroke-width="2.6" fill="none"/>
</g></svg><span>ПОСЫЛОЧНАЯ<b>!</b></span></div>`
