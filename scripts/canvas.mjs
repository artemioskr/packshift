import {createRequire} from 'node:module'
const {createCanvas,GlobalFonts}=createRequire(import.meta.url)('@napi-rs/canvas')
GlobalFonts.registerFromPath('node_modules/@fontsource/russo-one/files/russo-one-cyrillic-400-normal.woff2','WarehouseText')
GlobalFonts.registerFromPath('node_modules/@fontsource/russo-one/files/russo-one-latin-400-normal.woff2','Russo')
global.document={createElement:()=>createCanvas(8,8)}
global.window={devicePixelRatio:1}
export {createCanvas}
