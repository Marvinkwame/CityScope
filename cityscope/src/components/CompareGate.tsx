import { Component, Suspense, lazy, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Typography from '@mui/material/Typography';
import { useCompareStore } from '../store/compareStore';
import { INK, ROLE } from '../theme';

type Load = () => Promise<{ default: ComponentType }>;

const loadView: Load = () => import('./cityModel/CompareView');

const ACTION_SX = { color: ROLE.you, textTransform: 'none' } as const;

/** Stands where the comparison will be, or would have been. */
function Notice({ children, onReload }: { children: string; onReload?: () => void }) {
  const close = useCompareStore((s) => s.close);
  return (
    <Dialog
      open
      fullScreen
      onClose={close}
      slotProps={{
        paper: {
          // Here, because Dialog puts its own aria-label on the wrapper around the dialog.
          'aria-label': 'Compare two cities',
          sx: { background: INK, backgroundImage: 'none', alignItems: 'center', justifyContent: 'center', gap: 1.5, p: 3 },
        },
      }}
    >
      <Typography role="status" sx={{ fontSize: '0.9rem', textAlign: 'center' }}>
        {children}
      </Typography>
      <span>
        {onReload && (
          <Button onClick={onReload} sx={ACTION_SX}>
            Reload
          </Button>
        )}
        <Button onClick={close} sx={ACTION_SX}>
          Close
        </Button>
      </span>
    </Dialog>
  );
}

/**
 * Keeps a failure in the view from taking the whole app down with it. The
 * likely one is the download: the visitor is offline, or a newer version has
 * replaced the files this page knows about.
 */
class ViewBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Notice onReload={() => window.location.reload()}>
        The 3D view couldn&apos;t load. Reload the page and try again.
      </Notice>
    );
  }
}

/** The comparison, downloaded the first time it is opened, so it costs nothing to anyone who never opens it. */
function CompareGate({ load = loadView }: { load?: Load }) {
  const open = useCompareStore((s) => s.open);
  const [View] = useState(() => lazy(load));
  if (!open) return null;
  return (
    <ViewBoundary>
      <Suspense fallback={<Notice>Opening the 3D view…</Notice>}>
        <View />
      </Suspense>
    </ViewBoundary>
  );
}

export default CompareGate;
