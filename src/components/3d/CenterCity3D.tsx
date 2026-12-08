import React,{Suspense,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {useGLTF} from '@react-three/drei';
import * as THREE from 'three';
import {useSceneState} from '../../presentation/SceneStore';
import {useMotionPreferences} from '../../presentation/useMotionPreferences';
import {CenterCity3D as ExistingCity} from './CenterCityLegacy';
import {RoyalCityEffects} from './castle/RoyalCityEffects';
import {finishCastleMaterial} from './castle/finishCastleMaterial';
import {recolorCafeRedToBlue} from './castle/blueCafeMansard';
import {SakuraTree3D, sakuraModelUrl} from '../environment/SakuraTree3D';
import {BOARD_SAKURA} from '../environment/sakuraLayout';
import {ContactOcclusion, type Contact} from './ContactOcclusion';
import {useInvalidateBoardShadow} from './BoardShadowLight';
import {centralCityUrl} from '../../loading/sceneAssetUrls';
import { useCachedGpuModel } from '../environment/cachedGpuResources';

type Quality='low'|'balanced'|'high';

class CityAssetBoundary extends React.Component<{children:React.ReactNode;fallback:React.ReactNode},{failed:boolean}>{
  state={failed:false};
  static getDerivedStateFromError(){return{failed:true};}
  componentDidCatch(error:Error){console.warn('[Central city] district asset unavailable; preserving the existing city.',error.message);}
  render(){return this.state.failed?this.props.fallback:this.props.children;}
}

const FULL_BOARD_TREES = BOARD_SAKURA.filter((_, index) => index % 4 === 1);
const LITE_BOARD_TREES = BOARD_SAKURA.filter(tree => !FULL_BOARD_TREES.includes(tree));
const CITY_CONTACTS: readonly Contact[] = [
  ...BOARD_SAKURA.map(({ position: [x, y, z], scale }) => [x, y + .002, z, scale * 2.45, scale * 2.3] as const),
  [0, .375, 2.73, 3.60, 3.45],
  [-2.52, .375, 3.56, .72, .72], [2.52, .375, 3.56, .72, .72],
  [-5.66, .375, 3.17, 2.48, 2.03, .16], [5.69, .375, 3.27, 2.48, 2.03, -.16],
];

/** Only the decorative city changes. The property ring and all game actors
 * retain their own components, positions, materials and input handlers. */
export function CenterCity3D({quality='balanced'}:{quality?:Quality}){
  const level=useSceneState(s=>Math.min(5,s.players.reduce((highest,p)=>Math.max(highest,p.landmarkLevel||0),1)));
  const {reducedMotion,visible}=useMotionPreferences();
  if (quality === 'high') useGLTF.preload(sakuraModelUrl('full'));
  const fallback = <ExistingCity shadows={quality === 'high'} />;
  return <CityAssetBoundary key={quality} fallback={fallback}><Suspense fallback={fallback}>
    <RoyalDistrict quality={quality} level={level} animate={visible&&!reducedMotion}/>
  </Suspense></CityAssetBoundary>;
}

/** The exported city batches share blossom material with the florist's flowers.
 * Select only the ten authored pink canvas quads (20 triangles) using their
 * exact shop-local coordinates; keep the existing cream stripes and geometry.
 * Source: central_city_layout.py MARKET / central_city_architecture.py striped_awning.
 */
function recolorFloristAwning(object: THREE.Mesh, material: THREE.Material) {
  const source = object.material;
  if (Array.isArray(source) || !/^Sakura blossom clusters(?:\.\d{3})?$/.test(source.name) ||
      !(material instanceof THREE.MeshStandardMaterial)) return null;
  const geometry = object.geometry;
  const position = geometry.getAttribute('position');
  if (!position) return null;
  const index = geometry.getIndex();
  const count = index?.count ?? position.count;
  if (count % 3 !== 0) return null;
  const point = new THREE.Vector3();
  const cos = Math.cos(-1.20), sin = Math.sin(-1.20);
  const eps = 0.002;
  const isCanvas = (vertex: number) => {
    point.fromBufferAttribute(position, vertex).applyMatrix4(object.matrixWorld);
    // Blender (X,Y,Z) -> glTF (X,Z,-Y); invert florist's placement.
    const dx = point.x - 4.31, dy = -point.z + 5.93;
    const x = (dx * cos + dy * sin) / .76;
    const y = (-dx * sin + dy * cos) / .76;
    const z = (point.y - .415) / .76;
    if (Math.abs(x) > .76 + eps || y < -1.12 - eps || y > -.709 + eps) return false;
    const roof = Math.abs(z - (1.24 + (y + 1.12) * .27 / .411)) < eps;
    const fringe = Math.abs(y + 1.12) < eps && z >= 1.14 - eps && z <= 1.24 + eps;
    return roof || fringe;
  };
  const unchanged: number[] = [], canvas: number[] = [];
  for (let i = 0; i < count; i += 3) {
    const triangle = [0, 1, 2].map(j => index ? index.getX(i + j) : i + j);
    (triangle.every(isCanvas) ? canvas : unchanged).push(...triangle);
  }
  // Fail closed if the authored topology ever changes.
  if (canvas.length !== 60 || !unchanged.length) return null;
  const recolored = geometry.clone();
  recolored.setIndex([...unchanged, ...canvas]);
  recolored.clearGroups();
  recolored.addGroup(0, unchanged.length, 0);
  recolored.addGroup(unchanged.length, canvas.length, 1);
  const blue = material.clone();
  blue.name = 'Florist sapphire canvas';
  blue.map = null;
  blue.color.set('#244d9f');
  return {geometry: recolored, material: [material, blue], ownedMaterial: blue};
}

function RoyalDistrict({quality,level,animate}:{quality:Quality;level:number;animate:boolean}){
  const url=centralCityUrl(quality),{scene}=useGLTF(url);
  useCachedGpuModel(scene);
  const root=useRef<THREE.Group>(null);
  const [preview,setPreview]=useState<number|null>(null);
  const displayedLevel=preview??level;
  const invalidateShadow=useInvalidateBoardShadow();
  const cityTime=useMemo(()=>({value:0}),[]);
  const model=useMemo(()=>{
    scene.updateMatrixWorld(true);
    const materials=new Map<THREE.Material,THREE.Material>();
    const recoloredGeometries:THREE.BufferGeometry[]=[];
    const recoloredMaterials:THREE.Material[]=[];
    const parts:{geometry:THREE.BufferGeometry;material:THREE.Material|THREE.Material[];matrix:THREE.Matrix4;level:number;shadow:boolean;name:string}[]=[];
    const anchors:{name:string;position:THREE.Vector3;scale:number;level:number;radius:number;role:string}[]=[];
    scene.traverse(object=>{
      let required=1;for(let p:THREE.Object3D|null=object;p;p=p.parent)required=Math.max(required,Number(p.userData.unlock_level)||1);
      if(object.userData.city_effect&&object.name.startsWith('city_')&&!(object instanceof THREE.Mesh)){
        const scale=new THREE.Vector3();object.getWorldScale(scale);
        anchors.push({name:object.name,role:object.userData.city_effect,position:object.getWorldPosition(new THREE.Vector3()),scale:scale.x*(Number(object.userData.flag_scale)||1),level:required,radius:Number(object.userData.radius)||.2});
      }
      if(!(object instanceof THREE.Mesh))return;
      if(Array.isArray(object.material))throw new Error('Central GLB primitive must contain one material');
      const source=object.material as THREE.Material;
      const material=materials.get(source)??finishCastleMaterial(source,cityTime,quality==='low');
      if(!materials.has(source)){material.name=source.name;materials.set(source,material);}
      const shadow=['Ivory limestone','Carved sandstone','Royal blue glazed slate','Warm carved timber','Brushed antique gold'].includes(material.name);
      const florist=recolorFloristAwning(object,material);
      if(florist){
        recoloredGeometries.push(florist.geometry);
        recoloredMaterials.push(florist.ownedMaterial);
        parts.push({geometry:florist.geometry,material:florist.material,matrix:object.matrixWorld.clone(),level:required,shadow,name:object.name});
        return;
      }
      const colorOnlyGeometry=recolorCafeRedToBlue(object);
      if(colorOnlyGeometry)recoloredGeometries.push(colorOnlyGeometry);
      parts.push({geometry:colorOnlyGeometry??object.geometry,material,matrix:object.matrixWorld.clone(),level:required,shadow,name:object.name});
    });
    return {parts,anchors,materials:[...materials.values(),...recoloredMaterials],recoloredGeometries};
  },[scene,cityTime,quality]);
  useLayoutEffect(() => {
    invalidateShadow();
    return invalidateShadow;
  }, [model, displayedLevel, invalidateShadow]);
  useEffect(()=>()=>{model.materials.forEach(material=>material.dispose());model.recoloredGeometries.forEach(geometry=>geometry.dispose());},[model]);
  useEffect(()=>{
    if(!new URLSearchParams(location.search).has('graphicsAudit'))return;
    const audit={ready:true,quality,url,previewLevel(value:number|null){setPreview(value===null?null:Math.max(1,Math.min(5,Math.floor(value))));},
      snapshot(){
        let triangles=0,meshes=0,casters=0,lights=0;const motion:Record<string,number>={};
        if(model.materials.some(material=>material.name==='Royal district water'))motion['royal-garden-water']=cityTime.value;
        root.current?.traverseVisible(object=>{
          if(object instanceof THREE.Light)lights++;
          if((object instanceof THREE.Mesh||object instanceof THREE.Points)&&object.material instanceof THREE.ShaderMaterial&&object.material.uniforms.uTime)motion[object.name]=object.material.uniforms.uTime.value;
          if(!(object instanceof THREE.Mesh))return;
          meshes++;casters+=Number(object.castShadow);triangles+=(object.geometry.index?.count??object.geometry.getAttribute('position').count)/3*(object instanceof THREE.InstancedMesh?object.count:1);
        });
        const bounds=new THREE.Box3().setFromObject(root.current!);
        return {level:displayedLevel,quality,url,triangles,meshes,casters,lights,motion,bounds:{min:bounds.min.toArray(),max:bounds.max.toArray()}};
      }};
    (window as any).__centralCityAudit=audit;
    return()=>{if((window as any).__centralCityAudit===audit)delete (window as any).__centralCityAudit;};
  },[quality,url,displayedLevel,model,cityTime]);
  return <group ref={root} name="center-city">
    {model.parts.map((part,index)=><mesh key={index} name={`royal-city-${part.name}`} geometry={part.geometry} material={part.material}
      matrix={part.matrix} matrixAutoUpdate={false} visible={part.level<=displayedLevel} dispose={null}
      castShadow={part.shadow} receiveShadow raycast={()=>{}}/>) }
    <ContactOcclusion contacts={CITY_CONTACTS} />
    <SakuraTree3D name="board-sakura" placements={quality === 'high' ? LITE_BOARD_TREES : BOARD_SAKURA} shadows={quality === 'high'} cullInstances={quality !== 'high'} />
    {quality === 'high' && <SakuraTree3D name="board-sakura-full" detail="full" placements={FULL_BOARD_TREES} shadows />}
    <RoyalCityEffects anchors={model.anchors} level={displayedLevel} quality={quality} animate={animate} time={cityTime}/>
  </group>;
}

export default CenterCity3D;
