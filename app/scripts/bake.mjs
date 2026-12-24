// Offline procedural material baker. Run from app with npm run bake.
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {deflateSync,crc32,inflateSync} from 'node:zlib'
import {execFileSync} from 'node:child_process'
import {runnerImport} from 'vite'
import {wood} from './wood.mjs'
const dir='public/baked/'
mkdirSync(dir,{recursive:true})
const byte=x=>Math.min(255,Math.max(0,Math.round(x)))
let seed=73911
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function u32(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
function chunk(type,data){const b=Buffer.concat([Buffer.from(type),data]);return Buffer.concat([u32(data.length),b,u32(crc32(b))])}
function save(name,w,h,pixels,q){
 const stride=pixels.length/h,rgba=stride===4*w
 const rows=Buffer.alloc((stride+1)*h)
 for(let j=0;j<h;j++)rows.set(pixels.subarray(j*stride,(j+1)*stride),j*(stride+1)+1)
 const png=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([u32(w),u32(h),Buffer.from([8,rgba?6:2,0,0,0])])),chunk('IDAT',deflateSync(rows,{level:q?1:9})),chunk('IEND',Buffer.alloc(0))])
 if(!q && process.argv.includes('--check')){
   // The local PNG writer uses one IDAT chunk and unfiltered rows.
   const file=readFileSync(dir+name+'.png')
   const rowsOnDisk=inflateSync(file.subarray(41,41+file.readUInt32BE(33)))
   if(!file.subarray(0,33).equals(png.subarray(0,33)) || !rowsOnDisk.equals(rows))
     throw Error('Карта примыканий устарела. Выполните npm run bake')
   for(const material of ['brick','arbolite','pine','concrete','plywood','metal']){
     let size
     for(const suffix of ['','-normal','-surface']){
       const path=dir+material+suffix+'.webp'
       const img=readFileSync(path)
       const dimensions=img.readUInt32LE(26)
       if(img.toString('ascii',8,16)!=='WEBPVP8 ' || img.readUInt32LE(4)+8!==img.length ||
          !dimensions || (size && dimensions!==size))throw Error('Проверьте '+path)
       size=dimensions
     }
   }
   console.log('Карта примыканий соответствует плану. Проверены заголовки и размеры 18 карт материалов.')
   process.exit(0)
 }
 if(q)execFileSync('cwebp',['-quiet','-sharp_yuv','-q',String(q),'-o',dir+name+'.webp','--','-'],{input:png})
 else writeFileSync(dir+name+'.png',png)
}
function noise(w,h,cols,rows){
 const v=Float32Array.from({length:cols*rows},()=>rand()-.5)
 const at=(x,y)=>v[(y%rows)*cols+x%cols]
 const smooth=t=>t*t*(3-2*t)
 return (x,y)=>{
   const u=x*cols/w,t=y*rows/h,i=Math.floor(u),j=Math.floor(t),s=smooth(u-i),r=smooth(t-j)
   return ((1-s)*at(i,j)+s*at(i+1,j))*(1-r)+((1-s)*at(i,j+1)+s*at(i+1,j+1))*r
 }
}
function mineral(w,h,chips=false){
 const rgb=new Uint8Array(w*h*3),height=new Float32Array(w*h)
 const fields=[4,15,46,130,300].map(n=>noise(w,h,n,Math.round(n*h/w)))
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const p=y*w+x
   const cloud=fields.reduce((a,f)=>a+f(x,y),0)
   const pore=rand()<.024?rand():0
   const grain=(rand()+rand()-1)
   const tone=(chips?153:167)+cloud*14+grain*24-pore*58
   height[p]=.47+cloud*.06+grain*.13-pore*.4
   rgb.set([byte(tone+3),byte(tone+1),byte(tone-5)],p*3)
 }
 if(chips)for(let i=0;i<w*h*.063;i++){
   const cx=Math.floor(rand()*w),cy=Math.floor(rand()*h),a=rand()*Math.PI
   const c=Math.cos(a),s=Math.sin(a),len=2+rand()**2*15,r=.55+rand()*2.2
   const tone=81+rand()*117,raised=.23+rand()*.55
   for(let u=-len;u<len;u+=.7){
    const edge=r*(1-(u/len)**2)*(.78+rand()*.36)
    for(let v=-edge;v<edge;v+=.65){
     const p=((Math.round(cy+u*s+v*c)+h)%h)*w+(Math.round(cx+u*c-v*s)+w)%w
     const t=tone+rand()*24+7*Math.sin(v*6)
     height[p]=raised+.09*(1-Math.abs(v/r))+rand()*.06
     rgb.set([byte(t+9),byte(t+3),byte(t-9)],3*p)
    }
   }
 }
 return {rgb,height}
}
function bake(name,w,h,{rgb,height},strength,roughness){
 const normal=new Uint8Array(w*h*3),surface=new Uint8Array(w*h*3)
 const at=(x,y)=>height[((y+h)%h)*w+(x+w)%w]
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=y*w+x
   const dx=(at(x-1,y)-at(x+1,y))*strength,dy=(at(x,y-1)-at(x,y+1))*strength
   const k=127/Math.hypot(dx,dy,1)
   normal.set([byte(128+dx*k),byte(128+dy*k),byte(128+k)],3*i)
   let occlusion=0
   for(const d of [2,5,11])occlusion+=Math.max(0,(at(x-d,y)+at(x+d,y)+at(x,y-d)+at(x,y+d))*.25-height[i])/Math.sqrt(d)
   surface.set([byte(255-occlusion*103),byte(roughness+(0.5-height[i])*48),0],3*i)
 }
 save(name,w,h,rgb,87)
 save(name+'-normal',w,h,normal,94)
 save(name+'-surface',w,h,surface,82)
 console.log(name)
}
const {module:{contactMap}}=await runnerImport('./src/scene/contact.ts')
const contact=contactMap().image
// Keep the RGB channels intact when a browser premultiplies alpha.
for(let i=3;i<contact.data.length;i+=4)contact.data[i]=255-Math.round(contact.data[i]*.5)
save('contact',contact.width,contact.height,contact.data)
const {module:{masonry}}=await runnerImport('./src/scene/masonry.ts')
const brick=masonry(),{width:w,height:h,data}=brick.map.image
bake('brick',w,h,{rgb:data.filter((_,i)=>i%4!==3),height:Float32Array.from(brick.bumpMap.image.data,v=>v/255)},1.15,218)
bake('arbolite',1536,768,mineral(1536,768,true),1.38,225)
bake('concrete',768,768,mineral(768,768),.87,211)
bake('pine',1536,768,wood(1536,768),.78,187)
bake('plywood',1024,1024,wood(1024,1024,true),.64,182)
// One repeating wave and one stepped course, no directional highlights in color.
{
 const n=256,normal=new Uint8Array(n*n*3),rgb=new Uint8Array(n*n*3),surface=new Uint8Array(n*n*3)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=3*(y*n+x),t=2*Math.PI*x/n
   const dx=.76*Math.sin(t)*(.65+.6*Math.cos(t))
   const lip=Math.exp(-(((y/n-.09)/.028)**2))
   const dy=.055-1.65*lip,k=127/Math.hypot(dx,dy,1)
   normal.set([128+dx*k,128+dy*k,128+k],i)
   const grain=rand()*5
   rgb.set([141+grain,46+grain,55+grain],i)
   surface.set([255-47*lip,105+grain,0],i)
 }
 save('metal',n,n,rgb,88);save('metal-normal',n,n,normal,97);save('metal-surface',n,n,surface,90)
}
