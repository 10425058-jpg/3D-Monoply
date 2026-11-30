import React, { Suspense, useEffect, useState } from 'react';
import { LoadingScreen, LOADING_TIMEOUT } from './LoadingScreen';

type Navigation = { onExit: () => void; exitLabel?: string };
const reload = () => window.location.reload();

function PendingModule(props: Navigation) {
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const timeout = window.setTimeout(() => setTimedOut(true), LOADING_TIMEOUT);
    return () => window.clearTimeout(timeout);
  }, []);
  return <LoadingScreen {...props} issue={timedOut ? 'The game is taking longer than expected to open.' : undefined}
    onRetry={reload} retryLabel="Reload game" />;
}

export class GameModuleBoundary extends React.Component<Navigation & { children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    const { children, ...navigation } = this.props;
    if (this.state.failed) return <LoadingScreen {...navigation} issue="The game could not open. Reload to try again."
      onRetry={reload} retryLabel="Reload game" />;
    return <Suspense fallback={<PendingModule {...navigation} />}>{children}</Suspense>;
  }
}
