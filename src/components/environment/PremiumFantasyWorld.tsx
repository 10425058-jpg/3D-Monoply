import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { useGLTF, useTexture } from '@react-three/drei';
import { environmentModelUrl, GltfEnvironmentModel, type EnvironmentPlacement } from './GltfEnvironmentModel';
import { AnimatedWaterfall } from './AnimatedWaterfall';
import { FantasyAirship } from './FantasyAirship';
import type { EnvironmentQuality } from './environmentLayout';
import { EnvironmentAssetBoundary, LandmarkFallback } from './EnvironmentAssetBoundary';
import { cloudAtlasUrl } from './cloudAtlas';
import { fantasyWorldFiles, royalIslandBatches } from './environmentAssets';
import { SakuraTree3D, sakuraModelUrl, type SakuraPlacement } from './SakuraTree3D';
import { islandSakura } from './sakuraLayout';
import { useEnvironmentTime } from './useEnvironmentTime';
import { useCachedGpuTexture } from './cachedGpuResources';
export { LEFT_ISLAND, RIGHT_ISLAND } from './sunsetKingdomLayout';

export const WORLD_MILESTONE = 'v19-royal-floating-islands';

/** Fixed world-space placements, independent of camera mode and game state. */
export function PremiumFantasyWorld({ quality, animate }: { quality: EnvironmentQuality; animate: boolean }) {
  const batches = useMemo(() => royalIslandBatches(quality), [quality]);
  const waterTime = useEnvironmentTime(animate);
  const urls = useMemo(() => [...fantasyWorldFiles(quality).map(environmentModelUrl), sakuraModelUrl('scenic')], [quality]);
  const [groves, setGroves] = useState<Record<string, SakuraPlacement[]>>({});
  const updateGrove = useCallback((file: string, trees: SakuraPlacement[] | null) => {
    setGroves(current => {
      if (trees) return { ...current, [file]: trees };
      if (!current[file]) return current;
      const next = { ...current };
      delete next[file];
      return next;
    });
  }, []);
  const trees = useMemo(() => batches.flatMap(({ file }) => groves[file] ?? []), [batches, groves]);
  // Warm just this quality's URLs in parallel; never fetch every LOD on startup.
  urls.forEach(url => useGLTF.preload(url));
  return <group name="premium-fantasy-world">
    {batches.map(({ file, placements, id, name, atmosphere, waterfalls }) => {
      const fallback = <LandmarkFallback placements={placements} />;
      return <EnvironmentAssetBoundary key={file} label={file} fallback={fallback}>
        <Suspense fallback={fallback}>
          <GltfEnvironmentModel file={file} placements={placements} name={name} atmosphere={atmosphere} waterTime={waterTime} />
          <IslandSakuraRoots file={file} name={name} placements={placements} updateGrove={updateGrove} />
          {waterfalls && placements.map((site, index) => <group key={index} position={site.position}
            scale={site.scale} rotation={[0, site.rotation ?? 0, 0]}>
            {waterfalls.map(fall => <AnimatedWaterfall key={fall.variant} file={file} variant={fall.variant}
              name={name.startsWith('floating-island') ? undefined : `${fall.name}-${id}-${index}`}
              time={waterTime} low={quality === 'low'} landsInPool={fall.landsInPool} />)}
          </group>)}
        </Suspense>
      </EnvironmentAssetBoundary>;
    })}
    <FantasyAirship quality={quality} animate={animate} />
    <SakuraTree3D name="island-sakura" placements={trees} detail="scenic" cullInstances />
    <EnvironmentAssetBoundary key={`ready-${quality}`} label="asset readiness" fallback={null}>
      <Suspense fallback={null}><EnvironmentReady urls={urls} quality={quality} /></Suspense>
    </EnvironmentAssetBoundary>
  </group>;
}

function IslandSakuraRoots({ file, name, placements, updateGrove }: {
  file: string;
  name: string;
  placements: readonly EnvironmentPlacement[];
  updateGrove: (file: string, trees: SakuraPlacement[] | null) => void;
}) {
  const { scene } = useGLTF(environmentModelUrl(file));
  useLayoutEffect(() => {
    updateGrove(file, islandSakura(scene, placements, name));
    return () => updateGrove(file, null);
  }, [file, name, placements, scene, updateGrove]);
  return null;
}

export function EnvironmentReady({ urls, quality }: { urls: string[]; quality: EnvironmentQuality }) {
  // Individual URLs share the exact cache keys used by the visible models.
  // Loading the array as a new useGLTF key would download every GLB twice.
  // The enclosing Suspense commits the marker only once all children resolve.
  return <>{urls.map(url => <LoadedEnvironmentAsset key={url} url={url} />)}
    <LoadedCloudAtlas quality={quality} />
    <EnvironmentReadyMarker urls={urls} quality={quality} /></>;
}

function LoadedCloudAtlas({quality}:{quality:EnvironmentQuality}){
  const source = useTexture(cloudAtlasUrl(quality));
  useCachedGpuTexture(source);
  return null;
}

function LoadedEnvironmentAsset({ url }: { url: string }) {
  useGLTF(url);
  return null;
}

function EnvironmentReadyMarker({ urls, quality }: { urls: string[]; quality: EnvironmentQuality }) {
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has('graphicsAudit')) return;
    const state = { ready: true, milestone: WORLD_MILESTONE, quality, assetUrls: urls,textureUrls:[cloudAtlasUrl(quality)] };
    (window as any).__phase2Environment = state;
    return () => { if ((window as any).__phase2Environment === state) delete (window as any).__phase2Environment; };
  }, [urls.join('|'), quality]);
  return null;
}
