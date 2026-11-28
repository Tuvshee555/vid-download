'use client';

import { useEffect, useRef, useState } from 'react';
import { FileUp } from 'lucide-react';
import type { Platform } from '@vd/shared';
import type { FlowMode } from '@/hooks/use-media-flow';
import { FlowView } from '@/components/flow-view';
import { PlatformIcons } from '@/components/platform-icons';
import { PlatformInfo } from '@/components/platform-info';
import { UrlForm } from '@/components/url-form';
import { Button } from '@/components/ui/button';
import { useMediaFlow } from '@/hooks/use-media-flow';
import type { FlowState } from '@/hooks/flow-reducer';

const PHASES_WITH_UPLOAD_LINK = new Set<FlowState['phase']>(['idle', 'options', 'unavailable', 'error', 'done', 'failed', 'expired']);

interface InputSectionProps {
  onSubmit: (url: string) => void;
  busy: boolean;
  showUploadLink: boolean;
  onOpenUpload: () => void;
  initialUrl: string | null;
}

/** Remounted (via `key`) whenever the flow starts over, which clears the field and platform hint. */
function InputSection({ onSubmit, busy, showUploadLink, onOpenUpload, initialUrl }: InputSectionProps) {
  const [platform, setPlatform] = useState<Platform | null>(null);
  return (
    <div className="space-y-4">
      <UrlForm onSubmit={onSubmit} onPlatformChange={setPlatform} busy={busy} initialUrl={initialUrl} />
      <PlatformIcons active={platform} />
      {showUploadLink ? (
        <p className="text-center text-sm">
          <Button variant="link" onClick={onOpenUpload} className="text-sm">
            <FileUp className="size-4" aria-hidden />
            Have a file you own? Convert it here
          </Button>
        </p>
      ) : null}
    </div>
  );
}

/** Phases worth bringing into view on a phone, where they appear below the fold. */
const SCROLL_TO = new Set<FlowState['phase']>(['options', 'unavailable', 'polling', 'done', 'failed', 'error']);

export function Downloader({ mode = 'proxy', initialUrl = null }: { mode?: FlowMode; initialUrl?: string | null }) {
  const flow = useMediaFlow(mode);
  const { state } = flow;
  const flowRef = useRef<HTMLDivElement>(null);

  // A shared link is used once; drop it from the address bar so a refresh doesn't restart it.
  useEffect(() => {
    if (initialUrl && window.location.search) window.history.replaceState(null, '', window.location.pathname);
  }, [initialUrl]);

  useEffect(() => {
    if (!SCROLL_TO.has(state.phase) || !flowRef.current) return;
    if (!window.matchMedia?.('(max-width: 640px)').matches) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // When it's finished, show the result card (with the save buttons), not the preview above it.
    const target = (state.phase === 'done' && flowRef.current.querySelector<HTMLElement>('[data-testid="result-card"]')) || flowRef.current;
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }, [state.phase]);

  // When the notice already carries the "Convert a file you own" action, don't repeat it.
  const noticeHasUploadAction = state.phase === 'unavailable' && state.resolved.uploadEnabled;
  // Uploads need the self-hosted API + worker; the standalone (Vercel) deployment converts links only.
  const showUploadLink = mode === 'proxy' && PHASES_WITH_UPLOAD_LINK.has(state.phase) && !noticeHasUploadAction;

  return (
    <div className="space-y-8">
      <section className="space-y-3 text-center">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Download Media</h1>
        <p className="mx-auto max-w-xl text-balance text-muted">
          Paste a YouTube, Instagram, Facebook or TikTok link and save it as MP4 video or MP3 audio.
        </p>
      </section>

      <InputSection
        key={flow.generation}
        onSubmit={flow.submit}
        busy={state.phase === 'resolving'}
        showUploadLink={showUploadLink}
        onOpenUpload={flow.openUpload}
        initialUrl={flow.generation === 0 ? initialUrl : null}
      />

      <div aria-live="polite" ref={flowRef} className="scroll-mt-4">
        <FlowView flow={flow} />
      </div>

      <PlatformInfo />
    </div>
  );
}
