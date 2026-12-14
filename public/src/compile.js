(function(C){
'use strict'
const step=16, snap=n=>Math.round(n/step)*step
const cx=b=>b.x+b.w/2,cy=b=>b.y+b.h/2
const distance=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])
const rect=(x,y,w,h)=>({x,y,w,h})
const pad=(b,n)=>rect(b.x-n,b.y-n,b.w+2*n,b.h+2*n)
const boxOf=(a,b)=>rect(Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))
const hit=(a,b)=>a.x<=b.x+b.w&&a.x+a.w>=b.x&&a.y<=b.y+b.h&&a.y+a.h>=b.y
const axis=(a,b)=>a[0]===b[0]?0:1
const between=(n,a,b)=>n>=Math.min(a,b)&&n<=Math.max(a,b)
const shortRoutesFirst=strategy=>strategy>=15||strategy%2===1
function simplify(points){
 const out=[]
 for(const p of points){
  const b=out.at(-1),a=out.at(-2)
  if(b&&!distance(b,p))continue
  if(a&&axis(a,b)===axis(b,p)&&between(b[1-axis(a,b)],a[1-axis(a,b)],p[1-axis(a,b)]))out.pop()
  out.push(p)
 }
 return out
}
function index(){
 // Each rectangle is indexed in every cell it touches. Count each match
 // only in the cell containing the top left of the intersection.
 const columns=new Map()
 function scan(b,stopAtFirst,filter,found){
  let count=0
  const x0=Math.floor(b.x/128),x1=Math.floor((b.x+b.w)/128)
  const y0=Math.floor(b.y/128),y1=Math.floor((b.y+b.h)/128)
  for(let i=x0;i<=x1;i++){
   const column=columns.get(i)
   if(!column)continue
   for(let j=y0;j<=y1;j++){
    const cell=column.get(j)
    if(!cell)continue
    for(const a of cell){
     if((i>x0&&a.x<i*128)||(j>y0&&a.y<j*128)||!hit(a,b))continue
     if(filter&&!filter(b,a))continue
     if(stopAtFirst)return 1
     if(found)found.push(a)
     count++
    }
   }
  }
  return count
 }
 return {
  add(b){
   for(let i=Math.floor(b.x/128);i<=Math.floor((b.x+b.w)/128);i++){
    if(!columns.has(i))columns.set(i,new Map())
    const column=columns.get(i)
    for(let j=Math.floor(b.y/128);j<=Math.floor((b.y+b.h)/128);j++){
     if(!column.has(j))column.set(j,[])
     column.get(j).push(b)
    }
   }
  },
  remove(b){
   for(let i=Math.floor(b.x/128);i<=Math.floor((b.x+b.w)/128);i++){
    const column=columns.get(i)
    if(!column)continue
    for(let j=Math.floor(b.y/128);j<=Math.floor((b.y+b.h)/128);j++){
     const cell=column.get(j),at=cell?.indexOf(b)
     if(at>=0)cell.splice(at,1)
    }
   }
  },
  get(b){const found=[];scan(b,false,null,found);return found},
  any(b,filter){return scan(b,true,filter,null)!==0},
  count(b,filter){return scan(b,false,filter,null)}
 }
}
function crossing(a,b){
 if(a.w===0&&b.w===0)return a.x===b.x&&Math.min(a.y+a.h,b.y+b.h)>Math.max(a.y,b.y)
 if(!a.h&&!b.h)return a.y===b.y&&Math.min(a.x+a.w,b.x+b.w)>Math.max(a.x,b.x)
 return false
}
function perpendicularCrossing(a,b){
 const h=a.h===0?a:b,v=a.h===0?b:a
 return h.h===0&&v.w===0&&h.x<v.x&&v.x<h.x+h.w&&v.y<h.y&&h.y<v.y+v.h
}
function pathfinder(start,end,allowed,cost,width,height,limit=12000,heuristic=2.2,cache){
 if(start[0]%16||start[1]%16)cache=null
 // Manhattan A* over empty cells. Heading is part of the search state.
 const heap=[],best=new Map(),moves=[[16,0],[0,16],[-16,0],[0,-16]]
 function offer(pt,dir,g,parent){
  const key=(pt[1]*(width+32)+pt[0])*4+dir
  if(best.has(key)&&best.get(key)<=g)return
  best.set(key,g)
  let i=heap.length
  const node={pt,dir,g,parent,key,f:g+distance(pt,end)*heuristic}
  while(i&&heap[(i-1)>>1].f>node.f){heap[i]=heap[(i-1)>>1];i=(i-1)>>1}
  heap[i]=node
 }
 offer(start,4,0,null)
 for(let iter=0;heap.length&&iter<limit;iter++){
  const n=heap[0],tail=heap.pop()
  if(heap.length){
   let i=0
   while(i*2+1<heap.length){
    let j=i*2+1
    if(j+1<heap.length&&heap[j+1].f<heap[j].f)j++
    if(heap[j].f>=tail.f)break
    heap[i]=heap[j];i=j
   }
   heap[i]=tail
  }
  if(best.get(n.key)!==n.g)continue
  if(distance(n.pt,end)===0){
   const result=[]
   for(let k=n;k;k=k.parent)result.push(k.pt)
   return simplify(result.reverse())
  }
  for(let d=0;d<4;d++){
   if(n.dir!==4&&Math.abs(n.dir-d)===2)continue
   const p=[n.pt[0]+moves[d][0],n.pt[1]+moves[d][1]]
   if(p[0]<16||p[1]<16||p[0]>=width-8||p[1]>=height-8)continue
   // Each arrival direction specifies a unique segment. Its cost is stable
   // until the next connection reserves a port or adds a wire.
   const slot=cache?((p[1]/16*cache.cols+p[0]/16)*4+d):0
   let value=cache?.values[slot]||0
   if(!value){
    const segment=boxOf(n.pt,p)
    value=allowed(segment)?1+cost(segment,p):-1
    if(cache){cache.values[slot]=value;cache.touched.push(slot)}
   }
   if(value<0)continue
   offer(p,d,n.g+15+(n.dir!==4&&n.dir!==d?32:0)+value,n)
  }
 }
}
function route(p,l,report,patch){
 const obstacles=index(),wires=index(),segmentsByRoute=new Map()
 const routes=[],used=new Set(),pending=[],blocks=[]
 let refining=false,grid
 l.routes=routes
 function indexBlock(block,delta){
  if(delta>0)obstacles.add(block)
  else obstacles.remove(block)
  if(grid)paintGrid(grid.blocked,block,delta)
 }
 function addBlock(b,id,owner){
  const item={...b,id,owner}
  blocks.push(item)
  indexBlock(item,1)
 }
 function indexRoute(r){
  const segments=[]
  for(let i=1;i<r.points.length;i++){
   const segment={...boxOf(r.points[i-1],r.points[i]),r}
   wires.add(segment);segments.push(segment)
   if(grid)paintGrid(segment.w?grid.horizontal:grid.vertical,segment,1)
  }
  segmentsByRoute.set(r,segments)
 }
 function unindexRoute(r){
  for(const segment of segmentsByRoute.get(r)){
   wires.remove(segment)
   if(grid)paintGrid(segment.w?grid.horizontal:grid.vertical,segment,-1)
  }
  segmentsByRoute.delete(r)
  for(const block of blocks)if(block.owner===r)indexBlock(block,-1)
 }
 for(const b of l.boxes)addBlock(pad(b,9),b.id)
 for(const f of l.frames)addBlock(rect(f.x+6,f.y+4,f.w-12,34),'title:'+f.id)
 const clear=b=>!obstacles.any(b)&&!wires.any(b,crossing)
 const frameBlocks=l.frames.map(f=>({...pad(f,6),frame:f}))
 const avoid=b=>clear(b)&&!frameBlocks.some(block=>hit(block,b))
 function corridors(a,b){
  const inside=(end,f)=>Array.isArray(end)
   ? end[0]>f.x&&end[0]<f.x+f.w&&end[1]>f.y&&end[1]<f.y+f.h
   : end!==f&&end.x>f.x&&end.x+end.w<f.x+f.w&&end.y>f.y&&end.y+end.h<f.y+f.h
  const outside=[],within=[],access=[]
  for(const block of frameBlocks){
   const f=block.frame,left=inside(a,f),right=inside(b,f)
   if(!left&&!right)outside.push(block)
   else if(left&&right)within.push(f)
   else access.push({f,left})
  }
  return {outside,within,access}
 }
 const densityCost=l.pass?1200:l.variant!==undefined?360:l.strategy===13||l.strategy>=15?240:l.strategy?95:24
 const cost=b=>refining||p.dense?wires.count(b,perpendicularCrossing)*(l.densePolish?5200:1600):wires.count(b)*densityCost
 function register(r,includeMarks=true){
  routes.push(r)
  indexRoute(r)
  if(includeMarks)indexMarks(r)
  return r
 }
 function indexMarks(r){
  for(const m of r.marks){
   const half=Math.max(14,m.halfWidth||14)
   addBlock(rect(m.x-half-4,m.y-17,2*half+8,34),'mark:'+r.ids.join(),r)
  }
 }
 function record(edges,points,opts={}){
  const first=edges[0],a=C.appearance(first)
  points=simplify(points)
  if(points.length<2)return
  return register({ids:edges.map(e=>e.id),points,legend:edges,kind:first.kind,color:a.color,double:false,dash:false,startArrow:false,endArrow:false,marks:[],...opts})
 }
 function port(b,side,bias=0){
  const vertical=side==='T'||side==='B',dir=side==='L'||side==='T'?-1:1
  const mid=vertical?cx(b):cy(b),half=(vertical?b.w:b.h)/2
  const frame=['organization','branch'].includes(b.kind)
  const normal=vertical?b.y+(dir>0?b.h:0):b.x+(dir>0?b.w:0)
  const next=dir>0?Math.ceil((normal+15)/16)*16:Math.floor((normal-15)/16)*16
  for(let i=0;i<2*half/16+4;i++){
   const t=snap(mid)+bias+(i%2?1:-1)*Math.ceil(i/2)*16
   if(Math.abs(t-mid)>half-8||frame&&(!vertical&&t<b.y+40||side==='T'))continue
   const point=vertical?[t,normal]:[normal,t]
   const exit=vertical?[t,next]:[next,t]
   const stub=boxOf(point,exit)
   if(used.has(point.join())||obstacles.get(stub).some(o=>o.id!==b.id)||wires.any(stub,crossing))continue
   return {point,exit,side}
  }
 }
 const fixed=point=>({point,exit:point})
 function reserve(a){used.add(a.point.join());return a.point}
 const choices=(b,sides)=>{
  if(Array.isArray(b))return [fixed(b)]
  const frame=b.kind==='branch'||b.kind==='organization'
  if(!refining&&!p.dense)return sides.flatMap(side=>frame?[port(b,side),port(b,side,-64),port(b,side,64)]:[port(b,side)]).filter(Boolean)
  const offsets=l.densePolish&&refining?[0,-32,32,-64,64,-112,112,-176,176,-256,256,-352,352]:p.dense?[0,-80,80,-144,144]:[0,-32,32,-64,64]
  const unique=new Map()
  for(const side of sides)for(const bias of offsets){
   const endpoint=port(b,side,bias)
   if(endpoint)unique.set(endpoint.point.join(),endpoint)
  }
  return [...unique.values()]
 }
 function markPositions(points,marks,needHorizontal){
  if(!marks.length)return []
  const sizes=marks.map(m=>Math.max(16,m.halfWidth||14)*2+12)
  const span=sizes.reduce((a,b)=>a+b,0)
  const candidates=[]
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],d=distance(a,b),horizontal=a[1]===b[1]
   if(needHorizontal&&!horizontal||d<span+12)continue
   const dx=(b[0]-a[0])/d,dy=(b[1]-a[1])/d
   for(let k=0;k<Math.min(24,d/8);k++){
    let at=(d-span)/2+Math.ceil(k/2)*(k%2?16:-16)
    if(at<6||at+span>d-6)continue
    const out=[]
    for(let j=0;j<marks.length;j++){
     const x=a[0]+dx*(at+sizes[j]/2),y=a[1]+dy*(at+sizes[j]/2),w=sizes[j]/2-2
     const bounds=rect(x-w,y-19,2*w,38)
     if(obstacles.any(bounds)||wires.any(bounds))break
     out.push({...marks[j],x,y,angle:Math.atan2(dy,dx)*180/Math.PI});at+=sizes[j]
    }
    if(out.length===marks.length){candidates.push({out,score:k*80-d+(horizontal?0:20)});break}
   }
  }
  return candidates.sort((a,b)=>a.score-b.score)[0]?.out
 }
 // One multi-source search compares all free ports on the two cards.
 // Rasterize only for large, congested diagrams. The exact vector checks
 // in attempt() still decide whether a proposed path is usable.
 function paintGrid(layer,b,delta){
  const {cols,rows}=grid
  const x0=Math.max(0,Math.ceil(b.x/16)),x1=Math.min(cols-1,Math.floor((b.x+b.w)/16))
  const y0=Math.max(0,Math.ceil(b.y/16)),y1=Math.min(rows-1,Math.floor((b.y+b.h)/16))
  for(let y=y0;y<=y1;y++){
   let i=y*cols+x0
   if(delta){
    for(let x=x0;x<=x1;x++){
     layer[i]+=delta
     grid.mask[i]=grid.blocked[i]?3:(grid.horizontal[i]?1:0)|(grid.vertical[i]?2:0)
     i++
    }
   }else layer.fill(1,i,y*cols+x1+1)
  }
 }
 function searchLanes(starts,ends,outside,attempt){
  const cols=Math.ceil(l.width/16),rows=Math.ceil(l.height/16),size=cols*rows
  if(!starts.length||!ends.length||size>1200000)return
  if(!grid){
   grid={cols,rows,blocked:new Uint16Array(size),horizontal:new Uint16Array(size),vertical:new Uint16Array(size),
    mask:new Uint8Array(size),outside:new Uint8Array(size),cost:new Int32Array(size),prev:new Int32Array(size),
    heap:new Int32Array(size),slot:new Int32Array(size),key:new Int32Array(size)}
   for(const b of blocks)if(b.owner!==omitted||!omitted)paintGrid(grid.blocked,b,1)
   for(const segments of segmentsByRoute.values())for(const seg of segments){
    paintGrid(seg.w?grid.horizontal:grid.vertical,seg,1)
   }
  }
  const {mask,cost,prev,heap,slot,key}=grid
  // Only these enclosing-frame restrictions vary with each pair of endpoints.
  // Card rectangles, marks and wire occupancy are updated as paths change.
  const outsideMask=grid.outside
  outsideMask.fill(0)
  for(const f of outside)paintGrid(outsideMask,f,0)
  cost.fill(2147483647);slot.fill(-1)
  const indexOf=port=>port.exit[1]/16*cols+port.exit[0]/16
  const targets=new Map(ends.map(e=>[indexOf(e),e]))
  const [tx,ty]=ends[0].exit
  const xMin=Math.min(...ends.map(end=>end.exit[0])),xMax=Math.max(...ends.map(end=>end.exit[0]))
  const yMin=Math.min(...ends.map(end=>end.exit[1])),yMax=Math.max(...ends.map(end=>end.exit[1]))
  const optimize=l.densePolish===true
  const crossingCost=optimize?2400:540
  let count=0
  function offer(i,from,g){
   if(g>=cost[i]||slot[i]===-2)return
   prev[i]=from;cost[i]=g
   const x=(i%cols)*16,y=Math.floor(i/cols)*16
   const remaining=optimize?Math.max(xMin-x,0,x-xMax)+Math.max(yMin-y,0,y-yMax):Math.abs(x-tx)+Math.abs(y-ty)
   key[i]=g+(optimize?1.45:1.4)*remaining
   let j=slot[i]<0?count++:slot[i]
   while(j){
    const up=(j-1)>>1,node=heap[up]
    if(key[node]<=key[i])break
    heap[j]=node;slot[node]=j;j=up
   }
   heap[j]=i;slot[i]=j
  }
  starts.forEach((s,j)=>offer(indexOf(s),-1-j,0))
  const dirs=[1,-1,cols,-cols]
  let found=0
  while(count){
   const i=heap[0],tail=heap[--count]
   slot[i]=-2
   if(count){
    let j=0
    while(j*2+1<count){
     let k=j*2+1
     if(k+1<count&&key[heap[k+1]]<key[heap[k]])k++
     if(key[tail]<=key[heap[k]])break
     heap[j]=heap[k];slot[heap[j]]=j;j=k
    }
    heap[j]=tail;slot[tail]=j
   }
   if(targets.has(i)){
    const points=[]
    let k=i
    while(k>=0){points.push([(k%cols)*16,Math.floor(k/cols)*16]);k=prev[k]}
    attempt(starts[-1-k],targets.get(i),points.reverse())
    if(++found>=2)return
   }
   const last=prev[i]<0?0:i-prev[i]
   for(const d of dirs){
    const n=i+d
    if(n<cols||n>=size-cols||n%cols===0||n%cols===cols-1||slot[n]===-2)continue
    if(outsideMask[n]||mask[n]&(Math.abs(d)===1?1:2))continue
    if((outsideMask[i]||mask[i])&&last&&last!==d)continue
    const g=cost[i]+16+(last&&last!==d?144:0)+(mask[n]?crossingCost:0)
    if(g<cost[n])offer(n,i,g)
   }
  }
 }
 let omitted=null,stepCache
 function resetStepCache(){
  const cols=Math.ceil(l.width/16),size=cols*Math.ceil(l.height/16)*4
  if(size>4000000)return
  if(!stepCache)stepCache={cols,values:new Int32Array(size),touched:[]}
  for(const key of stepCache.touched)stepCache.values[key]=0
  stepCache.touched.length=0
  return stepCache
 }
 function connect(edges,a,b,style={},sideA='RLBT',sideB='LRTB',horizontal=false){
  // An unrelated organization is solid, even when it has no members.
  // Only endpoints inside a frame may use its interior.
  const {outside,within,access}=corridors(a,b)
  const avoid=part=>clear(part)&&!outside.some(o=>hit(o,part))&&within.every(f=>
   part.x>=f.x+6&&part.x+part.w<=f.x+f.w-6&&part.y>=f.y+40&&part.y+part.h<=f.y+f.h-6)
  const variants=[]
  const starts=choices(a,[...sideA]),ends=choices(b,[...sideB])
  if(!Array.isArray(a)&&!Array.isArray(b)&&l.strategy){
   for(const s of starts){
    const horizontal=s.side==='L'||s.side==='R'
    const side={L:'R',R:'L',B:'T',T:'B'}[s.side]
    const delta=horizontal?s.point[1]-snap(cy(b)):s.point[0]-snap(cx(b))
    if(Math.abs(delta)<(horizontal?b.h:b.w)/2-7&&delta){
     const other=port(b,side,delta)
     if(other&&!ends.some(t=>distance(t.point,other.point)===0))ends.push(other)
    }
   }
  }
  const outerRole=(l.strategy===9||l.strategy===10)&&edges[0].kind==='role'
  if(outerRole){
   // A widening fan must use consecutive frame ports from near to far.
   const side=cx(a)<cx(b)?-1:1
   const landing=port(b,'B',side*16*Math.floor((b.w/2-8)/16))
   if(landing)ends.unshift(landing)
  }
  for(const start of starts)for(const end of ends){
   variants.push({start,end,d:distance(start.exit,end.exit)+distance(start.point,start.exit)+distance(end.point,end.exit)})
  }
  variants.sort((u,v)=>u.d-v.d)
  let best=null
  function attempt(start,end,mid){
   const points=simplify([start.point,...mid,end.point])
   let score=0
   for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j]
    if(a[0]!==b[0]&&a[1]!==b[1])return
    if(j>1&&axis(points[j-2],a)===axis(a,b))return
    score+=distance(a,b)+(refining&&l.deepSearch?128:28)
   }
   if(best&&score>=best.score&&points.length!==2)return
   if(refining)for(let j=1;j<points.length;j++){
    score+=cost(boxOf(points[j-1],points[j]))
    if(best&&score>=(best.score+(points.length===2?120:0)))return
   }
   const path=simplify(mid)
   for(let j=1;j<path.length;j++){
    const part=boxOf(path[j-1],path[j])
    if(!avoid(part))return
    if(!refining)score+=cost(part)
    if(best&&score>=(best.score+(points.length===2?120:0)))return
   }
   if(points.length===2)score-=120
   
   if(best&&score>=best.score)return
   // A connection to a member must cross each enclosing border just once.
   for(const {f,left} of access){
    let exited=false
    for(let i=0;i<points.length;i++){
     const [px,py]=points[left?i:points.length-1-i]
     const inside=px>f.x&&px<f.x+f.w&&py>f.y&&py<f.y+f.h
     if(inside&&exited)return
     if(!inside)exited=true
    }
   }
   const marks=markPositions(points,style.marks||[],horizontal)
   if(!marks)return
   best={score,points,marks,start,end}
  }
  if(p.dense&&refining)searchLanes(starts,ends,outside,attempt)
  // Keep organizational links outside the lineage and teaching rails.
  if(outerRole){
   const floor=snap(Math.max(...l.boxes.map(box=>box.y+box.h)))+48
   for(const {start,end} of variants){
    if(best)break
    if(start.side!=='B'||end.side!=='B')continue
    const u=start.exit,v=end.exit
    for(let lane=Math.max(floor,u[1],v[1]);lane<l.height-24;lane+=32){
     attempt(start,end,[u,[u[0],lane],[v[0],lane],v])
     if(best)break
    }
   }
  }
  for(const {start,end,d} of (p.dense&&refining&&best?[]:refining?variants.slice(0,(p.dense||l.deepSearch)?144:72):variants)){
   if(best&&best.score<d+28)break
   const u=start.exit,v=end.exit,[x,y]=u,[X,Y]=v
   if(l.variant!==undefined){
    const bounds=l.boxes.filter(box=>box.y<Math.max(y,Y)&&box.y+box.h>Math.min(y,Y))
    if(bounds.length){
     const left=Math.min(...bounds.map(box=>box.x)),right=Math.max(...bounds.map(box=>box.x+box.w))
     for(const lane of [32,64,96,128])for(const t of [left-lane,right+lane]){
      if(t>=16&&t<=l.width-16)attempt(start,end,[u,[t,y],[t,Y],v])
     }
    }
   }
   for(const t of [32,64,96])for(const sign of [-1,1]){
    if(x===X||y===Y)continue
    attempt(start,end,[u,[x,y+sign*t],[X,y+sign*t],v])
   }
   attempt(start,end,[u,[x,Y],v]);attempt(start,end,[u,[X,y],v])
   for(const t of [snap((x+X)/2),x+48,x-48,X+48,X-48])attempt(start,end,[u,[t,y],[t,Y],v])
   for(const t of [snap((y+Y)/2),y-64,y+64,Y+64,Y-64,y-112,y+112,...(l.pass?[y+128,y+144,y+160,y-144]:[])])attempt(start,end,[u,[x,t],[X,t],v])
   if((refining||p.dense)&&(!best||best.score>=1600)){
    for(const lane of (p.dense?[96,160,224,320,448,576,768,960]:[160,208,256,320,384])){
     for(const t of [Math.min(x,X)-lane,Math.max(x,X)+lane]){
      if(t>=16&&t<=l.width-16)attempt(start,end,[u,[t,y],[t,Y],v])
     }
     for(const t of [Math.min(y,Y)-lane,Math.max(y,Y)+lane]){
      if(t>=16&&t<=l.height-16)attempt(start,end,[u,[x,t],[X,t],v])
     }
    }
   }
   if(best&&best.points.length===2&&best.score<d+16)break
  }
  if(refining&&!p.dense&&(!best||best.score>=1900)){
   const cache=resetStepCache()
   const stepCost=(segment,arrival)=>wires.count(segment,(_,old)=>{
    if(segment.w&&old.w===0)return old.x===arrival[0]&&old.y<arrival[1]&&arrival[1]<old.y+old.h
    return segment.h&&old.h===0&&old.y===arrival[1]&&old.x<arrival[0]&&arrival[0]<old.x+old.w
   })*1600
   const directions=new Set()
   for(const {start,end,d} of variants){
    const sides=[start.side,end.side].join(':')
    if(directions.has(sides))continue
    if(directions.size>=(l.deepSearch?8:4))break
    directions.add(sides)
    if(best&&best.score<d+1500)break
    const path=pathfinder(start.exit,end.exit,avoid,stepCost,l.width,l.height,l.deepSearch?4000:1700,1.35,cache)
    if(path)attempt(start,end,path)
   }
  }
  if(!best&&!refining)for(const {start,end} of variants.slice(0,l.pass?2:8)){
   const mid=pathfinder(start.exit,end.exit,avoid,p.dense?()=>0:cost,l.width,l.height,l.pass?900:12000)
   if(mid)attempt(start,end,mid)
   if(best)break
  }
  if(!best&&!l.pass&&!refining){
   // Retry through a free exterior rail long enough for a compound mark.
   for(const {start,end} of variants.slice(0,5)){
    for(const y of [48,snap(l.height-48),start.exit[1]-96,start.exit[1]+96]){
     const x=start.exit[0],X=end.exit[0]
     const left=[x,y],right=[X,y]
     if(!avoid(boxOf(left,right))||Math.abs(x-X)<64)continue
     const first=pathfinder(start.exit,left,avoid,cost,l.width,l.height)
     const last=first&&pathfinder(right,end.exit,avoid,cost,l.width,l.height)
     if(last)attempt(start,end,[...first,...last])
     if(best)break
    }
    if(best)break
   }
  }
  if(!best&&!l.pass&&!refining){
   // Try distinct approach directions before resorting to a long detour.
   // A congested corridor should cost crossings, never a missing fact.
   const directions=new Set()
   for(const {start,end} of variants){
    const key=[start.side,end.side].join(':')
    if(directions.has(key))continue
    directions.add(key)
    const mid=pathfinder(start.exit,end.exit,avoid,()=>0,l.width,l.height,3800)
    if(mid)attempt(start,end,mid)
    if(best){l.rescued=true;break}
   }
  }
  if(!best&&refining)return
  if(!best){report(edges,'Không tìm được làn trống. Hãy tách góc nhìn hoặc mở rộng khoảng cách.',true);return}
  reserve(best.start);reserve(best.end)
  return record(edges,best.points,{...style,marks:best.marks})
 }
 const get=id=>l.all.get(id)
 const groupBy=(items,fn)=>{
  const groups=new Map()
  for(const e of items){const k=fn(e);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(e)}
  return groups
 }
 const appearance=e=>C.appearance(e)
 const mark=(kind,color,edge)=>({kind,color,halfWidth:14,ended:edge?.options.state==='ended'})
 const blue='#215dc4',gold='#ad6900',purple='#723abb'
 function ordinary(edges,previous){
  const e=edges[0],a=appearance(e)
  const signs=edges.filter(item=>item.kind!=='inhabit'||!edges.some(o=>o.kind==='possess'&&(o.options.state==='ended')===(item.options.state==='ended'))).flatMap(item=>appearance(item).marks)
  const from=get(e.from[0]),to=get(e.to[0])
  const style={color:a.color,double:a.double,dash:edges.some(item=>appearance(item).dash),startArrow:a.startArrow,endArrow:a.endArrow}
  if(previous&&!previous.junctions?.length&&!previous.clusterTrunk&&
   !used.has(previous.points[0].join())&&!used.has(previous.points.at(-1).join())){
   const marks=markPositions(previous.points,signs,e.module==='M1')
   if(marks){
    used.add(previous.points[0].join());used.add(previous.points.at(-1).join())
    return record(edges,previous.points,{...style,marks})
   }
  }
  const leaf=from.fan?from:to.fan?to:null
  if(leaf&&edges.length===1){
   const {hub,above,offset,lane}=leaf.fan,core=get(hub)
   const start=[cx(core)+offset,above?core.y:core.y+core.h]
   const end=[cx(leaf),above?leaf.y+leaf.h:leaf.y]
   const y=start[1]+(above?-1:1)*(48+lane*16)
   const points=simplify([start,[start[0],y],[end[0],y],end])
   if(from===leaf)points.reverse()
   const marks=markPositions(points,signs,false)
   if(marks)return record(edges,points,{...a,marks})
  }
  return connect(edges,get(e.from[0]),get(e.to[0]),{...style,marks:signs},'RLBT','LRTB',e.module==='M1')
 }
 function drawParallel(groups,parallel){
 for(const list of groupBy(groups.filter(es=>es[0].module==='M4'||es[0].kind==='role'),es=>JSON.stringify([...es[0].from,...es[0].to].sort())).values()){
  const friend=list.find(([e])=>e.kind==='friend')
  const ally=list.find(([e])=>e.kind==='ally')
  const companion=list.find(([e])=>e.kind==='companion')
  const role=list.find(([e])=>e.kind==='role')
  const social=list.filter(([e])=>e.module==='M4')
  const pair=role&&companion?[role,companion]:friend&&ally?[friend,ally]:social
  if(pair.length!==2)continue
  const first=get(pair[0][0].from[0]),second=get(pair[0][0].to[0])
  const horizontal=Math.abs(cy(first)-cy(second))<=1
  if(!horizontal&&Math.abs(cx(first)-cx(second))>1)continue
  const coordinate=horizontal?cy:cx
  const proposals=pair.map((es,i)=>{
   const e=es[0],a=get(e.from[0]),b=get(e.to[0])
   const forward=horizontal?cx(a)<cx(b):cy(a)<cy(b)
   const [fromSide,toSide]=horizontal?(forward?['R','L']:['L','R']):(forward?['B','T']:['T','B'])
   const lane=snap(coordinate(first))+(i?16:-16)
   const start=port(a,fromSide,lane-snap(coordinate(a)))
   const end=port(b,toSide,lane-snap(coordinate(b)))
   const axis=horizontal?1:0
   if(!start||!end||start.point[axis]!==lane||end.point[axis]!==lane) return null
   if(!avoid(boxOf(start.exit,end.exit)))return null
   const points=[start.point,end.point]
   const style=appearance(e),marks=markPositions(points,style.marks,false)
   return marks&&{es,points,style,marks,start,end}
  })
  if(proposals.every(Boolean))for(const {es,points,style,marks,start,end} of proposals){
   record(es,points,{...style,marks});parallel.add(es)
   reserve(start);reserve(end)
  }
 }
 }
 function bottom(box,edges,side='B'){
  const point=port(box,side)
  if(!point){report(edges,'Thiếu cổng nối trên ô.',true);return}
  return reserve(point)
 }
 function stem(edges,start,length,signs,color,flags={},direction=1){
  if(!start)return
  let y=snap(start[1]+direction*length)
  for(let j=0;j<5&&wires.get(rect(start[0],y,0,0)).length;j++)y+=16*direction
  const marks=[]
  let offset=40
  for(const m of signs){
   let my=snap(start[1]+direction*offset)
   for(let i=0;i<6;i++){
    const bounds=rect(start[0]-18,my-18,36,36)
    if(!wires.any(bounds)&&!obstacles.any(bounds))break
    my+=16*direction
   }
   marks.push({...m,x:start[0],y:my,angle:90*direction})
   offset=Math.abs(my-start[1])+48
   if((y-my)*direction<24)y=my+direction*32
  }
  const end=[start[0],y]
  record(edges,[start,end],{color,marks,...flags})
  return end
 }
 // A rail is a single logical segment with explicit taps. No implicit connectivity at crossings.
 function rail(edges,origin,entries,color){
  const [x,y]=origin
  const taken=new Set()
  for(const entry of entries){
   let t=snap(entry.x)
   const direction=entry.e&&get(entry.e.to[0]).y<y?-1:1
   for(let i=1;i<16;i++){
    const test=boxOf([t,y],[t,y+direction*48])
    if(!taken.has(t)&&avoid(test)&&!wires.get(rect(t,y,0,0)).some(w=>w.w===0&&w.x!==x))break
    t=snap(entry.x)+Math.ceil(i/2)*16*(i%2?1:-1)
   }
   while(taken.has(t))t+=16
   taken.add(t);entry.point=[t,y]
  }
  const lo=Math.min(x,...taken),hi=Math.max(x,...taken)
  if(lo!==hi&&avoid(boxOf([lo,y],[hi,y]))){
   record(edges,[[lo,y],[hi,y]],{color,junctions:[...new Set([x,...taken])].filter(t=>t>lo&&t<hi).map(t=>[t,y])})
  }else if(lo!==hi){
   for(const entry of entries)entry.point=origin
  }
 }
 const average=xs=>snap(xs.reduce((a,b)=>a+b,0)/xs.length)
 const finish=(es,a,b,color,flags={})=>pending.push(()=>{
  if(l.strategy&&!Array.isArray(b)&&(a[1]<b.y||a[1]>b.y+b.h)&&Math.abs(a[0]-cx(b))<=b.w/2-16){
   const target=port(b,a[1]<b.y?'T':'B',a[0]-snap(cx(b)))
   if(target&&target.point[0]===a[0]&&avoid(boxOf(a,target.exit))){
    const points=[a,target.point],marks=markPositions(points,flags.marks||[],false)
    if(marks){
     reserve(target)
     return record(es,points,{color,...flags,marks})
    }
   }
  }
  return connect(es,a,b,{color,...flags},'BTRL','TLRB')
 })
 const raisedRail=l.strategy===9&&p.teachers.length>6&&new Set(p.teachers.map(e=>e.from[0])).size===1&&p.families.every(f=>f.types.length>1)
 const entriesByChild=groupBy(p.families.flatMap(f=>f.children),e=>e.to[0])
 function routeTeachers(teachers){
  const deep=l.strategy===9||l.strategy===10
  const merges=new Map(),approach=new Map()
  for(const [id,es] of groupBy(teachers,e=>e.to[0]))if(es.length>1){
   const end=deep?port(get(id),'T',64):null
   const landing=end?reserve(end):bottom(get(id),es,'T')
   if(!landing)continue
   const hub=[landing[0],snap(landing[1]-64)]
   if(deep){
    const incoming=es.slice().sort((a,b)=>cx(get(a.from[0]))-cx(get(b.from[0])))
    incoming.forEach((e,i)=>approach.set(e,hub[0]+(i-(incoming.length-1)/2)*48))
   }
   record(es,[hub,landing],{color:gold,endArrow:true,junctions:[hub]});merges.set(id,hub)
  }
  const teacherHubs=[],teacherLanes=new Map()
  for(const [id,es] of groupBy(teachers,e=>e.from[0])){
   let hub
   if(l.pass&&l.pass%2===1&&es.length>1&&es.every(e=>entriesByChild.has(e.to[0])&&!merges.has(e.to[0]))){
    const source=get(id),children=es.map(e=>get(e.to[0]))
    const y=snap(Math.max(...children.map(b=>b.y+b.h)))+64
    const xs=children.map(cx)
    if(y<l.height-16&&children.every(b=>b.y>source.y+source.h&&b.y===children[0].y)){
     const tap=port(source,'B')
     if(tap&&avoid(boxOf(tap.exit,[tap.point[0],y]))&&avoid(boxOf([Math.min(...xs,tap.point[0]),y],[Math.max(...xs,tap.point[0]),y]))){
      hub=stem(es,reserve(tap),y-source.y-source.h,[mark('teach',gold)],gold)
     }
    }
   }
   if(deep&&!hub){
    const teacher=get(id)
    const base=snap(teacher.y+teacher.h+(raisedRail?80:288))
    const slots=teacherLanes.get(base)||[]
    const xs=[cx(teacher),...es.map(e=>cx(get(e.to[0])))]
    const left=Math.min(...xs)-96,right=Math.max(...xs)+96
    let lane=0
    while(slots.some(s=>s.lane===lane&&left<s.right&&right>s.left))lane++
    slots.push({left,right,lane})
    teacherLanes.set(base,slots)
    const y=base+16*lane
    const ports=[0,-48,48,-80,80].map(bias=>port(teacher,'B',bias)).filter(Boolean)
    const clear=ports.find(o=>avoid(boxOf(o.exit,[o.point[0],y]))&&!wires.get(rect(o.point[0]-20,o.point[1]+16,40,48)).length)
    if(clear)hub=stem(es,reserve(clear),y-teacher.y-teacher.h,[mark('teach',gold)],gold)
   }
   if(!hub)hub=stem(es,bottom(get(id),es),es.length===1?144:96,[mark('teach',gold)],gold)
   if(!hub)continue
   teacherHubs.push({es,hub})
  }
  for(const {es,hub} of teacherHubs){
   const taps=es.map(e=>({e,x:approach.get(e)??cx(get(e.to[0]))+(p.families.some(f=>f.children.some(c=>c.to[0]===e.to[0]))?(l.strategy?Math.sign(hub[0]-cx(get(e.to[0]))||1)*32:48):merges.has(e.to[0])&&es.length===1?96:0)}))
   rail(es,hub,taps,gold)
   for(const {e,point} of taps){
    const target=e.to[0],a=appearance(e)
     finish([e],point,merges.get(target)||get(target),gold,{teachingBranch:true,endArrow:!merges.has(target),dash:a.dash,marks:a.marks.filter(m=>m.kind!=='teach')})
   }
  }
 }
 if(patch?.baseline){
  const {draft,ports,movable,markBlocks,rescued}=patch.baseline
  for(const r of draft)register(r,false)
  for(const block of markBlocks){
   blocks.push(block)
   indexBlock(block,1)
  }
  for(const key of ports)used.add(key)
  if(rescued)l.rescued=true
  refineRoutes(movable.slice())
  return patch.baseline
 }
 if(patch?.retained){
  for(const r of patch.retained){
   used.add(r.points[0].join());used.add(r.points.at(-1).join())
   register(r)
  }
  for(const [branch,edge] of patch.teachingStyles||[]){
   const style=appearance(edge)
   const symbols=style.marks.filter(m=>m.kind!=='teach')
   let marks=markPositions(branch.points,symbols,false)
   if(!marks){
    // A private lead can carry the branch signs when the final turns
    // have no space and the shared sections must remain free of signs.
    for(let i=0;i<routes.length;i++){
     const lead=routes[i]
     if(lead.ids.length!==1||lead.ids[0]!==edge.id||lead.teachingBranch||lead.marks.length)continue
     unindexRoute(lead)
     const placed=markPositions(lead.points,symbols,false)
     if(!placed){indexRoute(lead);continue}
     const updated={...lead,marks:placed,teachingExtras:true}
     routes[i]=updated
     indexRoute(updated);indexMarks(updated)
     marks=[]
     break
    }
   }
   if(!marks){
    // A short branch may need a detour to hold more symbols. Keep the
    // shared teaching rail and pupil merge in place if this branch fits.
    const end=branch.endArrow?get(edge.to[0]):branch.points.at(-1)
    const flags={dash:style.dash,endArrow:branch.endArrow,marks:symbols,teachingBranch:true,color:gold}
    refining=true
    const repaired=connect([edge],branch.points[0],end,flags,'BTRL','TLRB')
    refining=false
    if(!repaired){report([edge],'Không đủ chỗ cho ký hiệu sư đồ.',true);return}
    continue
   }
   const updated={...branch,dash:style.dash,legend:[edge],marks}
   used.add(updated.points[0].join());used.add(updated.points.at(-1).join())
   register(updated)
  }
  if(patch.teachers?.length){
   routeTeachers(patch.teachers)
   for(const run of pending)run()
  }
  const parallel=new Set()
  drawParallel(patch.added,parallel)
  for(const group of patch.added)if(!parallel.has(group)){
   // Try the crossing-aware search for just this link before the fallback.
   refining=!!l.refineRoutes
   const placed=ordinary(group,patch.paths?.get(group))
   if(refining&&!placed){refining=false;ordinary(group)}
  }
  return
 }
 const joints=new Map()
 for(const f of p.families){
  if(f.parents.length!==2)continue
  const e=f.anchor||{...f.children[0],kind:f.anchorKind,module:'M2',options:{},from:[f.parents[0]],to:[f.parents[1]]}
  const neutral=e.kind==='neutral'
  const a=neutral?{color:'#496076',marks:[]}:appearance(e)
  const r=connect([neutral?f.children[0]:e],get(f.parents[0]),get(f.parents[1]),{kind:e.kind,color:a.color,double:a.double,dash:a.dash,startArrow:a.startArrow,endArrow:a.endArrow,marks:neutral?[{kind:'anchor',halfWidth:12}]:a.marks,legend:neutral?[]:[e]},'RLBT','LRTB',true)
  if(!r)continue
  const m=r.marks[0]
  if(!m){report(f.children,'Thiếu điểm neo của cặp.',true);continue}
  if(neutral){r.marks=[];blocks.at(-1).id='neutral'}
  const delta=neutral?0:e.kind==='coparent'?10:e.kind==='marriage'&&!['divorced','ended'].includes(e.options.state)?7.6:['love','affair','former_love','mutual_crush'].includes(e.kind)?11:0
  joints.set(f,[m.x,m.y+delta])
 }
 function tapX(e){
  const id=e.to[0],entries=entriesByChild.get(id)
  return cx(get(id))+(entries.indexOf(e)-(entries.length-1)/2)*32
 }
 for(const f of p.families){
  const edges=f.children
  const start=f.parents.length===2?joints.get(f):bottom(get(f.parents[0]),edges)
  if(!start)continue
  const common=f.types.length===1
  const hub=stem(edges,start,common?(l.variant!==undefined&&f.parents.length===1?176:96):raisedRail?160:64,common?[mark(edges[0].kind,blue,edges[0])]:[],blue)
  const groups=f.types.map(es=>({es,x:average(es.map(tapX))}))
  if(!common)rail(edges,hub,groups,blue)
  for(const g of groups){
   const origin=common?hub:stem(g.es,g.point,80,[mark(g.es[0].kind,blue,g.es[0])],blue)
   const batches=groupBy(g.es,e=>p.births.find(b=>(!b.childEdges||b.childEdges.includes(e.id))&&b.from.includes(e.to[0])&&b.from.every(id=>g.es.some(o=>o.to[0]===id)))||e)
   const parts=[...batches].map(([key,es])=>({key,es,x:average(es.map(tapX))}))
   rail(g.es,origin,parts,blue)
   for(const part of parts){
    if(part.key.kind==='birth'){
     const joint=stem([part.key,...part.es],part.point,80,[mark('birth',blue,part.key)],blue)
     const taps=part.es.map(e=>({e,x:tapX(e)}))
     rail(part.es,joint,taps,blue)
     for(const t of taps)finish([t.e],t.point,get(t.e.to[0]),blue)
    }else finish(part.es,part.point,get(part.es[0].to[0]),blue)
   }
  }
 }
 routeTeachers(p.teachers)
 for(const e of p.transform){
  const inward=e.kind==='merge',origin=get((inward?e.to:e.from)[0])
  const end=bottom(origin,[e],inward?'T':'B')
  if(!end)continue
  const hub=stem([e],end,80,[mark('split',purple,e)],purple,{startArrow:inward||e.kind==='reversible'},inward?-1:1)
  const taps=(inward?e.from:e.to).map(id=>({id,x:cx(get(id))}))
  rail([e],hub,taps,purple)
  for(const t of taps)pending.push(()=>connect([e],t.point,get(t.id),{color:purple,endArrow:!inward},'BTRL',inward?'BLRT':'TLRB'))
 }
 for(const run of pending)run()
 const parallel=new Set()
 if(l.boxes.some(b=>b.cluster))C.routeClusters(p,l,record,markPositions,parallel)
 drawParallel(p.groups,parallel)
 const length=es=>{
  const a=get(es[0].from[0]),b=get(es[0].to[0])
  return Math.abs(cx(a)-cx(b))+Math.abs(cy(a)-cy(b))
 }
 const queue=p.groups.filter(es=>!parallel.has(es))
 queue.sort((a,b)=>Number(b[0].module==='M1')-Number(a[0].module==='M1')||
  (l.strategy?(length(a)-length(b))*(shortRoutesFirst(l.strategy)?1:-1):0))
 if(l.pass){
  // Keep couples ahead of non-structural links. A reproducible tie-breaker
  // explores policies without consulting names or special example IDs.
  const priority=es=>{
   const e=es[0]
   if(e.module==='M1')return -1e9
   const module=Number(e.module.slice(1))
   const band=(module+Math.floor(l.pass/2))%7
   return band*1e6+length(es)*(l.pass%2?1:-1)
  }
  queue.sort((a,b)=>priority(a)-priority(b))
 }
 const movable=[]
 const saveBaseline=!!patch?.capture&&p.network
 for(const group of queue){
  refining=!!l.gridFirst&&group[0].module!=='M1'
  let r=ordinary(group)
  if(refining&&!r){refining=false;r=ordinary(group)}
  refining=false
  if((!l.refineRoutes&&!saveBaseline)||!r||r.clusterTrunk||group.some(edge=>edge.module==='M1'))continue
  const endpoints=[get(group[0].from[0]),get(group[0].to[0])]
  if(endpoints.every(box=>!box.fan&&!box.cluster))movable.push(r)
 }
 const baseline=saveBaseline?{draft:routes.slice(),ports:[...used],movable:movable.slice(),
  markBlocks:blocks.filter(b=>b.owner),rescued:l.rescued}:null
 if(l.refineRoutes&&movable.length)refineRoutes(movable)
 return baseline
 function refineRoutes(movable){
  // Leave structural rails and grouped paths in place. Re-route one
  // independent connection at a time and accept only fewer crossings.
  refining=true
  const removeMarks=route=>{
   for(let i=blocks.length-1;i>=0;i--)if(blocks[i].owner===route)blocks.splice(i,1)
  }
  const countCrossings=r=>{
   let count=0
   for(let i=1;i<r.points.length;i++){
    const segment=boxOf(r.points[i-1],r.points[i])
    count+=wires.count(segment,(_,other)=>other.r!==r&&perpendicularCrossing(segment,other))
   }
   return count
  }
  const passes=l.densePolish?5:4
  for(let pass=0;pass<passes;pass++){
   const simplifyOnly=pass===passes-1
   const trials=movable.map((r,i)=>({r,i,crossings:countCrossings(r)}))
    .filter(t=>simplifyOnly?t.r.points.length>=5:t.crossings>0)
    .sort((a,b)=>simplifyOnly?b.r.points.length-a.r.points.length:b.crossings-a.crossings)
    .slice(0,p.dense?(l.densePolish?(pass===1?movable.length:72):l.deepSearch?140:64):32)
   let improved=false
   for(const {r,i} of trials){
    const before=countCrossings(r)
    if(!before&&!simplifyOnly)continue
    const at=routes.indexOf(r)
    routes.splice(at,1)
    const origin=r.points[0].join(),destination=r.points.at(-1).join()
    used.delete(origin);used.delete(destination)
    omitted=r;unindexRoute(r)
    const next=ordinary(r.legend)
    const after=next?countCrossings(next):Infinity
    if(after<before||after===before&&next.points.length<r.points.length){
     movable[i]=next
     removeMarks(r)
     routes.pop()
     routes.splice(at,0,next)
     improved=true
    }else{
     if(next){
      routes.pop()
      used.delete(next.points[0].join());used.delete(next.points.at(-1).join())
      unindexRoute(next);removeMarks(next)
     }
     routes.splice(at,0,r)
     used.add(origin);used.add(destination)
     indexRoute(r)
     for(const block of blocks)if(block.owner===r)indexBlock(block,1)
    }
   }
   if(!improved&&pass<passes-2)pass=passes-2
  }
 }
}
C.route=route
C.spatialIndex=index
})(globalThis.CRD??={})

;(function(C){
'use strict'
function audit(layout,plan){
 const errors=[],crossings=[],segments=[],marks=[],drawn=new Set()
 for(const [older,younger] of layout.siblingOrder||[]){
  const a=layout.all.get(older),b=layout.all.get(younger)
  if(a.x+a.w>b.x)errors.push(['Sai thứ tự anh chị em',older,younger])
 }
 const inside=(x,a,b)=>x>a+0.001&&x<b-0.001
 const intersect=(x,u,y,v)=>Math.min(u,v)-Math.max(x,y)>0.01
 const boxes=layout.boxes.concat(layout.frames.map(f=>({...f,h:36})))
 const collision=(a,b)=>intersect(a.x,a.x+a.w,b.x,b.x+b.w)&&intersect(a.y,a.y+a.h,b.y,b.y+b.h)
 // Check the entire interior independently of the router, including
 // manually moved diagrams and structural routes that bypass connect().
 const ancestry=new Map()
 function containers(id){
  if(!ancestry.has(id)){
   const frames=new Set()
   let parent=plan.contained?.get(id)?.to[0]||layout.all?.get(id)?.parent
   while(parent&&!frames.has(parent)){
    frames.add(parent)
    parent=layout.all?.get(parent)?.parent
   }
   ancestry.set(id,frames)
  }
  return ancestry.get(id)
 }
 function checkFrameAccess(r){
  if(!layout.frames.length)return
  const allowed=new Set()
  for(const edge of r.legend||[])for(const id of [...edge.from,...edge.to]){
   for(const f of containers(id))allowed.add(f)
  }
  for(const f of layout.frames){
   if(allowed.has(f.id))continue
   for(let i=1;i<r.points.length;i++){
    const [x,y]=r.points[i-1],[u,v]=r.points[i]
    if(Math.max(x,u)>f.x&&Math.min(x,u)<f.x+f.w&&Math.max(y,v)>f.y&&Math.min(y,v)<f.y+f.h){
     errors.push(['dây xuyên khung ngoài',...r.ids,f.id])
     break
    }
   }
  }
 }
 for(const box of layout.boxes)for(const id of box.roleIds||[])drawn.add(id)
 const obstacles=C.spatialIndex(),wires=C.spatialIndex()
 for(const b of boxes){
  for(const other of obstacles.get(b))if(collision(b,other))errors.push(['ô trùng',b.id,other.id])
  obstacles.add(b)
 }
 for(const r of layout.routes){
  checkFrameAccess(r)
  for(const id of r.ids)drawn.add(id)
  for(const m of r.marks){
   const w=Math.max(12,m.halfWidth||12),b={x:m.x-w,y:m.y-12,w:2*w,h:24}
   for(const other of obstacles.get(b))if(collision(b,other)){
    if(other.r)errors.push(['trùng dấu',...r.ids,...other.r.ids])
    else errors.push(['dấu chạm ô',...r.ids,other.id])
   }
   marks.push({...b,r})
   obstacles.add(marks.at(-1))
  }
  for(let i=1;i<r.points.length;i++){
   const [a,b]=r.points[i-1],[c,d]=r.points[i]
   if((a===c)===(b===d)||![a,b,c,d].every(Number.isFinite)){errors.push(['đoạn không hợp lệ',...r.ids]);continue}
   const s={x:Math.min(a,c),y:Math.min(b,d),u:Math.max(a,c),v:Math.max(b,d),vertical:a===c,r}
   segments.push(s)
  }
 }
 for(const s of segments){
  s.w=s.u-s.x;s.h=s.v-s.y
  for(const box of obstacles.get(s)){
   if(box.r&&box.r.ids.some(id=>s.r.ids.includes(id)))continue
   if(s.vertical?inside(s.x,box.x,box.x+box.w)&&intersect(s.y,s.v,box.y,box.y+box.h):inside(s.y,box.y,box.y+box.h)&&intersect(s.x,s.u,box.x,box.x+box.w)){
    if(box.r&&box.x+box.w/2===s.x&&box.y+box.h/2<=s.y&&s.y<=box.y+box.h)continue
    errors.push(['dây xuyên '+(box.r?'dấu':'ô'),...s.r.ids,...(box.r?.ids||[box.id])])
   }
  }
  const earlier=wires.get(s)
  wires.add(s)
  for(const t of earlier){
   if(t.vertical===s.vertical){
    if(s.vertical?s.x===t.x&&intersect(s.y,s.v,t.y,t.v):s.y===t.y&&intersect(s.x,s.u,t.x,t.u))errors.push(['dây trùng',...s.r.ids,...t.r.ids])
   }else{
    const h=s.vertical?t:s,v=s.vertical?s:t
    if(inside(v.x,h.x,h.u)&&inside(h.y,v.y,v.v))crossings.push({x:v.x,y:h.y,ids:[...s.r.ids,...t.r.ids]})
   }
  }
 }
 for(const e of plan.edges)if(!drawn.has(e.id))errors.push(['thiếu liên kết',e.id])
 return {errors,crossings,segments:segments.length,marks:marks.length,drawn:drawn.size}
}
function routeScore(layout,inspected,warnings){
 const bends=inspected.segments-layout.routes.length
 const length=layout.routes.reduce((sum,r)=>sum+r.points.slice(1).reduce((n,[x,y],i)=>n+Math.abs(x-r.points[i][0])+Math.abs(y-r.points[i][1]),0),0)
 return (inspected.errors.length+warnings.length)*1e10+inspected.crossings.length*1600+bends*75+length+Math.sqrt(layout.width*layout.height)*.38
}
C.audit=audit
// Use the same ordering constraints for preview, drop and saved positions.
C.siblingBounds=function(layout,id){
 let min=0,max=Infinity
 const box=layout.all.get(id)
 for(const [older,younger] of layout.siblingOrder||[]){
  if(older!==id&&younger!==id)continue
  const a=layout.all.get(older),b=layout.all.get(younger)
  const gap=Math.min(80,Math.max(0,b.x-a.x-a.w))
  if(older===id)max=Math.min(max,b.x-box.w-gap)
  else min=Math.max(min,a.x+a.w+gap)
 }
 let top=0,bottom=Infinity
 for(const [upper,lower,gap] of layout.levelOrder||[]){
  if(upper===id)bottom=Math.min(bottom,layout.all.get(lower).y-box.h-gap)
  if(lower===id){
   const parent=layout.all.get(upper)
   top=Math.max(top,parent.y+parent.h+gap)
  }
 }
 return {min,max,top,bottom}
}
// Adjust the port and its lead-in while keeping long routes in place.
function moveTerminal(points,box,target,route,atEnd,canShiftBend){
 const path=atEnd?points.slice().reverse():points
 const [start,next,bend,after]=path
 const axis=start[0]===next[0]?1:0,across=1-axis
 const origins=[box.x,box.y],sizes=[box.w,box.h],positions=[target.x,target.y]
 const near=start[axis]===origins[axis]
 if(!near&&start[axis]!==origins[axis]+sizes[axis])return
 const end=start.slice()
 end[axis]=positions[axis]+(near?0:sizes[axis])
 const lo=positions[across]+6,hi=positions[across]+sizes[across]-6
 if(start[across]<lo||start[across]>hi)end[across]=start[across]+positions[across]-origins[across]
 if(end[across]<lo||end[across]>hi)return
 const direction=Math.sign(next[axis]-start[axis])
 const distance=(next[axis]-end[axis])*direction
 const point=(along,side)=>axis===0?[along,side]:[side,along]
 // The symbols and branch points must remain on their original segments.
 const safe=(a,b)=>!(route.junctions||[]).some(p=>onSegment(p,a,b))&&
  !route.marks.some(m=>onSegment([m.x,m.y],a,b,Math.max(8,m.halfWidth||0)))
 function onSegment(p,a,b,pad=0){
  return p.every((n,i)=>n>=Math.min(a[i],b[i])-pad&&n<=Math.max(a[i],b[i])+pad)
 }
 let replacement
 if(end[across]===start[across]&&distance>=12){
  if(!safe(start,end))return
  replacement=[end,...path.slice(1)]
 }else if(canShiftBend&&distance>=28){
  // A short dogleg preserves both the bend ahead and any marks on it.
  const turn=end[axis]+direction*16
  const join=point(turn,start[across])
  if(!safe(start,join)||!safe(end,join))return
  replacement=[end,point(turn,end[across]),join,...path.slice(1)]
 }else if(canShiftBend&&bend&&after&&end[across]===start[across]){
  // The new boundary reached the first bend. Shift its perpendicular lane
  // only as far as needed and meet the unchanged following segment.
  const clearance=end[axis]+direction*16
  if((after[axis]-clearance)*(after[axis]-bend[axis])<=0)return
  const first=point(clearance,end[across]),second=point(clearance,bend[across])
  if(!safe(start,next)||!safe(next,bend)||!safe(bend,second)||!safe(end,first)||!safe(first,second))return
  replacement=[end,first,second,...path.slice(3)]
 }else return
 return atEnd?replacement.reverse():replacement
}

function slideTerminals(base,layout,moved,allowBendShift=true){
 const routes=[],repair=new Set()
 const groups=new Map(base.plan.groups.map(g=>[JSON.stringify(g.map(e=>e.id)),g]))
 const cards=[]
 for(const id of moved){
  const box=base.layout.all.get(id),target=layout.all.get(id)
  if(!box||!target||box.cluster||box.fan||box.kind==='organization'||box.kind==='branch')return
  cards.push([box,target])
 }
 routesLoop:for(const route of base.layout.routes){
  let points=route.points
  const canShiftBend=allowBendShift&&groups.has(JSON.stringify(route.ids))
  for(const [box,target] of cards){
   for(const atEnd of [false,true]){
    const [x,y]=atEnd?route.points.at(-1):route.points[0]
    if(x<box.x||x>box.x+box.w||y<box.y||y>box.y+box.h)continue
    const adjusted=moveTerminal(points,box,target,route,atEnd,canShiftBend)
    if(!adjusted){repair.add(route);continue routesLoop}
    points=adjusted
   }
  }
  routes.push(points===route.points?route:{...route,points})
 }
 let inspected=audit({...layout,routes},base.plan)
 if(inspected.errors.length){
  const ids=new Set(inspected.errors.flatMap(e=>e.slice(1)))
  for(const r of routes)if(r.ids.some(id=>ids.has(id)))repair.add(r)
 }
 if(repair.size){
  // Reconnect only independent routes whose old port or corridor was lost.
  const added=[...repair].map(r=>groups.get(JSON.stringify(r.ids)))
  if(added.length>16||added.some(g=>!g)||base.layout.boxes.some(b=>b.cluster))return
  const retained=routes.filter(r=>!repair.has(r))
  let failed=false
  C.route(base.plan,layout,()=>{failed=true},{retained,added})
  if(failed)return
  inspected=audit(layout,base.plan)
 }else layout.routes=routes
 if(inspected.errors.length||inspected.crossings.length>base.layout.audit.crossings.length+Math.max(2,repair.size*3))return
 layout.audit=inspected;layout.incremental=true
 return layout
}

// Re-route the diagram after a manual edit without changing the parsed source.
C.positionDiagram=function(base,offsets){
 if(!offsets.size)return base
 const {plan,model}=base
 const layout={...base.layout,all:new Map(),routes:[]}
 const move=item=>{
  const [dx,dy]=offsets.get(item.id)||[0,0]
  if(![dx,dy].every(v=>Number.isFinite(v)&&Math.abs(v)<1e6))throw Error('Vị trí không hợp lệ.')
  const b={...item,x:item.x+dx,y:item.y+dy}
  if(b.fan&&(offsets.has(item.id)||offsets.has(b.fan.hub)))delete b.fan
  layout.all.set(item.id,b)
  return b
 }
 layout.boxes=base.layout.boxes.map(move)
 layout.frames=base.layout.frames.map(move)
 // Reconcile old drafts one axis at a time without losing unrelated offsets.
 const adjusted=new Map(offsets)
 let corrected=false
 function restoreOrder(pairs,axis,size){
  let changed
  do{
   changed=false
   for(const [first,second,gap=0] of pairs){
    const a=layout.all.get(first),b=layout.all.get(second)
    if(a[axis]+a[size]+gap<=b[axis])continue
    for(const item of [a,b]){
     const original=base.layout.all.get(item.id)
     if(item[axis]===original[axis])continue
     item[axis]=original[axis]
     const delta=[item.x-original.x,item.y-original.y]
     if(delta.some(Boolean))adjusted.set(item.id,delta)
     else adjusted.delete(item.id)
     changed=corrected=true
    }
   }
  }while(changed)
 }
 restoreOrder(layout.siblingOrder||[],'x','w')
 restoreOrder(layout.levelOrder||[],'y','h')
 if(corrected){
  return {...C.positionDiagram(base,adjusted),correctedOffsets:adjusted}
 }
 for(const b of layout.all.values()){
  if(b.x<0||b.y<0)throw Error('Vị trí nằm ngoài bản đồ.')
  layout.width=Math.max(layout.width,b.x+b.w+96)
  layout.height=Math.max(layout.height,b.y+b.h+96)
 }
 for(const b of layout.boxes){
  const parent=plan.contained.get(b.id)?.to[0]
  for(const frame of layout.frames){
   let id=parent
   while(id&&id!==frame.id)id=layout.all.get(id)?.parent
   if(id===frame.id){
    if(b.x<frame.x+8||b.y<frame.y+44||b.x+b.w>frame.x+frame.w-8||b.y+b.h>frame.y+frame.h-8)
     throw Error('Giữ thẻ thành viên trong khung '+frame.name+'.')
   }else if(b.x<frame.x+frame.w&&b.x+b.w>frame.x&&b.y<frame.y+frame.h&&b.y+b.h>frame.y)
    throw Error('Thả thẻ ngoài khung '+frame.name+' để giữ đúng tư cách thành viên.')
  }
 }
 const first=audit({...layout,routes:[]},{edges:[]})
 if(first.errors.length)throw Error('Các thẻ đang chồng nhau. Hãy chọn chỗ trống.')
 const moved=new Set(offsets.keys())
 const local=slideTerminals(base,layout,moved)||patchLayout(base,plan,{},moved,layout)
 if(local&&local.audit.crossings.length>base.layout.audit.crossings.length+2){
  // Test a change of port when retaining the old corridor costs crossings.
  const alternate=slideTerminals(base,{...layout},moved,false)
  if(alternate&&alternate.audit.crossings.length<local.audit.crossings.length){
   layout.routes=alternate.routes
   layout.audit=alternate.audit
  }
 }
 for(const pass of new Set([...(local?['local']:[]),layout.pass,0,1,2])){
  if(pass!=='local'){
  layout.incremental=false;layout.deepSearch=false
  layout.pass=pass
  let failed=false
  C.route(plan,layout,()=>{failed=true})
  if(failed)continue
  layout.audit=audit(layout,plan)
  if(layout.audit.errors.length)continue
  }
  const svg=C.svg(model,layout,{view:layout.view})
  const diagnostics=base.diagnostics.filter(d=>d.code!=='W03')
  if(layout.audit.crossings.length)diagnostics.push({code:'W03',severity:'warning',line:1,column:1,message:layout.audit.crossings.length+' giao cắt không nối.'})
  return {...base,layout,svg,diagnostics}
 }
 throw Error('Không đủ chỗ đi dây. Hãy thả xa các thẻ khác hơn.')
}

// Find vacant space near the connected cast without displacing existing cards.
function insertCards(layout,plan,added,options){
 const busy=C.spatialIndex()
 for(const b of [...layout.frames,...layout.boxes])busy.add(b)
 for(const r of layout.routes){
  for(const m of r.marks){
   const half=m.halfWidth||16
   busy.add({x:m.x-half,y:m.y-16,w:2*half,h:32})
  }
  for(let i=1;i<r.points.length;i++){
   const [x,y]=r.points[i-1],[u,v]=r.points[i]
   busy.add({x:Math.min(x,u),y:Math.min(y,v),w:Math.abs(u-x),h:Math.abs(v-y)})
  }
 }
 for(const n of added){
  const b={...n,...C.nodeMetrics(n,plan.view,options)}
  b.w=Math.ceil(b.w/32)*32
  const neighbor=plan.edges.flatMap(e=>{
   const ids=[...e.from,...e.to]
   return ids.includes(n.id)?ids:[]
  }).map(id=>layout.all.get(id)).find(Boolean)
  const x=neighbor?neighbor.x+neighbor.w/2:layout.width/2
  const y=neighbor?neighbor.y+neighbor.h/2:layout.height/2
  let best=Infinity
  for(const anchor of layout.all.values()){
   for(const [left,top] of [[anchor.x+anchor.w+128,anchor.y],[anchor.x-b.w-128,anchor.y],
    [anchor.x,anchor.y+anchor.h+112],[anchor.x,anchor.y-b.h-112]]){
    if(left<48||top<48)continue
    const score=Math.abs(x-left-b.w/2)+Math.abs(y-top-b.h/2)+
     3*Math.max(0,left+b.w-layout.width,top+b.h-layout.height)
    if(score>=best||busy.any({x:left-36,y:top-36,w:b.w+72,h:b.h+72}))continue
    best=score;b.x=left;b.y=top
   }
  }
  if(!Number.isFinite(best))return false
  layout.width=Math.max(layout.width,b.x+b.w+96)
  layout.height=Math.max(layout.height,b.y+b.h+96)
  layout.all.set(b.id,b);layout.boxes.push(b);busy.add(b)
 }
 return true
}

function teacherChanges(before,plan,layout,preserveStyle){
 const after=plan.teachers
 const oldById=new Map(before.map(e=>[e.id,e]))
 const nextById=new Map(after.map(e=>[e.id,e]))
 const equivalent=(a,b)=>b&&JSON.stringify(a.options)===JSON.stringify(b.options)
 const sources=new Set(),targets=new Set(),styles=new Map()
 for(const [list,index] of [[before,nextById],[after,oldById]])for(const edge of list){
  if(equivalent(edge,index.get(edge.id)))continue
  if(preserveStyle&&index.has(edge.id)){styles.set(edge.id,nextById.get(edge.id));continue}
  sources.add(edge.from[0]);targets.add(edge.to[0])
 }
 const levelOrder=layout.levelOrder||[]
 if(!sources.size)return {before:[],after:[],styles,levelOrder}
 // Keep a teaching stem and all its taps and merges in the same edit.
 let changed
 do{
  changed=false
  for(const edge of [...before,...after]){
   const a=edge.from[0],b=edge.to[0]
   if(sources.has(a)===targets.has(b))continue
   sources.add(a);targets.add(b);changed=true
  }
 }while(changed)
 const touches=edge=>sources.has(edge.from[0])
 for(const edge of after.filter(touches))styles.delete(edge.id)
 const key=(a,b)=>JSON.stringify([a,b])
 const pairs=new Set(before.map(e=>key(e.from[0],e.to[0])))
 const ordered=new Set(plan.edges.filter(e=>['teach','biological','adoptive','outside','uncertain','bridge','split','merge','reversible'].includes(e.kind))
  .flatMap(e=>e.from.flatMap(a=>e.to.map(b=>key(a,b)))))
 const order=levelOrder.filter(([a,b])=>!pairs.has(key(a,b))||ordered.has(key(a,b)))
 for(const edge of after.filter(touches)){
  const a=edge.from[0],b=edge.to[0]
  if(pairs.has(key(a,b)))continue
  const upper=layout.all.get(a),lower=layout.all.get(b)
  if(!upper||!lower||lower.y<=upper.y+upper.h)return
  if(!order.some(([x,y])=>x===a&&y===b))order.push([a,b,Math.min(160,lower.y-upper.y-upper.h)])
 }
 return {before:before.filter(touches),after:after.filter(touches),styles,levelOrder:order}
}

function marriageAnchorChanges(before,after,routes,signature){
 const anchors=new Map(),changes=new Map()
 const updated=new Map(after.families.filter(f=>f.anchor?.kind==='marriage').map(f=>[f.anchor.id,f]))
 for(const family of before.families){
  const old=family.anchor,next=updated.get(old?.id)
  if(old?.kind!=='marriage'||!next||signature(old)===signature(next.anchor)||anchors.has(old.id))continue
  if(JSON.stringify(family.children.map(signature))!==JSON.stringify(next.children.map(signature)))continue
  const union=routes.find(route=>route.ids.length===1&&route.ids[0]===old.id)
  const prior=union?.marks[0],style=C.appearance(next.anchor)
  if(!prior||union.marks.length!==1||style.marks.length!==1||changes.has(union))continue
  const jointOffset=edge=>['divorced','ended'].includes(edge.options.state)?0:7.6
  const delta=jointOffset(next.anchor)-jointOffset(old)
  if(delta){
   const childIds=new Set(family.children.map(e=>e.id))
   const joint=[prior.x,prior.y+jointOffset(old)]
   const stem=routes.find(r=>r.points[0][0]===joint[0]&&r.points[0][1]===joint[1]&&r.ids.every(id=>childIds.has(id)))
   if(!stem||changes.has(stem)||stem.points[1][0]!==joint[0]||stem.points[1][1]<=joint[1]+delta+24)continue
   changes.set(stem,{...stem,points:[[joint[0],joint[1]+delta],...stem.points.slice(1)]})
  }
  const marks=[{...prior,...style.marks[0]}]
  changes.set(union,{...union,marks,dash:style.dash})
  anchors.set(old.id,next.anchor)
 }
 return {anchors,changes}
}

// Edit ordinary wires locally. Shared teaching rails are rebuilt as a group.
// Placement handles changes to parentage, sibling order and containing frames.
function patchLayout(base,plan,options,moved=new Set(),positioned,preserveTeachingStyle=true){
 const old=base.plan,prev=base.layout
 if(!prev||!old||old.view!==plan.view||old.closed.size!==plan.closed.size||
    old.network!==plan.network||old.dense!==plan.dense||old.mixedFamily!==plan.mixedFamily||
    prev.audit.errors.length||prev.frames.length!==plan.frames.length)return
 const layout=positioned||{...prev,all:new Map(),boxes:[],frames:[]}
 const fresh=[],deleted=[...old.nodes.values()].filter(n=>!plan.nodes.has(n.id))
 if(deleted.some(n=>n.kind!=='character')||deleted.length>4)return
 if(!positioned){
  for(const [id,n] of plan.nodes){
   const prior=old.nodes.get(id)
   if(!prior&&n.kind==='character'){fresh.push(n);continue}
   if(!prior||prior.kind!==n.kind||prior.parent!==n.parent||prior.options.age!==n.options.age||
      old.hidden.has(id)!==plan.hidden.has(id)||old.closed.has(id)!==plan.closed.has(id))return
   const item=prev.all.get(id)
   if(!item)continue
   const frame=n.kind==='organization'||n.kind==='branch'
   if(frame&&prior.name!==n.name)return
   const box={...item,...n}
   // Node records carry source line numbers. Cards carry rendered text runs.
   if(!frame)box.lines=item.lines
   if(!frame&&(prior.name!==n.name||Object.keys({...prior.options,...n.options}).some(k=>prior.options[k]!==n.options[k]))){
    const metrics=C.nodeMetrics(n,plan.view,options)
    const width=Math.max(item.w,Math.ceil(metrics.w/32)*32)
    if(width!==item.w||metrics.h!==item.h){
     if(item.roleIds||item.fan||item.cluster)return
     moved.add(id)
     box.x-=Math.floor((width-item.w)/2)
     if(box.x<0||prev.frames.some(f=>box.x<f.x+f.w&&box.x+width>f.x&&box.y<f.y+f.h&&box.y+metrics.h>f.y))return
     layout.width=Math.max(layout.width,box.x+width+96)
     layout.height=Math.max(layout.height,box.y+metrics.h+96)
    }
    Object.assign(box,metrics,{w:width})
   }
   layout.all.set(id,box)
  }
  if(layout.all.size+deleted.length!==prev.all.size||fresh.length>4||fresh.length&&deleted.length)return
  layout.boxes=prev.boxes.map(b=>layout.all.get(b.id)).filter(Boolean)
  layout.frames=prev.frames.map(b=>layout.all.get(b.id))
 }
 const signature=e=>JSON.stringify([e.id,e.kind,e.from,e.to,e.options])
 const anchorEdit=marriageAnchorChanges(old,plan,prev.routes,signature)
 const independent=p=>p.groups.filter(g=>g.every(e=>(['M1','M4','M6','M7'].includes(e.module)||['coparent','schoolmate'].includes(e.kind))&&
   !['bridge','sibling','cousin'].includes(e.kind)))
 const fixed=p=>{
  const skip=new Set(independent(p).flat())
  return JSON.stringify([p.edges.filter(e=>e.kind!=='teach'&&!skip.has(e)).map(e=>signature(anchorEdit.anchors.get(e.id)||e)),
   [...p.contained].map(([id,e])=>[id,signature(e)])])
 }
 if(fixed(old)!==fixed(plan))return
 const groups=p=>new Map(independent(p).map(g=>[JSON.stringify(g.map(signature)),g]))
 const before=groups(old),after=groups(plan)
 const touches=e=>[...e.from,...e.to].some(id=>moved.has(id))
 if(moved.size){
  const eligible=new Set([...before.values()].flat())
  if(old.edges.some(e=>touches(e)&&!eligible.has(e)&&old.contained.get(e.from[0])!==e))return
 }
 const changed=(a,b)=>[...a].filter(([key,g])=>!b.has(key)||g.some(touches)).map(([,g])=>g)
 const pair=g=>JSON.stringify([...g[0].from,...g[0].to].sort())
 const affected=new Set([...changed(before,after),...changed(after,before)].map(pair))
 const related=groups=>[...groups.values()].filter(g=>affected.has(pair(g)))
 const removed=related(before),added=related(after)
 const isPeer=e=>e.kind==='marriage'||e.kind==='coparent'||e.module==='M1'&&!plan.mixedFamily
 const oldPeerPairs=new Set(removed.flat().filter(isPeer).map(e=>pair([e])))
 for(const e of added.flat().filter(isPeer)){
  if(oldPeerPairs.has(pair([e])))continue
  const a=layout.all.get(e.from[0]),b=layout.all.get(e.to[0])
  if(!a||!b||Math.max(a.y,b.y)>=Math.min(a.y+a.h,b.y+b.h))return
 }
 const teaching=teacherChanges(old.teachers,plan,layout,preserveTeachingStyle)
 if(!teaching||removed.length+added.length+teaching.before.length+teaching.after.length>32||
    ((removed.length||added.length||teaching.before.length||teaching.after.length)&&prev.boxes.some(b=>b.cluster)))return
 const drop=new Set(removed.flat().concat(teaching.before).map(e=>e.id))
 const droppedRoutes=[],teachingStyles=new Map()
 const lookup=new Map(plan.edges.map(e=>[e.id,e]))
 const retained=[]
 for(const r of prev.routes){
  if(r.teachingBranch&&teaching.styles.has(r.ids[0])){
   teachingStyles.set(r,teaching.styles.get(r.ids[0]))
   continue
  }
  if(r.ids.some(id=>drop.has(id))){
   if(r.ids.some(id=>!drop.has(id)))return
   droppedRoutes.push(r)
   continue
  }
  const route={...anchorEdit.changes.get(r)||r,legend:r.legend.map(e=>lookup.get(e.id)||e)}
  if(route.teachingExtras&&teaching.styles.has(r.ids[0])){
   route.marks=[];delete route.teachingExtras
  }
  retained.push(route)
 }
 const rerouteTeaching=()=>teaching.styles.size?patchLayout(base,plan,options,moved,positioned,false):undefined
 if(teachingStyles.size!==teaching.styles.size)return rerouteTeaching()
 if(fresh.length){
  if(fresh.some(n=>plan.contained.has(n.id)))return
  layout.routes=retained
  if(!insertCards(layout,plan,fresh,options))return
 }
 if(added.length||teaching.after.length||teachingStyles.size){
  const paths=new Map()
  for(const group of added){
   if(group.some(touches))continue
   const [e]=group
   const route=droppedRoutes.find(r=>r.ids.length===group.length&&r.ids.every(id=>group.some(e=>e.id===id))&&
    r.legend[0]?.from.join()===e.from.join()&&r.legend[0]?.to.join()===e.to.join())
   if(route)paths.set(group,route)
  }
  let failed=false
  C.route(plan,layout,()=>{failed=true},{retained,added,teachers:teaching.after,teachingStyles,paths})
  if(failed)return rerouteTeaching()
 }else layout.routes=retained
 layout.audit=added.length||removed.length||moved.size||fresh.length||deleted.length||teaching.before.length||teaching.after.length||
  teachingStyles.size||anchorEdit.changes.size?audit(layout,plan):prev.audit
 if(layout.audit.errors.length)return rerouteTeaching()
 layout.levelOrder=teaching.levelOrder
 layout.incremental=true
 return layout
}

function* candidates(source,options={}){
 if(!options.measureText&&typeof document!=='undefined'){
  const ctx=document.createElement('canvas').getContext('2d')
  if(ctx)options={...options,measureText(text,size){ctx.font='bold '+size+'px Arial, sans-serif';return ctx.measureText(text).width}}
 }
 const result=C.language(source)
 const {model,diagnostics}=result
 if(diagnostics.some(d=>d.severity==='error'))return result
 const lines=source.split(/\r?\n/)
 const plan=result.plan=C.plan(model,options)
 const report=(edges,message,failed=false)=>{
  const line=edges[0]?.line||1
  diagnostics.push({code:'W03',severity:'warning',failed,line,column:edges[0]?.column||1,message,ids:edges.map(e=>e.id),excerpt:lines[line-1],hint:'Mở rộng khoảng cách hoặc tách góc nhìn.'})
 }
 let winner
 const scores=[]
 for(const e of plan.inferred){
  const message=e.kind==='cousin'?'Ẩn đường anh em họ vì các nhánh gia phả đã thể hiện quan hệ này.':
   e.kind==='schoolmate'?'Ẩn dấu đồng môn vì hai người cùng có sư phụ hiện trên sơ đồ.':
   'Ẩn dấu anh em nuôi vì các nhánh phụ huynh trên sơ đồ đã thể hiện quan hệ này.'
  diagnostics.push({code:'W02',severity:'warning',message,line:e.line,column:e.column,ids:[e.id],excerpt:lines[e.line-1],hint:'Dữ kiện vẫn được giữ nguyên trong mã.'})
 }
 const highFanout=plan.teachers.length>6&&new Set(plan.teachers.map(e=>e.from[0])).size*4<plan.teachers.length
 const complex=plan.families.some(f=>f.types.length>1)&&plan.teachers.length
 const strategies=options.strategy!==undefined?[options.strategy]:highFanout?[9,10,8,6,7,1,5,0]:plan.edges.length>30?[8,6,7,1,5,0,9,10]:[0,1,2,3,4,5,9,10]
 if(complex&&!highFanout){strategies.sort((a,b)=>Number(b===9)-Number(a===9))}
 if(options.strategy===undefined&&plan.network)strategies.unshift(...(plan.dense?[20,16,15,25,26,27]:[15,16,13,14,11]))
 const tested=new Set()
 const active=strategies.map(strategy=>({strategy}))
 if(plan.edges.length<=30&&options.strategy===undefined)for(let variant=0;variant<12;variant++)active.push({strategy:1,variant})
 // Extra trials replay the winning placement with different routing orders.
 // Preserve the ordinary search prefix so a deeper run cannot lose its result.
 // Replay routes only when placement, text metrics, edges and audit still agree.
 const seed=options.routeSeed
 if(seed&&(!options.thorough||seed.thorough)&&!options.collapsed?.length&&!options.view){
  try{
   const {strategy,variant,pass,adjacentMentors,deepSearch,refineRoutes}=seed
   const layout=C.place(plan,{...options,strategy,variant,pass,adjacentMentors,spacing:strategy===10?1.35:1})
   const geometry=[...layout.boxes,...layout.frames].map(b=>[b.id,b.x,b.y,b.w,b.h])
   if(JSON.stringify(geometry)===JSON.stringify(seed.geometry)){
    Object.assign(layout,{adjacentMentors,deepSearch,refineRoutes,pass,view:plan.view,routes:seed.routes})
    layout.audit=audit(layout,plan)
    if(!layout.audit.errors.length&&layout.audit.crossings.length===seed.crossings){
     layout.cachedRoutes=true
     winner={layout,warnings:[],score:0}
     scores.push({strategy,variant,pass,deepSearch,refineRoutes,crossings:seed.crossings})
    }
   }
  }catch{ /* A stale or incomplete seed falls back to the complete layout search. */ }
 }
 if(!winner&&options.previous&&options.previous.model.title===model.title){
  const layout=patchLayout(options.previous,plan,options)
  if(layout){delete layout.cachedRoutes;winner={layout,warnings:[],score:0}}
 }
 for(let phase=winner?5:0;phase<=4;phase++){
  if(phase===1){
   const {layout,warnings}=winner
   if(plan.dense||plan.teachers.length<2||!plan.families.length||highFanout||
    (!warnings.length&&!layout.audit.errors.length&&layout.audit.crossings.length<plan.edges.length*.85))continue
   active.length=0
   active.push({strategy:9,adjacentMentors:true},{strategy:10,adjacentMentors:true})
  }
  if(phase===2){
   const {layout,warnings}=winner
   if(warnings.length||layout.audit.errors.length||!layout.audit.crossings.length)break
   active.length=0
   if(options.strategy===undefined&&(plan.network||plan.frames.length)&&(plan.edges.length<=180||plan.dense)){
    const base={strategy:layout.strategy,variant:layout.variant,adjacentMentors:layout.adjacentMentors,refineRoutes:true}
    active.push(base)
    if(plan.network&&(plan.frames.length||plan.mixedFamily)&&plan.edges.length<=140)active.push({strategy:22,refineRoutes:true},{strategy:21,refineRoutes:true})
   }
  }
  // Additional searches must not replace the standard run's best candidate.
  if(phase===4){
   const {layout,warnings}=winner
   if(!options.thorough||warnings.length||layout.audit.errors.length||!layout.audit.crossings.length)break
   active.length=0
   if(plan.dense){
    if(options.strategy!==undefined)break
    // Keep the standard winner unless a complete, audited trial improves it.
    for(const strategy of [25,26,27,28,29]){
     if(strategy!==layout.strategy)active.push({strategy,refineRoutes:true,densePolish:true})
    }
    active.push({strategy:layout.strategy,refineRoutes:true,densePolish:true,gridFirst:true})
    if(layout.audit.crossings.length>plan.edges.length)active.push({strategy:27,refineRoutes:true,densePolish:true,gridFirst:true})
   }else if(options.strategy===undefined&&plan.network){
    if(plan.frames.length&&plan.edges.length<=140)active.push({strategy:20,refineRoutes:true})
    const refineRoutes=plan.edges.length<=180
    active.push({strategy:17,refineRoutes},{strategy:18,refineRoutes})
    if(refineRoutes&&(!plan.frames.length||plan.edges.length>140))active.push({strategy:21,refineRoutes})
   }
   if(!plan.dense)for(const pass of [3,1,2,4,5,6])active.push({strategy:layout.strategy,variant:layout.variant,pass,adjacentMentors:layout.adjacentMentors})
  }
  // Spend the wider path search only on the best valid placement.
  if(phase===3){
   const {layout,warnings}=winner
   if(options.strategy!==undefined||!plan.network||(plan.edges.length>140&&!(plan.dense&&options.thorough))||warnings.length||
      layout.audit.errors.length||!layout.audit.crossings.length)continue
   active.length=0
   active.push({strategy:layout.strategy,variant:layout.variant,pass:layout.pass,adjacentMentors:layout.adjacentMentors,refineRoutes:true})
  }
  for(const {strategy,variant,pass,refineRoutes,densePolish,gridFirst,adjacentMentors=options.adjacentMentors} of active){
  if(!phase&&strategy<11&&winner?.layout.strategy>=11&&!winner.warnings.length&&!winner.layout.audit.errors.length)break
  if(!phase&&(strategy===9||strategy===10)&&winner&&!winner.warnings.length&&!winner.layout.audit.errors.length)continue
  const spacing=strategy===10?1.35:1
  const layout=C.place(plan,{...options,spacing,strategy,variant,pass,adjacentMentors})
  layout.adjacentMentors=!!adjacentMentors
  const positionKey=JSON.stringify([strategy>=15?1:strategy%2,variant!==undefined,...layout.boxes.map(b=>[b.x,b.y]),...layout.frames.map(f=>[f.x,f.y])])
  if(!pass&&!refineRoutes&&tested.has(positionKey))continue
  layout.pass=pass||0
  layout.deepSearch=phase===3
  layout.refineRoutes=!!refineRoutes
  layout.densePolish=!!densePolish||plan.dense&&phase===2
  layout.gridFirst=!!gridFirst
  tested.add(positionKey)
  layout.view=plan.view
  const warnings=[]
  const baselineKey=JSON.stringify([strategy,variant,layout.pass,!!adjacentMentors])
  const previous=refineRoutes&&!gridFirst&&winner?.baselineKey===baselineKey&&!winner.warnings.length&&!winner.layout.audit.errors.length
   ? winner.baseline : null
  const baseline=C.route(plan,layout,(...args)=>warnings.push(args),{baseline:previous,capture:true})
  const inspected=layout.audit=audit(layout,plan)
  const score=routeScore(layout,inspected,warnings)
  scores.push({strategy,variant,pass,deepSearch:layout.deepSearch,refineRoutes:!!refineRoutes,score,crossings:inspected.crossings.length})
  const improve=(phase||plan.dense)&&winner&&!warnings.length&&!inspected.errors.length&&inspected.crossings.length<winner.layout.audit.crossings.length
  if(!winner||improve||score<winner.score&&((!phase&&!plan.dense&&!layout.rescued)||winner.warnings.length||winner.layout.audit.errors.length||inspected.crossings.length<=winner.layout.audit.crossings.length))winner={layout,warnings,score,baseline,baselineKey}
  if(!inspected.errors.length&&!warnings.length){
   if(!inspected.crossings.length&&strategy>0&&strategy!==9)break
   if(!phase&&highFanout&&strategy===9&&!pass)break
   if(!phase&&strategy===8&&!pass&&plan.edges.length>30&&inspected.crossings.length<plan.edges.length*.25&&layout.width/layout.height>.5)break
  }
  yield scores.at(-1)
  }
 }
 // Retry constrained diagrams with wider lanes before reporting a missing link.
 if((winner.warnings.length||winner.layout.audit.errors.length)&&!plan.dense&&plan.edges.length<=180&&options.strategy===undefined){
  const roomy={...plan,dense:true,network:true}
  for(const strategy of [16,20]){
   const layout=C.place(roomy,{...options,spacing:1.25,strategy})
   layout.view=plan.view
   const warnings=[]
   C.route(roomy,layout,(...args)=>warnings.push(args))
   const inspected=layout.audit=audit(layout,roomy)
   const score=routeScore(layout,inspected,warnings)
   if(score<winner.score)winner={layout,warnings,score}
   if(!warnings.length&&!inspected.errors.length)break
  }
 }
 const {layout,warnings}=winner
 result.layout=layout
 layout.candidates=scores
 warnings.forEach(args=>report(...args))
 const auditResult=layout.audit
 const conflict=auditResult.errors.find(([reason])=>reason==='Sai thứ tự anh chị em')
 if(conflict){
  const ids=conflict.slice(1)
  const line=model.edges.find(e=>e.kind==='sibling'&&ids.every(id=>e.from.includes(id)||e.to.includes(id)))?.line||model.nodes.find(n=>n.id===ids[0])?.line||1
  diagnostics.push({code:'E07',severity:'error',message:'Không thể xếp đúng thứ tự anh chị em cho '+ids.join(' và ')+'.',line,column:1,ids,excerpt:lines[line-1],hint:'Kiểm tra tuổi, thứ tự sinh và thuộc tính older.'})
  delete result.layout
  return result
 }
 const byId=new Map(plan.edges.map(e=>[e.id,e]))
 for(const [reason,...ids] of auditResult.errors)report(ids.map(id=>byId.get(id)).filter(Boolean),reason+' · '+ids.join(', '),true)
 if(auditResult.crossings.length){
  const ids=[...new Set(auditResult.crossings.flatMap(c=>c.ids))]
  report(ids.map(id=>byId.get(id)).filter(Boolean),auditResult.crossings.length+' giao cắt không nối · '+ids.join(', '))
 }
 result.svg=C.svg(model,layout,{...options,view:plan.view})
 return result
}
C.compile=function(source,options){
 const steps=candidates(source,options)
 let step
 do{step=steps.next()}while(!step.done)
 return step.value
}
C.compileAsync=async function(source,options={},active=()=>true,onProgress=()=>{}){
 const steps=candidates(source,options)
 let last=performance.now()
 while(active()){
  const step=steps.next()
  if(step.done)return step.value
  if(performance.now()-last>18){
   onProgress(step.value)
   await new Promise(resolve=>setTimeout(resolve,0))
   last=performance.now()
  }
 }
 return null
}
})(globalThis.CRD??={})

// A dedicated worker loads the same engine as the direct-file editor.
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof DedicatedWorkerGlobalScope){
 importScripts('language.js','svg.js','layout.js')
 // Bounded, worker-local route memo. No project source or portrait data is persisted.
 const memo=new Map()
 let previous,key,active
 self.onmessage=async({data:{source,options,portraits,job,cancel}})=>{
  if(cancel!==undefined){if(active===cancel)active=null;return}
  active=job
  try{
   const ctx=new OffscreenCanvas(1,1).getContext('2d')
   const measureText=(text,size)=>{
    ctx.font='700 '+size+'px system-ui'
    return ctx.measureText(text).width
   }
   const portraitUsable=url=>portraits.has(url)
   const nextKey=JSON.stringify([options.view,options.thorough,options.collapsed])
   const reusable=!options.view&&!options.thorough&&!options.collapsed?.length&&self.crypto?.subtle
   let fingerprint
   if(reusable&&!options.routeSeed){
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source))
    if(active!==job)return
    fingerprint=new Uint8Array(bytes).join('.')
    const seed=memo.get(fingerprint)
    if(seed){memo.delete(fingerprint);memo.set(fingerprint,seed);options.routeSeed=seed}
   }
   const result=await CRD.compileAsync(source,{...options,measureText,portraitUsable,previous:options.reuse&&key===nextKey?previous:null},()=>active===job)
   if(!result||active!==job)return
   if(result.svg&&!result.diagnostics.some(d=>d.failed)){previous=result;key=nextKey}
   const l=result.layout
   if(fingerprint&&l&&!l.cachedRoutes&&!l.incremental&&!l.audit.errors.length&&l.routes.length<=1800&&
      !result.diagnostics.some(d=>d.failed||d.severity==='error'||(d.code==='W03'&&!d.message.includes('giao cắt')))){
    const {strategy,variant,pass,adjacentMentors,deepSearch,refineRoutes,routes}=l
    const geometry=[...l.boxes,...l.frames].map(b=>[b.id,b.x,b.y,b.w,b.h])
    memo.set(fingerprint,{strategy,variant,pass,adjacentMentors,deepSearch,refineRoutes,routes,geometry,crossings:l.audit.crossings.length})
    if(memo.size>4)memo.delete(memo.keys().next().value)
   }
   self.postMessage({result,job})
  }catch(error){self.postMessage({error:error.message,job})}
 }
}
