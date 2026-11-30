import React, { Suspense, useEffect, useMemo, useSyncExternalStore } from 'react';
import { useGLTF } from '@react-three/drei';
import { useLoader } from '@react-three/fiber';
import { TextureLoader } from 'three';
import { clearArcadeStage, loadArcadeStage } from '../components/3d/arcadePropertyModels';
import type { GraphicsQuality } from './graphicsQuality';
import { sharedSceneAssets, type SceneAsset } from './sceneAssets';

// Asset data lives in the existing Drei and Arcade caches. This store records
// when those same cache keys can be read by the scene without suspending.
const status = new Map<string, 'decoded' | 'failed'>();
const listeners = new Set<() => void>();
let revision = 0;
function publish() {
  revision++;
  listeners.forEach(listener => listener());
}
function record(url: string, result: 'decoded' | 'failed') {
  if (status.get(url) === result) return;
  status.set(url, result);
  publish();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const getRevision = () => revision;

export function useSceneAssetStatus(assets: readonly SceneAsset[]) {
  const version = useSyncExternalStore(subscribe, getRevision);
  return useMemo(() => ({
    pending: assets.filter(asset => !status.has(asset.url)),
    failed: assets.filter(asset => status.get(asset.url) === 'failed'),
  }), [assets, version]);
}

export function retrySceneAssets(failed: readonly SceneAsset[]) {
  for (const asset of failed) {
    if (asset.kind === 'model') useGLTF.clear(asset.url);
    else if (asset.kind === 'texture') useLoader.clear(TextureLoader, asset.url);
    else clearArcadeStage(asset.stage);
    status.delete(asset.url);
  }
  if (failed.length) publish();
}

class AssetProbeBoundary extends React.Component<{ url: string; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { record(this.props.url, 'failed'); }
  render() { return this.state.failed ? null : this.props.children; }
}

function ModelProbe({ asset }: { asset: Extract<SceneAsset, { kind: 'model' }> }) {
  useGLTF(asset.url, asset.decoders, asset.decoders);
  useEffect(() => record(asset.url, 'decoded'), [asset.url]);
  return null;
}

function TextureProbe({ asset }: { asset: Extract<SceneAsset, { kind: 'texture' }> }) {
  // useTexture needs a Canvas. Its underlying cache is useLoader(TextureLoader, url).
  const { image } = useLoader(TextureLoader, asset.url);
  useEffect(() => {
    let active = true;
    const report = (result: 'decoded' | 'failed') => { if (active) record(asset.url, result); };
    if (typeof image.decode === 'function') void image.decode().then(() => report('decoded'), () => report('failed'));
    else report('decoded');
    return () => { active = false; };
  }, [asset.url, image]);
  return null;
}

function ArcadeProbe({ asset }: { asset: Extract<SceneAsset, { kind: 'arcade' }> }) {
  useEffect(() => {
    let active = true;
    void loadArcadeStage(asset.stage).request.then(parts => {
      if (active) record(asset.url, parts ? 'decoded' : 'failed');
    });
    return () => { active = false; };
  }, [asset.stage, asset.url]);
  return null;
}

export function SceneAssetPreloader({ assets }: { assets: readonly SceneAsset[] }) {
  return <>{assets.map(asset => <AssetProbeBoundary key={asset.url} url={asset.url}>
    <Suspense fallback={null}>
      {asset.kind === 'model' ? <ModelProbe asset={asset} /> :
        asset.kind === 'texture' ? <TextureProbe asset={asset} /> : <ArcadeProbe asset={asset} />}
    </Suspense>
  </AssetProbeBoundary>)}</>;
}

export default function MenuSceneAssets({ quality }: { quality: GraphicsQuality }) {
  const assets = useMemo(() => sharedSceneAssets(quality), [quality]);
  const { pending } = useSceneAssetStatus(assets);
  return <SceneAssetPreloader assets={pending} />;
}
