import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import type { EnvironmentQuality } from './environmentLayout';
import { atmosphereCloudLayout, CLOUD_CARD_EXTENT } from './atmosphereLayout';
import { mayAnimateEnvironment } from './environmentMotion';
import { SKY_SUN_DIRECTION } from './sunConfig';
import { cloudAtlasTexture, cloudAtlasUrl, CLOUD_LIGHT_RESPONSE } from './cloudAtlas';
import { releaseInstanceBuffers } from './instanceResources';
import { createInstanceVisibility } from './instanceVisibility';
import { useCachedGpuTexture } from './cachedGpuResources';

function markSlots(attribute: THREE.InstancedBufferAttribute, first: number, last: number) {
  const start=first*attribute.itemSize,end=(last+1)*attribute.itemSize;
  const range=attribute.updateRanges[0];
  if(range){
    const endPending=range.start+range.count;
    range.start=Math.min(range.start,start);
    range.count=Math.max(endPending,end)-range.start;
  }else attribute.addUpdateRange(start,end-start);
  attribute.needsUpdate=true;
}

/** Eight offline cumulus volumes, one instanced pass. Sort only when the camera
 * changes, preserving the actual world positions and each bank's identity. */
export function FloatingClouds({ quality, animate }: { quality:EnvironmentQuality;animate:boolean }){
  const ref=useRef<THREE.InstancedMesh>(null);
  const source=useTexture(cloudAtlasUrl(quality));
  useCachedGpuTexture(source);
  const atlas=useMemo(()=>cloudAtlasTexture(source,quality),[source,quality]);
  useEffect(()=>()=>atlas.dispose(),[atlas]);
  const clouds=useMemo(()=>atmosphereCloudLayout(quality),[quality]);
  const uniforms=useMemo(()=>({uTime:{value:0},uSun:{value:new THREE.Vector3(...SKY_SUN_DIRECTION)},uCloud:{value:atlas}}),[atlas]);
  const sorting=useMemo(()=>{
    const transform=new THREE.Object3D();
    const matrices=clouds.map(cloud=>{
      transform.position.fromArray(cloud.position);
      transform.scale.set(cloud.size[0],cloud.size[1],1);
      transform.updateMatrix();
      return transform.matrix.clone();
    });
    const depths=new Float64Array(clouds.length);
    // These spheres cover the camera-facing corners and the entire shader drift.
    const visibility=createInstanceVisibility(clouds.map(cloud=>new THREE.Sphere(new THREE.Vector3(...cloud.position),
      .5*Math.hypot(cloud.size[0]*CLOUD_CARD_EXTENT[0],cloud.size[1]*CLOUD_CARD_EXTENT[1])+1.5)));
    return {matrices,depths,visibility,visible:new Uint8Array(clouds.length),uploaded:[] as number[],
      compare:(a:number,b:number)=>depths[a]-depths[b],initialized:false,
      previous:new THREE.Matrix4(),order:clouds.map((_,i)=>i),
      data:new THREE.InstancedBufferAttribute(new Float32Array(clouds.length*4),4).setUsage(THREE.DynamicDrawUsage)};
  },[clouds]);
  useLayoutEffect(()=>{
    if(!ref.current)return;
    const instance=ref.current;
    sorting.initialized=false;
    sorting.visibility.reset();
    sorting.uploaded.length=0;
    instance.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    instance.geometry.setAttribute('cloudData',sorting.data);
    return()=>releaseInstanceBuffers(instance);
  },[sorting]);
  useFrame(({camera},delta)=>{
    if(mayAnimateEnvironment(animate))uniforms.uTime.value+=Math.min(delta,.1);
    const instance=ref.current;
    if(!instance)return;
    const visible=sorting.visibility.update(camera,instance);
    const viewChanged=!sorting.initialized||!sorting.previous.equals(camera.matrixWorldInverse);
    if(!viewChanged&&!visible)return;
    if(visible){
      sorting.visible.fill(0);
      for(const index of visible) sorting.visible[index]=1;
    }
    const {order,depths,uploaded}=sorting;
    if(viewChanged){
      sorting.initialized=true;
      sorting.previous.copy(camera.matrixWorldInverse);
      const view=camera.matrixWorldInverse.elements;
      for(let i=0;i<clouds.length;i++){
        const [x,y,z]=clouds[i].position;
        depths[i]=view[2]*x+view[6]*y+view[10]*z+view[14];
      }
      // Preserve the stable depth order, including cards that leave and
      // later return to the visible part of the instance buffer.
      for(let i=1;i<order.length;i++){
        if(depths[order[i-1]]<=depths[order[i]])continue;
        order.sort(sorting.compare);
        break;
      }
    }
    let count=0,first=Infinity,last=-1;
    for(const index of order){
      if(!sorting.visible[index])continue;
      const slot=count++;
      if(uploaded[slot]===index)continue;
      uploaded[slot]=index;
      first=Math.min(first,slot);last=slot;
      const cloud=clouds[index];
      instance.setMatrixAt(slot,sorting.matrices[index]);
      sorting.data.setXYZW(slot,cloud.variant,cloud.opacity,cloud.layer,index*.731);
    }
    instance.count=count;
    if(last>=0){
      markSlots(instance.instanceMatrix,first,last);
      markSlots(sorting.data,first,last);
    }
  });
  return <instancedMesh ref={ref} name="kingdom-cloud-layers" args={[undefined,undefined,clouds.length]} frustumCulled={false} renderOrder={2} raycast={()=>{}}>
    <planeGeometry args={[...CLOUD_CARD_EXTENT]} />
    <shaderMaterial transparent depthWrite={false} uniforms={uniforms} toneMapped={false}
      vertexShader={`attribute vec4 cloudData;uniform float uTime;uniform vec3 uSun;
        varying vec2 vUv;varying vec4 vData;varying float vWarm;varying float vDistance;
        void main(){vUv=uv*vec2(${CLOUD_CARD_EXTENT.map(value=>value.toFixed(2)).join(',')})+
          vec2(${CLOUD_CARD_EXTENT.map(value=>((1-value)/2).toFixed(2)).join(',')});vData=cloudData;
          vec4 center=instanceMatrix*vec4(0.,0.,0.,1.);
          center.x+=sin(uTime*.018+cloudData.w)*.8;
          center.z+=cos(uTime*.012+cloudData.w)*.45;
          vec3 direction=normalize(center.xyz-cameraPosition);
          vDistance=length(center.xyz-cameraPosition);
          vWarm=pow(max(0.,dot(direction,uSun)),9.);
          vec4 mv=modelViewMatrix*center;
          mv.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
          gl_Position=projectionMatrix*mv;
        }`}
      fragmentShader={`uniform sampler2D uCloud;uniform float uTime;
        varying vec2 vUv;varying vec4 vData;varying float vWarm;varying float vDistance;
        ${CLOUD_LIGHT_RESPONSE}
        void main(){
          vec2 uv=vUv;
          uv.x+=sin(uv.y*5.+uTime*.045+vData.w)*.004;
          vec2 cell=vec2(mod(vData.x,4.),floor(vData.x/4.));
          vec4 cloud=texture2D(uCloud,(cell+clamp(uv,.008,.992))/vec2(4.,2.));
          float edge=smoothstep(0.,.025,uv.x)*smoothstep(0.,.025,1.-uv.x)*
            smoothstep(0.,.025,uv.y)*smoothstep(0.,.025,1.-uv.y);
          // Preserve the optical-density fringe and the connected body. Near
          // cradles are fuller; distant banks fade into the same lower sky.
          float cradle=1.-step(.5,abs(vData.z-1.));
          float density=mix(cloud.a*(1.35-.35*cloud.a),smoothstep(.04,.67,cloud.a)*.95,cradle);
          float alpha=density*vData.y*edge;
          if(alpha<.002)discard;
          // RGB contains actual offline self-shadowing. Restrained ambient
          // colour keeps that billow relief instead of clipping it to white.
          float top=smoothstep(.20,.80,uv.y);
          // The cloud light is authored offline. Its display response retains
          // the internal relief; the board's exposure remains untouched.
          vec3 color=cloudDisplayLight(cloud.rgb);
          color=mix(color,color*vec3(.90,.84,1.02)+vec3(.037,.024,.055),(1.-top)*.70);
          color*=mix(vec3(1.),vec3(1.055,1.01,.97),vWarm*.6);
          float aerial=smoothstep(95.,230.,vDistance)*.27;
          color=mix(color,vec3(.56,.45,.68),aerial);
          alpha*=1.-smoothstep(180.,280.,vDistance)*.25;
          gl_FragColor=vec4(color,alpha);
          #include <colorspace_fragment>
        }`} />
  </instancedMesh>;
}
