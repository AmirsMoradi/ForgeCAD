import * as T from 'three'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {STLLoader} from 'three/examples/jsm/loaders/STLLoader.js'
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export function viewer(host,onOrbit) {
  const renderer = new T.WebGLRenderer({antialias:true,alpha:true})
  const canvas = renderer.domElement
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,2))
  host.appendChild(canvas)
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.1,5000)
  camera.up.set(0,0,1)
  const controls=new OrbitControls(camera,canvas)
  controls.addEventListener('start',()=>onOrbit())
  controls.minZoom=.25
  controls.maxZoom=16
  controls.screenSpacePanning=true
  const studio=new RoomEnvironment()
  const pmrem=new T.PMREMGenerator(renderer)
  const env=pmrem.fromScene(studio,.04)
  scene.environment=env.texture
  pmrem.dispose()
  studio.dispose()
  const metal=new T.MeshStandardMaterial({color:0xb2c7dc,metalness:.73,roughness:.36,side:T.DoubleSide})
  const ink=new T.LineBasicMaterial({color:0xe1f8ff,transparent:true,opacity:.78})
  const model=new T.Group()
  scene.add(model, new T.HemisphereLight(0xe4f6ff,0x657e9c,1.12))
  function light(col,i,x,y,z) {
    const l=new T.DirectionalLight(col,i)
    l.position.set(x,y,z)
    scene.add(l)
  }
  light(0xfff8ec,2.25,-3,-4,6)
  light(0x74eade,1.6,2,4,2)
  light(0xbdd7ff,1.15,5,-2,1)
  const ground=new T.Group()
  scene.add(ground)
  const grid=new T.GridHelper(1600,80,0x536279,0x404f65)
  grid.rotation.x=Math.PI/2
  grid.material.transparent=true
  grid.material.opacity=.29
  ground.add(grid)
  const stamp=document.createElement('canvas')
  stamp.width=stamp.height=256
  const ctx=stamp.getContext('2d')
  const grad=ctx.createRadialGradient(128,128,0,128,128,128)
  grad.addColorStop(0,'rgba(0,5,12,.9)')
  grad.addColorStop(.63,'rgba(0,5,12,.67)')
  grad.addColorStop(1,'rgba(0,5,12,0)')
  ctx.fillStyle=grad
  ctx.fillRect(0,0,256,256)
  const tex=new T.CanvasTexture(stamp)
  const shade=new T.Mesh(new T.PlaneGeometry(230,230),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}))
  shade.position.z=.2
  ground.add(shade)
  let span=245
  function draw(){
    renderer.render(scene,camera)
    const q=camera.quaternion.clone().invert()
    host.parentElement.querySelectorAll('.axis > g').forEach((g,i)=>{
      const v=new T.Vector3().setComponent(i,1).applyQuaternion(q)
      const x=+v.x*25, y=-v.y*25
      g.firstChild.setAttribute('x2',x)
      g.firstChild.setAttribute('y2',y)
      g.lastChild.setAttribute('transform','translate('+x+','+y+')')
    })
  }
  function size(){
    const w=host.clientWidth,h=host.clientHeight
    if(!w||!h) return
    renderer.setSize(w,h)
    const factor=Math.max(span/h,span*1.04/w)/2
    Object.assign(camera,{left:-w*factor,right:w*factor,top:h*factor,bottom:-h*factor})
    camera.updateProjectionMatrix()
    draw()
  }
  const obs = new ResizeObserver(size)
  obs.observe(host)
  controls.addEventListener('change',draw)
  function view(mode){
    const xyz={iso:[.86,-1.23,1.06],top:[0,-.00001,1],front:[0,-1,0],side:[1,0,0]}[mode]
    camera.position.set(...xyz).normalize().multiplyScalar(1800)
    controls.target.set(0,0,0)
    camera.zoom=1
    controls.update()
    size()
  }
  function clear(){
    model.children.forEach(c=>c.geometry.dispose())
    model.clear()
  }
  view('iso')
  return {
    load(buffer) {
      const raw=new STLLoader().parse(buffer)
      raw.computeBoundingBox()
      const box=raw.boundingBox, d=box.getSize(new T.Vector3())
      raw.center()
      // Smooth adjacent tessellation strips while preserving 90-degree rims.
      const normals=raw.getAttribute('normal')
      for(let i=0;i<normals.count;i++){
        if(Math.abs(normals.getZ(i))<.5) normals.setXYZ(i,0,0,0)
      }
      const geom=mergeVertices(raw,.0001)
      geom.computeVertexNormals()
      const edges=new T.EdgesGeometry(raw,24)
      raw.dispose()
      clear()
      model.add(new T.Mesh(geom,metal),new T.LineSegments(edges,ink))
      const scale=160/d.x
      model.scale.setScalar(scale)
      ground.position.z=-d.z*scale/2-1
      span=Math.hypot(160,d.z*scale)*1.25
      size()
    },
    view,
    color(hex){metal.color.set(hex);draw()},
    visible(on){model.visible=shade.visible=on;draw()},
    zoom(ratio){
      camera.zoom=T.MathUtils.clamp(camera.zoom*ratio,controls.minZoom,controls.maxZoom)
      camera.updateProjectionMatrix()
      draw()
    },
    snapshot(cb){
      renderer.setClearColor(0x182433,1)
      draw()
      canvas.toBlob(cb,'image/png')
      renderer.setClearAlpha(0)
      draw()
    },
    grid(on){grid.visible=on;draw()},
    wire(on){metal.wireframe=on;draw()},
    destroy(){
      obs.disconnect()
      controls.dispose()
      clear()
      for(const obj of [shade,grid]){obj.geometry.dispose();obj.material.dispose()}
      env.dispose();tex.dispose();metal.dispose();ink.dispose();renderer.dispose();canvas.remove()
    }
  }
}
