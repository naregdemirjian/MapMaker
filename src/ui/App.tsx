import { useEffect } from 'react';
import { useStore, store } from './store.ts';
import { TopBar, Outliner, ToolBar, Inspector, Toasts } from './components/Panels.tsx';
import { MapView } from './components/MapView.tsx';
import { Timeline } from './components/Timeline.tsx';
import { EditPrompt, NewWorldDialog, NewEventDialog, VersionsDialog, HealthDialog, DataSourcesDialog, ProjectPicker, OfflineNotice } from './components/Dialogs.tsx';
import { ShotsPanel, ShotEditor, ShotTimeline } from './components/Presentation.tsx';
import { StarWorkspace } from './star/StarWorkspace.tsx';
import { AddStarsDialog } from './star/StarDialogs.tsx';
import { ImportStarsDialog } from './star/ImportStars.tsx';
import { ReframeDialog } from './star/Reframe.tsx';
import { NetworkDialog } from './star/Routes.tsx';
import { ThemeGallery } from './star/Style.tsx';

export function App() {
  const s = useStore();
  useEffect(() => {
    s.loadApp().catch((e: Error) => s.toast(`Cannot reach the Map Maker service: ${e.message}`, 'error'));
    const key = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); store.undo(); }
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); store.redo(); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  if (!s.world) return <><ProjectPicker /><Toasts />{s.busy && <div className="busy">{s.busy}</div>}</>;

  // A star map has its own workspace for building the world; its Shots mode and every planet use the older screen.
  const starWorkspace = s.onStarMap && s.mode === 'world';
  return (
    <div className={starWorkspace ? `app star-ws star-${s.starMode}` : `app mode-${s.mode}`}>
      {starWorkspace ? <StarWorkspace /> : <>
        <TopBar />
        {s.mode === 'world' ? <Outliner /> : <ShotsPanel />}
        <main className="center">
          {s.mode === 'world' && <ToolBar />}
          <MapView />
        </main>
        {s.mode === 'world' ? <Inspector /> : <ShotEditor />}
        <footer className="bottom">{s.mode === 'world' ? <Timeline /> : <ShotTimeline />}</footer>
      </>}
      <EditPrompt />
      {s.dialog === 'new-world' && <NewWorldDialog />}
      {s.dialog === 'new-event' && <NewEventDialog />}
      {s.dialog === 'versions' && <VersionsDialog />}
      {s.dialog === 'health' && <HealthDialog />}
      {s.dialog === 'data-sources' && <DataSourcesDialog />}
      {s.dialog === 'add-stars' && s.onStarMap && <AddStarsDialog />}
      {s.dialog === 'import-stars' && s.onStarMap && <ImportStarsDialog />}
      {s.dialog === 'reframe' && s.onStarMap && <ReframeDialog />}
      {s.dialog === 'network' && s.onStarMap && <NetworkDialog />}
      {s.dialog === 'themes' && s.onStarMap && <ThemeGallery />}
      <OfflineNotice />
      <Toasts />
      {s.busy && <div className="busy">{s.busy}</div>}
    </div>
  );
}
