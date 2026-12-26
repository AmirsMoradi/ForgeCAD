import React,{useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Box,Download,Grid3x3,RotateCcw,SlidersHorizontal,Orbit,Mouse,Scan,Layers,TriangleAlert,CheckCircle2,LoaderCircle,Hexagon,Clock3,Move3d} from 'lucide-react'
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
function download(result,ext) {
  const blob=new Blob([decode(result[ext])],{type:'application/octet-stream'})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download='Flange-'+result.p.outer+'mm-'+result.p.count+'H.'+ext
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
function Axis(){
  return <svg className="axis" viewBox="-40 -40 80 80">
    {['X','Y','Z'].map((l,i)=><g key={l} fill={['#ff9186','#7cd9ae','#89bfff'][i]}>
      <line stroke={['#ff9186','#7cd9ae','#89bfff'][i]} strokeWidth="1.7" x1="0" y1="0"/>
      <g><circle r="8"/><text fill="#111e2a" y="3.6" textAnchor="middle">{l}</text></g>
    </g>)}
  </svg>
}
function App(){
  const initial=Object.keys(presets)[0]
  const [values,set]=useState(presets[initial]),[name,choose]=useState(initial)
  const [part,save]=useState(null), [error,fail]=useState(''), [webError,warn]=useState(false)
  const [grid,toggleGrid]=useState(true), [wire,toggleWire]=useState(false)
  const host=useRef(null), scene=useRef(null)
  const ready=part?.source===values
  useEffect(()=>{
    try{scene.current=viewer(host.current)}catch(e){console.error(e);warn(true)}
    return ()=>scene.current?.destroy()
  },[])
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
      }catch(e){if(active)fail('ارتباط با موتور قطع است. Start.cmd را اجرا کن.')}
    },320)
    return ()=>{active=false;clearTimeout(timer);ctrl.abort()}
  },[values])
  function preset(n){choose(n);set({...presets[n]});scene.current?.view('iso')}
  const valid=ready&&!error
  return <>
    <header>
      <div className="brand" dir="ltr"><div className="logo"><Hexagon size={29}/><Box size={16}/></div>Forge<span>CAD</span><small>0.1</small></div>
      <div className="doc"><Layers size={17}/>فلنج پارامتریک</div>
      <div className="exports" dir="ltr">{['step','stl'].map(ext=><button key={ext} disabled={!valid} className={ext==='step'?'primary':''} onClick={()=>download(part,ext)}><Download size={16}/>{ext.toUpperCase()}</button>)}</div>
    </header>
    <main>
      <aside>
        <div className="title"><SlidersHorizontal size={18}/><strong>پارامترهای قطعه</strong>
          <button title="بازنشانی ابعاد" onClick={()=>preset(name)}><RotateCcw size={16}/></button>
        </div>
        <div className="fields">
          <select aria-label="الگوی پایه" value={name} onChange={e=>preset(e.target.value)}>{Object.keys(presets).map(n=><option key={n}>{n}</option>)}</select>
          {groups.map(([group,map],i)=><section key={group}>
            <h3><span>0{i+1}</span>{group}</h3>
            {Object.entries(map).map(([key,label])=><label key={key}>{label}
              <span className="value" dir="ltr"><input aria-label={label} type="number" step={key==='count'?1:'any'} min={key==='count'?3:1} max={key==='count'?24:600} value={values[key]}
                onChange={e=>set({...values,[key]:e.target.value})}/><small>{key==='count'?'×':'mm'}</small></span>
            </label>)}
          </section>)}
          {error&&<div className="error"><TriangleAlert size={18}/>{error}</div>}
        </div>
      </aside>
      <article>
        <div className="workspace">
          <div className="render" ref={host}/>
          <div className="tools">
            <div className="views">{[['iso','سه‌بعدی'],['top','بالا'],['front','روبه‌رو']].map(([id,t])=><button key={id} onClick={()=>scene.current?.view(id)}>{id==='iso'&&<Box size={16}/>}{t}</button>)}</div>
            <div className="modes">
              <button title="تنظیم نما" onClick={()=>scene.current?.view('iso')}><Scan size={18}/></button>
              <button title="نمای مش" aria-pressed={wire} onClick={()=>{scene.current?.wire(!wire);toggleWire(!wire)}}><Orbit size={18}/></button>
              <button title="شبکه" aria-pressed={grid} onClick={()=>{scene.current?.grid(!grid);toggleGrid(!grid)}}><Grid3x3 size={17}/></button>
            </div>
          </div>
          {webError&&<div className="notice">نمایش سه‌بعدی به WebGL 2 نیاز دارد. دریافت فایل همچنان ممکن است.</div>}
          {!part&&!error&&!webError&&<div className="notice">در حال ساخت مدل…</div>}
          {part&&!ready&&<div className="stale">نمایش آخرین مدل معتبر</div>}
          <Axis/>
          <div className="help"><Mouse size={15}/>درگ برای چرخش · اسکرول برای زوم · کلیک راست و درگ برای جابه‌جایی</div>
        </div>
        <footer>
          <div className={error?'bad':'status'}>{error?<TriangleAlert/>:valid?<CheckCircle2/>:<LoaderCircle/>}{error?'خطای ورودی':valid?'مدل معتبر':'در حال ساخت'}</div>
          <div><Box/>حجم<bdi>{valid?(part.volume/1000).toFixed(2):'—'} cm³</bdi></div>
          <div><Move3d/>ابعاد<bdi>{valid?part.p.outer+' × '+part.p.outer+' × '+ +(part.p.plate+part.p.rise).toFixed(3):'—'} mm</bdi></div>
          <div><Clock3/>ساخت<bdi>{valid?part.ms:'—'} ms</bdi></div>
        </footer>
      </article>
    </main>
  </>
}
createRoot(document.querySelector('#root')).render(<App/>)
