const {app, BrowserWindow, Menu, dialog, nativeImage, protocol} = require('electron')
const path = require('node:path')
const url = process.env.FORGECAD_URL
if (!/^http:\/\/127\.0\.0\.1:[0-9]{1,5}\/$/.test(url)) {
  throw Error('Start ForgeCAD using CLion or Start.cmd')
}
const fs = require('node:fs/promises')
const base = 'forge://studio/'
protocol.registerSchemesAsPrivileged([{scheme:'forge', privileges:{
  standard:true, secure:true, supportFetchAPI:true, corsEnabled:true
}}])
const types={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',png:'image/png',woff2:'font/woff2',woff:'font/woff'}
async function serve(request) {
  const resource=new URL(request.url)
  if(resource.host!=='studio') return new Response(null,{status:403})
  if(resource.pathname==='/api/build' && request.method==='POST') {
    const body=await request.text()
    if(body.length>2048)return new Response(null,{status:413})
    const result=await fetch(url+'api/build',{method:'POST',headers:{'Content-Type':'application/json'},body})
    return new Response(await result.arrayBuffer(),{status:result.status,headers:{'Content-Type':'application/json'}})
  }
  const file=resource.pathname.slice(1)||'index.html'
  const type=types[path.extname(file).slice(1)]
  if(!/^[a-zA-Z0-9_.-]+$/.test(file)||!type||request.method!=='GET')return new Response(null,{status:404})
  try{
    const data=await fs.readFile(path.join(__dirname,'dist',file))
    return new Response(data,{headers:{'Content-Type':type,
      'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'",
      'X-Content-Type-Options':'nosniff'}})
  }catch{return new Response(null,{status:404})}
}
app.setName('ForgeCAD')
app.setAppUserModelId('ForgeCAD.Desktop')
// The C++/Python host owns this window. Stop with CLion even after a hard kill.
const owner=process.ppid
setInterval(()=>{
  try { process.kill(owner,0) } catch { app.quit() }
},900).unref()
app.on('window-all-closed', () => app.quit())
app.whenReady().then(async () => {
  protocol.handle('forge',serve)
  Menu.setApplicationMenu(null)
  const window = new BrowserWindow({
    title: 'ForgeCAD', width: 1480, height: 940, minWidth: 970, minHeight: 640,
    backgroundColor: '#151b24', show: false,
    icon: nativeImage.createFromPath(path.join(__dirname, 'web', 'forge.png')),
    titleBarStyle: 'hidden',
    titleBarOverlay: {color:'#121822',symbolColor:'#dae4ef',height:43},
    webPreferences: {contextIsolation:true, sandbox:true, nodeIntegration:false, webSecurity:true}
  })
  const wc = window.webContents
  wc.on('render-process-gone',(_e,d)=>console.error('renderer',d))
  wc.on('did-fail-load',(_e,code,text,address)=>console.error('load',code,text,address))
  wc.setWindowOpenHandler(() => ({action:'deny'}))
  wc.on('will-navigate', event => event.preventDefault())
  wc.on('will-redirect', event => event.preventDefault())
  wc.on('will-attach-webview', event => event.preventDefault())
  wc.session.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
  wc.session.setPermissionCheckHandler(() => false)
  wc.session.on('will-download', (event, item, source) => {
    const file = item.getFilename()
    if (source !== wc || !item.getURL().startsWith('blob:'+base) ||
        !/^[^\\/]+\.(step|stl|forge|png)$/i.test(file)) {
      event.preventDefault()
      return
    }
    const ext = path.extname(file).slice(1)
    item.setSaveDialogOptions({title:'ذخیرهٔ فایل',defaultPath:path.join(app.getPath('documents'), file),
      filters:[{name:ext.toUpperCase(),extensions:[ext]}]})
    item.once('done', (_e, status) => {
      if (status==='interrupted') dialog.showErrorBox('ForgeCAD','فایل ذخیره نشد. مسیر دیگری انتخاب کنید.')
    })
  })
  window.once('ready-to-show', () => { window.maximize(); window.show() })
  await window.loadURL(base)
}).catch(error => {
  console.error(error)
  app.exit(1)
})
