import React,{useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Box,Download,Grid3x3,RotateCcw,SlidersHorizontal,Orbit,Mouse,Scan,Layers,TriangleAlert,CheckCircle2,LoaderCircle,Clock3,Move3d,FilePlus2,FolderOpen,Save,Undo2,Redo2,PanelLeft,PanelRight,ChevronDown,ChevronLeft,Cylinder,CircleDot,Component,ZoomIn,ZoomOut,Camera,Focus,Grid2x2,Eye,EyeOff,Hexagon,Maximize2,Minimize2,Axis3d,FileBox,Ruler,Crosshair,Palette,Sun,Archive,SquareDashed,BoxSelect} from 'lucide-react'
import '@fontsource/vazirmatn/400.css'
import '@fontsource/vazirmatn/700.css'
import './style.css'
import {viewer} from './view'

const presets={
 'فلنج استاندارد':{outer:160,plate:14,hub:80,rise:20,bore:50,pitch:120,hole:12,count:8},
 'فلنج کوچک':{outer:95,plate:10,hub:45,rise:12,bore:26,pitch:70,hole:9,count:4},
 'فلنج سنگین':{outer:260,plate:26,hub:144,rise:45,bore:96,pitch:208,hole:22,count:12}
}
const groups=[
 ['بدنه و توپی',{outer:'قطر خارجی',plate:'ضخامت صفحه',hub:'قطر توپی',rise:'ارتفاع توپی',bore:'قطر داخلی'}],
 ['الگوی سوراخ‌ها',{count:'تعداد سوراخ',pitch:'قطر دایرهٔ پیچ‌ها',hole:'قطر سوراخ'}]
]
function decode(data) {
  return Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer
}
function saveBlob(blob,name){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function Axis(){
  return <svg className="axis" viewBox="-40 -40 80 80">
    {['X','Y','Z'].map((l,i)=><g key={l} fill={['#ff9186','#7cd9ae','#89bfff'][i]}>
      <line stroke={['#ff9186','#7cd9ae','#89bfff'][i]} strokeWidth="1.7" x1="0" y1="0"/>
      <g><circle r="8"/><text fill="#111e2a" y="3.6" textAnchor="middle">{l}</text></g>
    </g>)}
  </svg>
}

const templates=Object.keys(presets)
const initial={name:templates[0],values:presets[templates[0]]}
const features=[
  ['plate','صفحهٔ پایه',Cylinder,'outer'],
  ['hub','توپی',Layers,'hub'],
  ['bore','سوراخ مرکزی',CircleDot,'bore'],
  ['pattern','الگوی دایره‌ای',Component,'count']
]
const sectionOf={outer:'plate',plate:'plate',hub:'hub',rise:'hub',bore:'bore',pitch:'pattern',hole:'pattern',count:'pattern'}
const swatches=[['فولادی','#b2c7dc'],['مسی','#e09668'],['آبی','#609fd7'],['گرافیتی','#697989']]
function Tool({title,icon:Icon,onClick,active,children,...rest}){
  return <button type="button" aria-label={title} title={title} aria-pressed={active} onClick={onClick} {...rest}>
    <Icon size={17} strokeWidth={1.8}/>{children}</button>
}
function Plan({p,selected}){
  const s=62/p.outer
  const label=selected==='bore'?p.bore:selected==='hub'?p.hub:selected==='pattern'?p.pitch:p.outer
  return <div className="plan">
    <div><Crosshair size={14}/>نمای بالا<bdi>Ø {label} mm</bdi></div>
    <svg viewBox="-100 -78 200 156" fill="none" stroke="#8cabbf" strokeWidth="1.1">
      <path d="M-83 0H83M0 -72V72" strokeDasharray="9 3 2 3" stroke="#425872"/>
      <circle r="62" fill="#213245" fillOpacity=".45" className={selected==='plate'?'mark':''}/>
      <circle r={p.hub*s} className={selected==='hub'?'mark':''}/>
      <circle r={p.bore*s} className={selected==='bore'?'mark':''}/>
      <circle r={p.pitch*s} stroke="#688196" strokeDasharray="4 3"/>
      {Array.from({length:p.count},(_,i)=><circle key={i} cx={s*p.pitch} r={s*p.hole} transform={'rotate('+360*i/p.count+')'} fill="#17202d" className={selected==='pattern'?'mark':''}/>)}
    </svg>
  </div>
}
function App(){
  const [history,setHistory]=useState({past:[],doc:initial,future:[]})
  const {past,doc,future}=history, {name,values}=doc
  const [part,save]=useState(null), [error,fail]=useState(''), [webError,warn]=useState(false)
  const [grid,toggleGrid]=useState(true), [wire,toggleWire]=useState(false)
  const [selected,select]=useState('plate'), [visible,show]=useState(true)
  const [tree,setTree]=useState(true),[props,setProps]=useState(true)
  const [colour,paint]=useState(0),[expanded,expand]=useState(true)
  const [mode,orient]=useState('iso'),[msg,notify]=useState('')
  const host=useRef(null),scene=useRef(null),file=useRef(null),timerRef=useRef(null)
  const ready=part?.source===values,valid=ready&&!error
  function report(message){
    clearTimeout(timerRef.current)
    notify(message)
    timerRef.current=setTimeout(()=>notify(''),4200)
  }
  function change(next){
    setHistory(h=>({past:[...h.past.slice(-79),h.doc],doc:next,future:[]}))
  }
  function undo(){
    if(past.length)setHistory({past:past.slice(0,-1),doc:past.at(-1),future:[doc,...future]})
  }
  function redo(){
    if(future.length)setHistory({past:[...past,doc],doc:future[0],future:future.slice(1)})
  }
  function view(id){
    scene.current?.view(id)
    orient(id)
    show(true)
  }
  function preset(n){
    change({name:n,values:{...presets[n]}})
    select('plate');view('iso')
  }
  function focus(key){
    setProps(true)
    select(sectionOf[key])
    requestAnimationFrame(()=>document.getElementById(key)?.focus())
  }
  function exportFile(ext){
    if(!valid)return
    const base='Flange-'+part.p.outer+'mm-'+part.p.count+'H'
    if(ext==='forge'){
      saveBlob(new Blob([JSON.stringify({version:1,type:'flange',name,values:part.p},null,2)],{type:'application/json'}),base+'.forge')
    }else{
      saveBlob(new Blob([decode(part[ext])],{type:'application/octet-stream'}),base+'.'+ext)
    }
  }
  async function openFile(e){
    const f=e.target.files[0]
    e.target.value=''
    if(!f)return
    try{
      if(f.size>16384)throw Error()
      const d=JSON.parse(await f.text())
      const keys=Object.keys(initial.values)
      if(d.type!=='flange'||d.version!==1||!templates.includes(d.name)||!d.values||
          Object.keys(d.values).length!==keys.length||keys.some(k=>!Number.isFinite(d.values[k])))throw Error()
      change({name:d.name,values:d.values})
      view('iso');select('plate')
    }catch{report('فایل پروژهٔ فلنج معتبر نیست.')}
  }
  useEffect(()=>{
    try{scene.current=viewer(host.current,()=>orient(''))}catch(e){console.error(e);warn(true)}
    return ()=>{clearTimeout(timerRef.current);scene.current?.destroy()}
  },[])
  useEffect(()=>{scene.current?.visible(visible)},[visible])
  useEffect(()=>{
    const keys=e=>{
      if(!e.ctrlKey||e.altKey)return
      const actions={KeyS:()=>exportFile('forge'),KeyO:()=>file.current.click(),KeyZ:e.shiftKey?redo:undo,KeyY:redo,KeyN:()=>preset(templates[0])}
      if(actions[e.code]){e.preventDefault();actions[e.code]()}
    }
    window.addEventListener('keydown',keys)
    return ()=>window.removeEventListener('keydown',keys)
  })
  useEffect(()=>{
    let active=true
    const ctrl=new AbortController()
    fail('')
    const timer=setTimeout(async()=>{
      const p=Object.fromEntries(Object.entries(values).map(([k,v])=>[k,Number(v)]))
      if(Object.values(p).some(v=>!(v>0)))return fail('همهٔ ابعاد را با عدد مثبت وارد کن.')
      try{
        const res=await fetch('/api/build',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p),signal:ctrl.signal})
        const data=await res.json()
        if(!active)return
        if(!res.ok)return fail(data.error||'ابعاد را بررسی کن.')
        try{scene.current?.load(decode(data.stl))}catch(e){console.error(e);warn(true)}
        save({...data,p,source:values})
      }catch(e){if(active)fail('ارتباط با موتور قطع است. برنامه را دوباره اجرا کن.')}
    },320)
    return ()=>{active=false;clearTimeout(timer);ctrl.abort()}
  },[values])

  const p=part?.p||initial.values
  const allHidden=!tree&&!props
  return <>
    <header dir="ltr">
      <div className="brand"><img src="/forge.png"/>Forge<span>CAD</span><small>0.2</small></div>
      <div className="doc" dir="rtl"><FileBox size={15}/>{name}<i/>طراحی پارامتریک</div>
    </header>
    <nav>
      <Tool icon={FilePlus2} title="جدید (Ctrl+N)" onClick={()=>preset(templates[0])}>جدید</Tool>
      <Tool icon={FolderOpen} title="باز کردن (Ctrl+O)" onClick={()=>file.current.click()}>باز کردن</Tool>
      <input hidden ref={file} type="file" accept=".forge" onChange={openFile}/>
      <Tool icon={Save} title="ذخیره پروژه (Ctrl+S)" onClick={()=>exportFile('forge')} disabled={!valid}>ذخیره</Tool>
      <i/>
      <Tool icon={Undo2} title="واگرد (Ctrl+Z)" disabled={!past.length} onClick={undo}/>
      <Tool icon={Redo2} title="از نو (Ctrl+Y)" disabled={!future.length} onClick={redo}/>
      <i/>
      <Tool icon={PanelRight} title="پنل ابعاد" active={props} onClick={()=>setProps(!props)}/>
      <Tool icon={PanelLeft} title="درخت مدل" active={tree} onClick={()=>setTree(!tree)}/>
      <Tool icon={allHidden?Minimize2:Maximize2} title="تمرکز روی مدل" active={allHidden} onClick={()=>{setTree(allHidden);setProps(allHidden)}}/>
      <div className="exports" dir="ltr">
        {['step','stl'].map(ext=><Tool key={ext} icon={Download} title={'خروجی '+ext.toUpperCase()} disabled={!valid} className={ext==='step'?'primary':''} onClick={()=>exportFile(ext)}>{ext.toUpperCase()}</Tool>)}
        <i/><Tool icon={Camera} title="ذخیره تصویر مدل" disabled={!valid||webError||!visible} onClick={()=>scene.current?.snapshot(blob=>blob&&saveBlob(blob,'Flange.png'))}/>
      </div>
    </nav>
    <main>
      {props&&<aside className="params">
        <h2><SlidersHorizontal/>پارامترهای قطعه<Tool title="بازنشانی ابعاد" icon={RotateCcw} onClick={()=>preset(name)}/></h2>
        <div className="fields">
          <select aria-label="الگوی پایه" value={name} onChange={e=>preset(e.target.value)}>{templates.map(n=><option key={n}>{n}</option>)}</select>
          {groups.map(([group,map],i)=><section key={group}>
            <h3>{i?<Component/>:<Cylinder/>}{group}</h3>
            {Object.entries(map).map(([key,label])=><label key={key} className={sectionOf[key]===selected?'current':''}>{label}
              <span className="value" dir="ltr"><input id={key} aria-label={label} type="number" step={key==='count'?1:'any'} min={key==='count'?3:1} max={key==='count'?24:600} value={values[key]}
                onFocus={()=>select(sectionOf[key])} onChange={e=>change({name,values:{...values,[key]:e.target.value}})}/><small>{key==='count'?'×':'mm'}</small></span>
            </label>)}
          </section>)}
          <section>
            <h3><Palette/>رنگ نمایش</h3>
            <div className="swatches">{swatches.map(([label,hex],i)=><button key={hex} title={label} aria-label={label} aria-pressed={colour===i} style={{'--swatch':hex}} onClick={()=>{paint(i);scene.current?.color(hex)}}/>)}<span>{swatches[colour][0]}</span></div>
          </section>
        </div>
      </aside>}
      <article>
        <div className="workspace">
          <div className="render" ref={host}/>
          <div className="views">{[['iso','سه‌بعدی'],['top','بالا'],['front','روبه‌رو'],['side','کنار']].map(([id,t])=><button key={id} onClick={()=>view(id)} aria-pressed={mode===id}>{id==='iso'&&<Box size={15}/>}{t}</button>)}</div>
          <div className="modes">
            <Tool title="تنظیم نما" icon={Scan} onClick={()=>view('iso')}/>
            <Tool title="بزرگ‌نمایی" icon={ZoomIn} onClick={()=>scene.current?.zoom(1.2)}/>
            <Tool title="کوچک‌نمایی" icon={ZoomOut} onClick={()=>scene.current?.zoom(1/1.2)}/>
            <i/>
            <Tool title="نمای مش" active={wire} icon={Orbit} onClick={()=>{scene.current?.wire(!wire);toggleWire(!wire)}}/>
            <Tool title="شبکه" active={grid} icon={Grid3x3} onClick={()=>{scene.current?.grid(!grid);toggleGrid(!grid)}}/>
          </div>
          <div className="orientation" dir="ltr"><span/> {mode?({iso:'ISO',front:'FRONT',top:'TOP',side:'RIGHT'})[mode]:'FREE'} &nbsp; / &nbsp; ORTHO</div>
          {webError&&<div className="notice">نمایش سه‌بعدی به WebGL 2 نیاز دارد. دریافت فایل همچنان ممکن است.</div>}
          {!part&&!error&&!webError&&<div className="notice">در حال ساخت مدل…</div>}
          {!visible&&<button className="notice" onClick={()=>show(true)}><Eye size={16}/>نمایش قطعه</button>}
          {error?<div className="error"><TriangleAlert size={18}/><div>{error}{part&&<small>آخرین هندسهٔ معتبر در نما باقی مانده است.</small>}</div></div>:!ready&&part&&<div className="stale">در حال بازسازی…</div>}
          {msg&&<div className="toast">{msg}</div>}
          <Axis/>
          <div className="help"><Mouse size={15}/>درگ برای چرخش · اسکرول برای زوم · درگ راست برای جابه‌جایی</div>
        </div>
      </article>
      {tree&&<aside className="tree">
        <h2><Layers/>درخت مدل<small>01</small></h2>
        <div className="branch">
          <div className="parent"><button onClick={()=>expand(!expanded)}>{expanded?<ChevronDown/>:<ChevronLeft/>}<Box/>{name}</button><Tool title={visible?'پنهان کردن مدل':'نمایش مدل'} icon={visible?Eye:EyeOff} onClick={()=>show(!visible)}/></div>
          {expanded&&<div className="children">{features.map(([id,text,Icon,key])=>
            <button key={id} aria-pressed={selected===id} onClick={()=>focus(key)}><Icon/>{text}<bdi>{valid?(key==='count'?'× '+p.count:'Ø '+p[key]):'—'}</bdi></button>)}</div>}
        </div>
        {valid&&<Plan p={p} selected={selected}/>}
        <div className="data">
          <h3><Ruler/>مشخصات مدل</h3>
          <div>حجم<bdi>{valid?(part.volume/1000).toFixed(2):'—'} cm³</bdi></div>
          <div>ارتفاع کل<bdi>{valid?+(p.plate+p.rise).toFixed(3):'—'} mm</bdi></div>
          <div>مثلث‌های مش<bdi>{valid?new DataView(decode(part.stl)).getUint32(80,true).toLocaleString('en-US'):'—'}</bdi></div>
        </div>
      </aside>}
    </main>
    <footer>
      <div className={error?'bad':'status'}>{error?<TriangleAlert/>:valid?<CheckCircle2/>:<LoaderCircle/>}{error?'خطای ورودی':valid?'مدل معتبر':'در حال ساخت'}</div>
      <i/><div><Move3d/>ابعاد<bdi>{valid?p.outer+' × '+p.outer+' × '+ +(p.plate+p.rise).toFixed(3):'—'} mm</bdi></div>
      <i/><div><Clock3/>ساخت<bdi>{valid?part.ms:'—'} ms</bdi></div>
      <div className="engine" dir="ltr"><span/> Open CASCADE <i/>mm</div>
    </footer>
  </>
}
createRoot(document.querySelector('#root')).render(<App/>)
