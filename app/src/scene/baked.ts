import {useLoader} from '@react-three/fiber'
import {ClampToEdgeWrapping,LinearFilter,RepeatWrapping,SRGBColorSpace,TextureLoader} from 'three'
import {useMemo} from 'react'

const names=['brick','arbolite','concrete','pine','plywood','metal'] as const
const base=import.meta.env.BASE_URL+'baked/'
const urls=names.flatMap(name=>['','-normal','-surface'].map(part=>base+name+part+'.webp'))
urls.push(base+'contact.png')

// One parallel batch, cached by R3F for the lifetime of this application.
function useAtlas(){
 const images=useLoader(TextureLoader,urls)
 return useMemo(()=>{
   images.forEach((t,i)=>{
     if(t.userData.baked)return
     t.userData.baked=true
     t.flipY=false
     if(i===urls.length-1){
       t.generateMipmaps=false
       t.minFilter=LinearFilter
     }else{
       if(i%3===0)t.colorSpace=SRGBColorSpace
       t.wrapS=RepeatWrapping
       t.wrapT=i<3?ClampToEdgeWrapping:RepeatWrapping
       if(i<3)t.repeat.x=.5
       t.anisotropy=4
     }
     t.needsUpdate=true
   })
   return images
 },[images])
}
export function useSurface(name:typeof names[number]){
 const textures=useAtlas(),i=3*names.indexOf(name)
 return {map:textures[i],normalMap:textures[i+1],aoMap:textures[i+2],roughnessMap:textures[i+2]}
}
export function useContacts(){return useAtlas().at(-1)!}
