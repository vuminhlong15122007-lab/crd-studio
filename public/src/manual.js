;(function(){
'use strict'

const toggle=document.getElementById('route-mode')
if(!toggle)return
const api=window.CRDWorkspaceAPI
const viewport=document.getElementById('viewport')
const canvas=document.getElementById('canvas')
const move=document.getElementById('move-cards')
const notice=document.getElementById('move-notice')
const namespace='http://www.w3.org/2000/svg'
const diagram=()=>canvas.querySelector('svg > g[transform]')
const groups=()=>[...diagram()?.children||[]].filter(el=>el.hasAttribute('data-edge-id')&&!el.hasAttribute('data-node-id'))
const key=title=>'crd-manual-routes-v1:'+title
const sessions=new Map(),privateRoutes=new Map()
window.addEventListener('crd:document',()=>privateRoutes.clear())
const grid=8
const stub=16
let selected=-1, overlay, drag, restoreMove, hideNotice, switching=false
function message(text){
 notice.textContent=text
 notice.hidden=false
 clearTimeout(hideNotice)
 hideNotice=setTimeout(()=>notice.hidden=true,3500)
}
function svg(tag,attributes={}){
 const element=document.createElementNS(namespace,tag)
 for(const [name,value] of Object.entries(attributes))element.setAttribute(name,value)
 return element
}
const style=document.createElement('style')
style.textContent=
 '#viewport.route-mode [data-edge-hit]{stroke-width:20;vector-effect:non-scaling-stroke;cursor:pointer}'+
 '#viewport.route-mode [data-node-id]{cursor:default}'+
 '#viewport.route-mode [data-edge-id]:focus-visible [data-wire]{stroke-width:4}'+
 '.manual-handles .manual-preview{fill:none;stroke:#0c8370;stroke-width:2.5;stroke-linejoin:round;vector-effect:non-scaling-stroke;pointer-events:none}'+
 '.manual-handles .manual-grip{fill:none;stroke:#d6f7ea;stroke-width:8;stroke-linecap:round;vector-effect:non-scaling-stroke;pointer-events:none}'+
 '.manual-handles [data-manual-segment]{stroke:#066b5a;stroke-width:3;stroke-linecap:round;vector-effect:non-scaling-stroke;touch-action:none;cursor:ns-resize}'+
 '.manual-handles [data-manual-segment][data-axis="0"]{cursor:ew-resize}'+
 '.manual-handles [data-manual-segment]:focus-visible{stroke:#101d2f;stroke-width:6}'+
 '.manual-route-actions{display:flex;gap:6px;position:absolute;top:48px;right:12px;z-index:4}'+
 '.manual-route-actions[hidden]{display:none}'+
 '.manual-route-actions button{background:#fff;border:1px solid #b4d3c8;border-radius:8px;color:#166451;padding:7px 10px;font-size:12px;cursor:pointer}'+
 '.manual-route-actions button:hover{background:#e5f4ed}'
document.head.append(style)
const actions=document.createElement('div')
actions.className='manual-route-actions'
actions.hidden=true
const reset=document.createElement('button')
reset.type='button'
reset.textContent='Tự đi dây lại'
reset.dataset.manualReset='true'
actions.append(reset)
viewport.parentElement.append(actions)
function clearOverlay(){
 overlay?.remove()
 overlay=null
 actions.hidden=true
}
function deselect(){
 selected=-1
 cancelDrag()
 clearOverlay()
}
function toggleMode(){
 const active=toggle.getAttribute('aria-pressed')!=='true'
 switching=true
 if(active){
  restoreMove=move.getAttribute('aria-pressed')==='true'
  if(restoreMove)move.click()
  if(document.getElementById('connect-cards').getAttribute('aria-pressed')==='true'){
   document.getElementById('connect-cards').click()
   if(move.getAttribute('aria-pressed')==='true')move.click()
  }
 }else{
  deselect()
  if(restoreMove&&move.getAttribute('aria-pressed')!=='true')move.click()
 }
 toggle.setAttribute('aria-pressed',String(active))
 viewport.classList.toggle('route-mode',active)
 canvas.classList.toggle('manual-routing',active)
 switching=false
 if(active){
  const showAll=viewport.querySelector('.show-all')
  if(showAll)showAll.click()
  message('Bấm đường nối, rồi kéo vạch nổi để đổi đường đi.')
 }
}
toggle.addEventListener('click',toggleMode)
move.addEventListener('click',()=>{
 if(switching||toggle.getAttribute('aria-pressed')!=='true')return
 restoreMove=false
 toggleMode()
})
const samePoint=(a,b)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1]
function memory(title){
 if(api.cloudDocument){if(!privateRoutes.has(title))privateRoutes.set(title,new Map());return privateRoutes.get(title)}
 if(sessions.has(title))return sessions.get(title)
 let entries
 try{entries=JSON.parse(localStorage.getItem(key(title))||'[]')}catch{}
 const store=new Map(Array.isArray(entries)?entries.slice(0,200).filter(item=>Array.isArray(item)&&item.length===2):[])
 sessions.set(title,store)
 return store
}
function save(title,store){
 if(api.cloudDocument)return
 try{localStorage.setItem(key(title),JSON.stringify([...store]))}
 catch{message('Vị trí dây được giữ trong phiên này.')}
}
const signature=route=>JSON.stringify([route.ids,route.points[0],route.points.at(-1)])
const pointString=points=>points.map(p=>p.join(',')).join(' ')
function appliedRecord(store,route){
 const record=store.get(signature(route))
 return record&&JSON.stringify(record.points)===JSON.stringify(route.points)?record:null
}
const segmentAxis=(a,b)=>a[0]===b[0]?1:0
function onSegment(a,b,point,inset=0){
 if(a[0]!==b[0]&&a[1]!==b[1])return false
 const axis=segmentAxis(a,b),cross=1-axis
 const min=Math.min(a[axis],b[axis]),max=Math.max(a[axis],b[axis])
 return Math.abs(a[cross]-point[cross])<.01&&point[axis]>=min+inset-.01&&point[axis]<=max-inset+.01
}
function onPath(points,point,inset=0){
 return points.slice(1).some((b,i)=>onSegment(points[i],b,point,inset))
}
function markerOnPath(points,mark,point){
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i]
  if(onSegment(a,b,point,Math.max(9,mark.halfWidth||12))){
   return {...mark,x:point[0],y:point[1],angle:Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI}
  }
 }
}
function orthogonal(points,layout){
 return Array.isArray(points)&&points.length>1&&points.length<200&&points.every((p,i)=>
  Array.isArray(p)&&p.length===2&&p.every((v,d)=>Number.isFinite(v)&&v>=0&&v<=(d?layout.height:layout.width))&&
  (!i||((p[0]===points[i-1][0])!==(p[1]===points[i-1][1]))))
}
function selfCrossing(points){
 for(let i=0;i<points.length-1;i++){
  const a=points[i],b=points[i+1],axis=segmentAxis(a,b)
  for(let j=i+2;j<points.length-1;j++){
   const c=points[j],d=points[j+1]
   if(axis===segmentAxis(c,d)){
    if([a,b].some(p=>onSegment(c,d,p))||[c,d].some(p=>onSegment(a,b,p)))return true
   }else{
    const joint=axis===0?[c[0],a[1]]:[a[0],c[1]]
    if(onSegment(a,b,joint)&&onSegment(c,d,joint))return true
   }
  }
 }
 return false
}
function routeAnchors(route,routes){
 const points=[...route.junctions||[]]
 const ids=new Set(route.ids)
 for(const other of routes){
  if(other===route||!other.ids.some(id=>ids.has(id)))continue
  points.push(other.points[0],other.points.at(-1),...other.junctions||[])
 }
 return points.filter(point=>onPath(route.points,point))
}
function segmentChoices(route,routes){
 if(route.clusterTrunk||route.clusterArm||!route.ids.length)return []
 const anchors=routeAnchors(route,routes)
 return route.points.slice(1).map((b,i)=>{
  const a=route.points[i],axis=segmentAxis(a,b)
  const first=i===0||anchors.some(p=>samePoint(a,p))
  const last=i===route.points.length-2||anchors.some(p=>samePoint(b,p))
  const length=Math.abs(b[axis]-a[axis])
  if(length<(first?stub:0)+(last?stub:0)+20||anchors.some(p=>onSegment(a,b,p,.5)))return null
  const direction=Math.sign(b[axis]-a[axis])
  return {a,b,i,axis,first,last,anchors,direction}
 }).filter(Boolean)
}
function moveSegment(route,segment,delta){
 const {i,axis,first,last,direction}=segment
 const cross=1-axis
 const [a,b]=[segment.a.slice(),segment.b.slice()]
 if(first)a[axis]+=direction*stub
 if(last)b[axis]-=direction*stub
 const start=a.slice(),end=b.slice()
 start[cross]+=delta
 end[cross]+=delta
 const points=[...route.points.slice(0,i+(first?1:0)),...(first?[a]:[]),start,end,
  ...(last?[b]:[]),...route.points.slice(i+(last?1:2))]
 // A drag can land on a bend. Remove zero length legs only when this
 // preserves every attached line and each marker's reserved space.
 const compact=[]
 for(const p of points){
  if(samePoint(compact.at(-1),p))continue
  const x=compact.at(-2),y=compact.at(-1)
  if(x&&y&&onSegment(x,p,y))compact.pop()
  compact.push(p)
 }
 if(!segment.anchors.every(p=>onPath(compact,p)))return
 const marks=route.marks.map(mark=>{
  const point=[mark.x,mark.y]
  if(onSegment(segment.a,segment.b,point)){
   if(!onSegment(a,b,point))return null
   point[cross]+=delta
  }
  return markerOnPath(compact,mark,point)
 })
 if(marks.some(m=>!m))return
 return {...route,points:compact,marks}
}
function validRoute(previous,route,layout){
 if(!route||!orthogonal(route.points,layout)||selfCrossing(route.points)||
   !samePoint(previous.points[0],route.points[0])||!samePoint(previous.points.at(-1),route.points.at(-1)))return false
 if(previous.marks.length!==route.marks.length||
    layout.frames.some(frame=>boundaryPasses(route.points,frame)>boundaryPasses(previous.points,frame)))return false
 return routeAnchors(previous,layout.routes).every(p=>onPath(route.points,p))&&
  route.marks.every((m,i)=>m.kind===previous.marks[i].kind&&onPath(route.points,[m.x,m.y],Math.max(9,m.halfWidth||12)))
}
function boundaryPasses(points,frame){
 let count=0
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i]
  const axis=segmentAxis(a,b),cross=1-axis
  const start=[frame.x,frame.y],end=[frame.x+frame.w,frame.y+frame.h]
  if(a[cross]<=start[cross]||a[cross]>=end[cross])continue
  const low=Math.min(a[axis],b[axis]),high=Math.max(a[axis],b[axis])
  for(const border of [start[axis],end[axis]])if(low<border&&high>border)count++
 }
 return count
}
function withRoute(result,index,route){
 const previous=result.layout.routes[index]
 if(!validRoute(previous,route,result.layout))return
 const routes=result.layout.routes.slice()
 routes[index]=route
 const layout={...result.layout,routes}
 const audit=CRD.audit(layout,result.plan)
 if(audit.errors.length)return
 return withLayout(result,layout,audit)
}
function withLayout(result,layout,audit){
 let svgText
 const updated=Object.fromEntries(Object.keys(result).filter(name=>name!=='svg').map(name=>[name,result[name]]))
 updated.layout={...layout,audit}
 Object.defineProperty(updated,'svg',{enumerable:true,get(){
  return svgText??=CRD.svg(updated.model,updated.layout,{view:updated.layout.view})
 }})
 return updated
}
function snapshot(base,route){
 return {
  basePoints:base.points,baseMarks:base.marks,
  points:route.points,marks:route.marks.map(m=>[m.kind,m.x,m.y])
 }
}
function applySaved(route,stored,layout){
 if(!stored||JSON.stringify(route.points)!==JSON.stringify(stored.basePoints)||
    !Array.isArray(stored.marks)||route.marks.length!==stored.marks.length)return
 if(!stored.marks.every((m,i)=>Array.isArray(m)&&m[0]===route.marks[i].kind))return
 if(!orthogonal(stored.points,layout))return
 const marks=route.marks.map((m,i)=>markerOnPath(stored.points,m,stored.marks[i].slice(1)))
 if(marks.some(m=>!m))return
 const candidate={...route,points:stored.points,marks}
 if(validRoute(route,candidate,layout))return candidate
}
function restore(result){
 const store=memory(result.model.title)
 if(!store.size)return result
 const routes=result.layout.routes.map(route=>applySaved(route,store.get(signature(route)),result.layout)||route)
 if(routes.every((route,i)=>route===result.layout.routes[i]))return result
 const layout={...result.layout,routes}
 let audit=CRD.audit(layout,result.plan)
 if(audit.errors.length){
  const conflicts=new Set(audit.errors.flatMap(([, ...ids])=>ids))
  layout.routes=routes.map((route,i)=>route.ids.some(id=>conflicts.has(id))?result.layout.routes[i]:route)
  audit=CRD.audit(layout,result.plan)
  if(audit.errors.length||layout.routes.every((route,i)=>route===result.layout.routes[i]))return result
 }
 return withLayout(result,layout,audit)
}
function updatedMarkup(before,after,index){
 const elements=groups(),svgRoot=canvas.querySelector('svg')
 if(!CRD.routeMarkup||!svgRoot||elements.length!==after.layout.routes.length)return false
 const hatch=svgRoot.querySelector('pattern')?.id
 const box=(a,b)=>({x:Math.min(a[0],b[0]),y:Math.min(a[1],b[1]),w:Math.abs(a[0]-b[0]),h:Math.abs(a[1]-b[1])})
 const segments=route=>new Map(route.points.slice(1).map((b,i)=>{
  const bounds=box(route.points[i],b)
  return [Object.values(bounds).join(','),bounds]
 }))
 const oldSegments=segments(before.layout.routes[index]),newSegments=segments(after.layout.routes[index])
 const changed=[...oldSegments].filter(([key])=>!newSegments.has(key)).concat([...newSegments].filter(([key])=>!oldSegments.has(key))).map(([,bounds])=>bounds)
 const overlaps=(a,b)=>a.x<=b.x+b.w&&a.x+a.w>=b.x&&a.y<=b.y+b.h&&a.y+a.h>=b.y
 // Organization outlines have wire gaps. Use the regular renderer if a
 // changed part reaches an outline so its gaps are updated together.
 for(const {x,y,w,h} of after.layout.frames){
  const sides=[{x,y,w,h:0},{x,y:y+h,w,h:0},{x,y,w:0,h},{x:x+w,y,w:0,h}]
  if(sides.some(side=>changed.some(part=>overlaps(part,side))))return false
 }
 const affected=new Set([index])
 after.layout.routes.forEach((r,i)=>{
  if(r.points.slice(1).some((b,j)=>changed.some(a=>overlaps(a,box(r.points[j],b)))))affected.add(i)
 })
 const markup=CRD.routeMarkup(after.layout.routes,after.model.edges,hatch)
 const targets=[...affected]
 const doc=new DOMParser().parseFromString('<svg xmlns="'+namespace+'">'+targets.map(i=>markup[i]).join('')+'</svg>','image/svg+xml')
 if(doc.querySelector('parsererror')||doc.documentElement.children.length!==targets.length)return false
 const fragments=[...doc.documentElement.children].map(el=>document.importNode(el,true))
 for(const [k,i] of targets.entries()){
  const previous=elements[i],fragment=fragments[k]
  if(previous.classList.length)fragment.setAttribute('class',previous.getAttribute('class'))
  if(previous.dataset.familyHint){
   fragment.dataset.familyHint=previous.dataset.familyHint
   fragment.setAttribute('aria-label',previous.getAttribute('aria-label'))
   const title=previous.querySelector('title')
   if(title)fragment.prepend(title.cloneNode(true))
  }
  previous.replaceWith(fragment)
 }
 return true
}
function commit(result,route,remove=false){
 if(result.ast.source!==api.source){message('Hãy dựng mã hiện tại trước khi chỉnh đường đi.');return}
 const index=selected
 const updated=withRoute(result,index,route)
 if(!updated){message('Đường này chạm thẻ hoặc đè dây. Hãy thử một vị trí khác.');return}
 const previous=result.layout.routes[index],store=memory(result.model.title)
 const stored=appliedRecord(store,previous)
 if(!api.applyManualLayout(updated,updatedMarkup(result,updated,index)))return
 if(remove)store.delete(signature(previous))
 else store.set(signature(previous),snapshot(stored?{points:stored.basePoints,marks:stored.baseMarks}:{
  points:previous.points,marks:previous.marks.map(m=>[m.kind,m.x,m.y])
 },route))
 save(result.model.title,store)
 api.syncLayoutSource()
 selected=index
 drawHandles()
}
function point(event){
 return new DOMPoint(event.clientX,event.clientY).matrixTransform(overlay.getScreenCTM().inverse())
}
function cancelDrag(){
 if(!drag)return
 const {handle,id,preview}=drag
 drag=null
 preview.remove()
 if(handle.hasPointerCapture(id))handle.releasePointerCapture(id)
}
function dragSegment(handle,result,route,segment,event){
 if(event.button!==0)return
 event.stopImmediatePropagation()
 event.preventDefault()
 const coord=['x','y'][1-segment.axis]
 const start=point(event)[coord]
 const preview=svg('polyline',{class:'manual-preview',points:pointString(route.points)})
 overlay.prepend(preview)
 handle.setPointerCapture(event.pointerId)
 drag={handle,id:event.pointerId,preview}
 let pending
 handle.onpointermove=moveEvent=>{
  if(!drag||moveEvent.pointerId!==drag.id)return
  moveEvent.stopImmediatePropagation()
  const delta=Math.round((point(moveEvent)[coord]-start)/grid)*grid
  pending=delta?moveSegment(route,segment,delta):route
  preview.setAttribute('points',pointString(pending?.points||route.points))
  preview.style.opacity=pending?'1':'.25'
 }
 handle.onpointerup=up=>{
  if(!drag||up.pointerId!==drag.id)return
  up.stopImmediatePropagation()
  handle.onpointermove(up)
  cancelDrag()
  if(api.current===result&&pending!==route){
   if(pending)commit(result,pending)
   else message('Đoạn này cần chừa chỗ cho ký hiệu hoặc điểm nối.')
  }
 }
 handle.onpointercancel=handle.onlostpointercapture=cancelDrag
}
function drawHandles(){
 clearOverlay()
 const result=api.current,route=result?.layout.routes[selected],root=diagram()
 if(!route||!root)return
 overlay=svg('g',{class:'manual-handles'})
 root.append(overlay)
 const scale=Math.hypot(root.getScreenCTM()?.a||1,root.getScreenCTM()?.b||0)
 for(const segment of segmentChoices(route,result.layout.routes)){
  const {a,b,axis,i}=segment
  const center=a.map((value,n)=>(value+b[n])/2)
  const length=Math.min(Math.abs(a[axis]-b[axis])/2-3,15/scale)
  const g=svg('g')
  const from=center.slice(),to=center.slice()
  from[axis]-=length
  to[axis]+=length
  const lines={x1:from[0],y1:from[1],x2:to[0],y2:to[1]}
  const hit=svg('line',{...lines,stroke:'transparent','stroke-width':20,'vector-effect':'non-scaling-stroke',
   'pointer-events':'stroke','data-manual-hit':i,'data-axis':1-axis})
  const grip=svg('line',{...lines,class:'manual-grip'})
  const handle=svg('line',{...lines,'data-manual-segment':i,'data-axis':1-axis,tabindex:0,role:'button',
   'aria-label':axis===0?'Kéo đoạn ngang theo chiều dọc':'Kéo đoạn dọc theo chiều ngang'})
  handle.style.pointerEvents='none'
  hit.style.cursor=axis===0?'ns-resize':'ew-resize'
  g.append(hit,grip,handle)
  g.addEventListener('pointerdown',e=>dragSegment(hit,result,route,segment,e))
  handle.addEventListener('keydown',e=>{
   const keys=axis===0?['ArrowUp','ArrowDown']:['ArrowLeft','ArrowRight']
   if(!keys.includes(e.key))return
   e.preventDefault()
   e.stopImmediatePropagation()
   const next=moveSegment(route,segment,e.key===keys[0]?-grid:grid)
   if(next){commit(result,next);overlay?.querySelector('[data-manual-segment="'+i+'"]')?.focus()}
  })
  overlay.append(g)
 }
 if(!overlay.childElementCount)message('Đường này đang dùng chung điểm nối. Hãy chọn một nhánh dài hơn.')
 actions.hidden=!appliedRecord(memory(result.model.title),route)
}
reset.addEventListener('click',()=>{
 const result=api.current,route=result?.layout.routes[selected]
 if(!route)return
 const record=appliedRecord(memory(result.model.title),route)
 if(!record)return
 const oldMarks=result.layout.routes[selected].marks
 const original=record.baseMarks
 if(!Array.isArray(original)||original.length!==oldMarks.length)return
 const marks=oldMarks.map((m,i)=>markerOnPath(record.basePoints,m,original[i].slice(1)))
 if(marks.some(m=>!m))return
 commit(result,{...route,points:record.basePoints,marks},true)
})
canvas.addEventListener('click',e=>{
 if(toggle.getAttribute('aria-pressed')!=='true')return
 const route=e.target.closest('[data-edge-id]')
 if(!route){if(!e.target.closest('.manual-handles'))deselect();return}
 e.preventDefault()
 e.stopImmediatePropagation()
 selected=groups().indexOf(route)
 drawHandles()
},true)
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&toggle.getAttribute('aria-pressed')==='true'&&!document.querySelector('dialog[open]')){
  e.preventDefault()
  e.stopImmediatePropagation()
  if(drag)cancelDrag()
  else toggleMode()
 }
},true)
window.addEventListener('crd:built',deselect)
window.CRDManual={restore,
 snapshot(result){
  const store=memory(result.model.title)
  return result.layout.routes.filter(route=>appliedRecord(store,route)).map(route=>[signature(route),store.get(signature(route))])
 },
 loadSnapshot(title,items){
  const store=new Map()
  const validPoints=xs=>Array.isArray(xs)&&xs.length<=4096&&xs.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))
  const validMarks=xs=>Array.isArray(xs)&&xs.every(p=>Array.isArray(p)&&typeof p[0]==='string'&&Number.isFinite(p[1])&&Number.isFinite(p[2]))
  if(Array.isArray(items))for(const entry of items.slice(0,200)){
   const record=entry?.[1]
   if(typeof entry?.[0]==='string'&&validPoints(record?.points)&&validPoints(record.basePoints)&&validMarks(record.marks)&&validMarks(record.baseMarks)&&record.marks.length===record.baseMarks.length)store.set(entry[0],record)
  }
  if(api.cloudDocument){privateRoutes.clear();privateRoutes.set(title,store)}else{sessions.set(title,store);save(title,store)}
 }
}
})()
