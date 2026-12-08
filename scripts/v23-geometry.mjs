// Run with node --import tsx from each source checkout. Hash expanded attributes in draw order.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { createClassicDevelopmentGeometry } from '../src/components/3d/classicDevelopmentGeometry.ts';
import { makePlayerIsland } from '../src/components/3d/playerIslandGeometry.ts';
import { createRoyalBoardKit } from '../src/components/3d/royalBoardKit.ts';
import { createPropertyDevelopmentKit } from '../src/components/3d/propertyDevelopmentKit.ts';
import { BOARD_SPACES } from '../src/data/boardData.ts';
const groups={}, durations=[];
function record(group,name,g) {
  const r=groups[group]??={bytes:0,vertices:0,triangles:0,digests:{}};
  const n=g.getAttribute('position').count, count=g.index?.count??n, hash=createHash('sha256');
  r.bytes+=g.index?.array.byteLength??0;
  r.vertices+=n;r.triangles+=count/3;
  for(const [key,a] of Object.entries(g.attributes).sort(([a],[b])=>a.localeCompare(b))) {
    r.bytes+=a.array.byteLength;hash.update(key);
    const expanded=new a.array.constructor(count*a.itemSize);
    for(let i=0;i<count;i++) {
      const j=(g.index?.array[i]??i)*a.itemSize;
      for(let c=0;c<a.itemSize;c++)expanded[i*a.itemSize+c]=a.array[j+c];
    }
    hash.update(Buffer.from(expanded.buffer));
  }
  r.digests[name]=hash.digest('hex');
}
const districts=[...new Set(BOARD_SPACES.filter(s=>s.type==='property').map(s=>s.colorGroup))];
for(let run=0;run<6;run++){
  const t=performance.now(), kit=createRoyalBoardKit();
  const islands=[0,1,2,3].map(id=>makePlayerIsland(id,kit));
  const islandMs=performance.now()-t;
  const start=performance.now(),classic=createClassicDevelopmentGeometry(),models=districts.flatMap(d=>['hotel','cottage'].map(k=>[d+'-'+k,classic.get(d,k)]));
  durations.push({islandMs,classicMs:performance.now()-start});
  if(run===0){
    const props=createPropertyDevelopmentKit();
    for(const [k,g] of Object.entries(kit.geometry))record('boardKit',k,g);
    for(const [k,g] of Object.entries(props.geometry))record('propertyKit',k,g);
    props.dispose();
    for(const [name,m] of models)for(const [k,g] of Object.entries(m))record('classic',name+'/'+k,g);
    islands.forEach((m,i)=>Object.entries(m).forEach(([k,g])=>record('islands',i+'/'+k,g)));
  }
  islands.forEach(m=>Object.values(m).forEach(g=>g.dispose()));classic.dispose();kit.dispose();
}
writeFileSync(process.argv[2],JSON.stringify({node:process.version,durations,groups},null,2)+'\n');
