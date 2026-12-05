import {useEffect,useLayoutEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {releaseInstanceBuffers} from '../../environment/instanceResources';
import {mayAnimateEnvironment} from '../../environment/environmentMotion';
import { ROYAL_SUN_DIRECTION } from '../../environment/royalDaylight';
import { SIMPLE_WATER, waterLighting } from '../../environment/waterShading';

type Anchor={name:string;role:string;position:THREE.Vector3;scale:number;level:number;radius:number};
type Quality='low'|'balanced'|'high';

function fountainGeometry(quality:Quality){
  const pieces:{geometry:THREE.BufferGeometry;jet:number}[]=[];
  for(const [radius,y] of [[1.075,.445],[.55,1.165],[.32,1.74]]){
    const geometry=new THREE.CircleGeometry(radius,quality==='low'?28:48);geometry.rotateX(-Math.PI/2);geometry.translate(0,y,0);pieces.push({geometry,jet:0});
  }
  const count=quality==='low'?6:8;
  for(let i=0;i<count;i++){
    const a=i*Math.PI*2/count;
    const curve=new THREE.CatmullRomCurve3(Array.from({length:17},(_,j)=>{
      const t=j/16,r=.08+t*.949;
      const height=1.74+Math.sin(t*Math.PI)*(.63+.05*Math.sin(i*2.4))-t*1.295;
      return new THREE.Vector3(Math.cos(a)*r,height,Math.sin(a)*r);
    }));
    pieces.push({geometry:new THREE.TubeGeometry(curve,quality==='low'?14:22,i%2?.014:.019,quality==='low'?4:5,false),jet:1});
  }
  for (const [start, end, y, landing, angle] of [[.31,.46,1.75,1.165,.9],[.31,.48,1.75,1.165,3.9],
    [.53,.68,1.17,.445,2.1],[.53,.70,1.17,.445,5.2]]) {
    const point = (r: number, h: number) => new THREE.Vector3(Math.cos(angle)*r,h,Math.sin(angle)*r);
    const curve = new THREE.QuadraticBezierCurve3(point(start,y),point(end,y+.019),point(end,landing));
    pieces.push({geometry:new THREE.TubeGeometry(curve,10,.012,4,false),jet:1});
  }
  const positions:number[]=[],normals:number[]=[],uvs:number[]=[],jets:number[]=[],indices:number[]=[];
  for(const {geometry,jet} of pieces){
    const offset=positions.length/3;positions.push(...geometry.getAttribute('position').array);normals.push(...geometry.getAttribute('normal').array);uvs.push(...geometry.getAttribute('uv').array);
    jets.push(...Array(geometry.getAttribute('position').count).fill(jet));indices.push(...Array.from(geometry.index!.array,i=>i+offset));geometry.dispose();
  }
  const result=new THREE.BufferGeometry();result.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));result.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  result.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));result.setAttribute('waterJet',new THREE.Float32BufferAttribute(jets,1));result.setIndex(indices);result.computeBoundingSphere();return result;
}

/** Four small shared-program draws: actual water surfaces/jets, spray points,
 * warm lantern halos and waving flags. No local lights or refraction passes. */
export function RoyalCityEffects({anchors,level,quality,animate,time}:{
  anchors:Anchor[];level:number;quality:Quality;animate:boolean;time:THREE.IUniform<number>;
}){
  const flags=useRef<THREE.InstancedMesh>(null),lamps=useRef<THREE.InstancedMesh>(null);
  const fountain=anchors.find(a=>a.role==='fountain')?.position||new THREE.Vector3(0,.3,2.85);
  const visibleFlags=useMemo(()=>anchors.filter(a=>a.role==='flag'&&a.level<=level),[anchors,level]);
  const lights=useMemo(()=>anchors.filter(a=>a.role==='lantern'),[anchors]);
  const jetCount = quality === 'low' ? 6 : 8;
  const uniforms=useMemo(()=>({uTime:time,uWaterSun:{value:ROYAL_SUN_DIRECTION},uJetCount:{value:jetCount}}),[time,jetCount]);
  const water=useMemo(()=>fountainGeometry(quality),[quality]);
  const spray=useMemo(()=>{
    const count=quality==='low'?20:quality==='balanced'?36:54;
    const data=new Float32Array(count*3);
    for(let i=0;i<count;i++)data.set([i*.618033%1,i*.381966%1,i*.71931%1],i*3);
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(data,3));
    geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1.1,0),1.5);
    return geometry;
  },[quality]);
  useEffect(()=>()=>{water.dispose();spray.dispose();},[water,spray]);
  useLayoutEffect(()=>{
    const instance=flags.current;if(!instance)return;
    const dummy=new THREE.Object3D();
    const castleFlagBlue=new THREE.Color('#244da5');
    visibleFlags.forEach((flag,i)=>{
      dummy.position.copy(flag.position);dummy.scale.setScalar(flag.scale);dummy.rotation.set(0,0,0);dummy.updateMatrix();instance.setMatrixAt(i,dummy.matrix);
      instance.setColorAt(i,castleFlagBlue);
    });
    instance.instanceMatrix.needsUpdate=true;if(instance.instanceColor)instance.instanceColor.needsUpdate=true;instance.computeBoundingSphere();instance.boundingSphere!.radius+=.6;
    return()=>releaseInstanceBuffers(instance);
  },[visibleFlags]);
  useLayoutEffect(()=>{
    const instance=lamps.current;if(!instance)return;const dummy=new THREE.Object3D();
    lights.forEach((light,i)=>{dummy.position.copy(light.position);dummy.scale.setScalar(light.radius*1.8);dummy.updateMatrix();instance.setMatrixAt(i,dummy.matrix);});
    instance.instanceMatrix.needsUpdate=true;instance.computeBoundingSphere();instance.boundingSphere!.radius+=.4;
    return()=>releaseInstanceBuffers(instance);
  },[lights]);
  useFrame((_,delta)=>{if(mayAnimateEnvironment(animate))uniforms.uTime.value+=Math.min(delta,.1);});
  return <group name="royal-city-animated-details">
    <mesh geometry={water} position={fountain} name="royal-fountain-water" raycast={()=>{}}>
      <shaderMaterial uniforms={uniforms} defines={quality === 'low' ? SIMPLE_WATER : undefined}
        transparent depthWrite={false} side={THREE.DoubleSide} forceSinglePass
        vertexShader={`uniform float uTime;attribute float waterJet;varying vec2 vUv;varying vec3 vNormal;
          varying vec3 vWorld;varying float vJet;varying vec3 vLocal;
          void main(){
            vUv=uv;vJet=waterJet;vLocal=position;
            vec3 p=position;
            if(waterJet>.5)p+=normal*sin(uv.x*21.-uTime*7.+position.z*3.)*.006*sin(uv.x*3.14159);
            vNormal=normalize(mat3(modelMatrix)*normal);
            vec4 world=modelMatrix*vec4(p,1.);vWorld=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;
          }`}
        fragmentShader={`uniform float uTime;uniform float uJetCount;varying vec2 vUv;varying vec3 vNormal;
          varying vec3 vWorld;varying float vJet;varying vec3 vLocal;
          ${waterLighting}
          void main(){
            vec3 view=normalize(cameraPosition-vWorld), color;
            float alpha;
            if(vJet>.5){
              vec3 n=normalize(vNormal);
              float stream=.5+.5*sin(vUv.x*53.-uTime*9.+sin(vUv.x*17.-uTime*3.)*1.2);
              color=mix(shallowWater,whiteWater,.27+stream*.52)+waterReflection(n,view,37.)*.72;
              alpha=.57+stream*.34;
            }else{
              vec2 p=(vUv-.5)*2.;float r=length(p);
              float angle=atan(p.y,p.x+.0001);
              float ripple=advancingRipple(length(vLocal.xz),uTime,0.);
              float landing=smoothstep(.76,.96,r)*pow(max(0.,cos(angle*uJetCount)),4.)*step(vLocal.y,.6);
              float foam=landing*(.23+.40*sin(angle*5.+uTime*4.)*.5+.2*ripple);
              color=poolColor(vWorld.xz,uTime,.24+.57*smoothstep(.25,1.,r),view);
              color=mix(color,whiteWater,.18*ripple*(1.-r*.3)+foam);
              alpha=.86+.08*r;
            }
            gl_FragColor=vec4(color,alpha);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`}/>
    </mesh>
    <points geometry={spray} position={fountain} name="royal-fountain-spray" visible={animate} raycast={()=>{}}>
      <shaderMaterial uniforms={uniforms} transparent depthWrite={false}
        vertexShader={`uniform float uTime;uniform float uJetCount;varying float vAlpha;void main(){
          float t=fract(position.x+uTime*(.37+.21*position.z));
          float lane=floor(position.y*uJetCount),a=lane*6.283185/uJetCount+(position.z-.5)*.22;
          float radius=.08+t*.949;
          float y=1.74+sin(t*3.14159)*(.63+.05*sin(lane*2.4))-t*1.295;
          if(position.z>.58){radius=.98+(t-.5)*.17;y=.45+sin(t*3.14159)*.23;}
          vec3 p=vec3(cos(a)*radius,y,sin(a)*radius);
          vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp((.7+position.z*1.6)*28./max(4.,-mv.z),1.,4.);vAlpha=sin(t*3.14159)*.52;}`}
        fragmentShader={`varying float vAlpha;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;
          gl_FragColor=vec4(.66,.92,1.,vAlpha*(1.-r*r));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}/>
    </points>
    <instancedMesh ref={flags} key={visibleFlags.length} args={[undefined,undefined,visibleFlags.length]} name="royal-city-flags" raycast={()=>{}}>
      <planeGeometry args={[.43,.23,6,1]}/>
      <shaderMaterial uniforms={uniforms} side={THREE.DoubleSide} forceSinglePass vertexColors
        vertexShader={`uniform float uTime;varying vec2 vUv;varying vec3 vColor;void main(){vUv=uv;vColor=instanceColor;
          vec3 p=position;p.x+=.215;p.y+=.25;p.z+=sin(p.x*14.-uTime*3.+instanceMatrix[3].x)*.055*uv.x;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}`}
        fragmentShader={`varying vec2 vUv;varying vec3 vColor;void main(){if(vUv.x>.70&&abs(vUv.y-.5)<(vUv.x-.70)*.60)discard;
          float border=step(vUv.y,.055)+step(.945,vUv.y)+step(vUv.x,.025);
          gl_FragColor=vec4(mix(vColor*(.8+vUv.y*.45),vec3(.85,.48,.09),min(1.,border)),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}/>
    </instancedMesh>
    <instancedMesh ref={lamps} args={[undefined,undefined,lights.length]} name="royal-city-lantern-glow" raycast={()=>{}}>
      <planeGeometry args={[2,2]}/>
      <shaderMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending}
        vertexShader={`varying vec2 vUv;void main(){vUv=uv*2.-1.;vec4 mv=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
          mv.xy+=position.xy*length(instanceMatrix[0].xyz);gl_Position=projectionMatrix*mv;}`}
        fragmentShader={`varying vec2 vUv;void main(){float r=dot(vUv,vUv);gl_FragColor=vec4(1.,.48,.08,exp(-r*8.)*.29+exp(-r*32.)*.25);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}/>
    </instancedMesh>
  </group>;
}
