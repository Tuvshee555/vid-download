'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Download, ImageDown, Loader2, RefreshCw, Share2 } from 'lucide-react';
import { formatBytes, formatDuration, type JobResultView } from '@vd/shared';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import type { FlowError } from '@/hooks/flow-reducer';

interface ResultCardProps {
  result: JobResultView;
  /** Omitted where download links don't expire before the file does (standalone mode). */
  onRefreshLink?: () => Promise<FlowError | null>;
  onReset: () => void;
}

/** Big files would sit in the phone's memory; above this, only the normal download is offered. */
const MAX_SHARE_BYTES = 250 * 1024 * 1024;

function isIOS(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

type ShareState = { kind: 'unsupported' } | { kind: 'loading' } | { kind: 'ready'; file: File } | { kind: 'failed' };

/**
 * On phones, a plain download lands in Files/Downloads — not the gallery. The share sheet
 * ("Save Video" on iPhone) puts it in Photos. The file is fetched ahead of time because
 * browsers only open the share sheet straight from a tap.
 */
function canShareFiles(result: JobResultView): boolean {
  // The result card only ever renders in the browser (after a conversion), never on the server.
  if (typeof window === 'undefined' || !window.matchMedia?.('(pointer: coarse)').matches) return false;
  if (result.sizeBytes > MAX_SHARE_BYTES) return false;
  const probe = new File([new Blob()], result.filename, { type: result.mimeType });
  return Boolean(navigator.canShare?.({ files: [probe] }));
}

function useShareableFile(result: JobResultView) {
  const [supported] = useState(() => canShareFiles(result));
  const [state, setState] = useState<ShareState>(() => (supported ? { kind: 'loading' } : { kind: 'unsupported' }));
  const ios = typeof navigator !== 'undefined' && isIOS();

  useEffect(() => {
    if (!supported) return;
    const controller = new AbortController();
    fetch(result.download.url, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.blob();
      })
      .then((blob) => setState({ kind: 'ready', file: new File([blob], result.filename, { type: result.mimeType }) }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ kind: 'failed' });
      });
    return () => controller.abort();
  }, [supported, result.download.url, result.filename, result.mimeType]);

  const share = useCallback(async () => {
    if (state.kind !== 'ready') return;
    try {
      await navigator.share({ files: [state.file], title: result.filename });
    } catch (error) {
      if ((error as Error).name !== 'AbortError') window.location.href = result.download.url;
    }
  }, [state, result.filename, result.download.url]);

  return { state, share, ios };
}

function formatClock(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function ResultCard({ result, onRefreshLink, onReset }: ResultCardProps) {
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const { state: shareState, share, ios } = useShareableFile(result);
  const canShare = shareState.kind === 'loading' || shareState.kind === 'ready';
  // iPhone: saving to Photos is the main action. Android: downloads already reach the gallery.
  const shareFirst = canShare && ios;
  const shareLabel = ios && result.format === 'mp4' ? 'Save to Photos' : 'Share / Save';

  async function refresh() {
    setRefreshing(true);
    setRefreshError(null);
    if (!onRefreshLink) return;
    const error = await onRefreshLink();
    setRefreshing(false);
    if (error) setRefreshError(error.message);
  }

  const details: Array<[string, string]> = [
    ['Format', result.format.toUpperCase()],
    ['Size', formatBytes(result.sizeBytes)],
    ...(result.durationSeconds != null ? ([['Duration', formatDuration(result.durationSeconds)]] as Array<[string, string]>) : []),
    ...(result.resolution ? ([['Resolution', result.resolution]] as Array<[string, string]>) : []),
  ];

  return (
    <Card data-testid="result-card" className="scroll-mt-4 border-brand-200">
      <CardHeader>
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-brand-600" aria-hidden />
          <div className="min-w-0">
            <p className="text-sm font-medium text-brand-700">Ready to download</p>
            <CardTitle className="break-words text-lg" data-testid="result-filename">
              {result.filename}
            </CardTitle>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
          {details.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        {result.losslessVideo === true ? (
          <p className="text-sm text-brand-800">Original quality — the video was not re-encoded.</p>
        ) : null}
        <p className="text-sm text-muted">
          The file is deleted automatically around {formatClock(result.expiresAt)}.
          {onRefreshLink ? ' The download link itself is short-lived — use “Refresh link” if it stops working.' : ''}
        </p>
        {refreshError ? (
          <Alert variant="destructive">
            <AlertDescription>{refreshError}</AlertDescription>
          </Alert>
        ) : null}
      </CardContent>
      <CardFooter>
        {shareFirst && result.format === 'mp4' ? (
          <p className="w-full text-sm text-muted">Tap “Save to Photos”, then choose “Save Video”.</p>
        ) : null}
        {canShare ? (
          <Button
            size="lg"
            variant={shareFirst ? 'default' : 'secondary'}
            className="w-full sm:w-auto"
            onClick={() => void share()}
            disabled={shareState.kind !== 'ready'}
            data-testid="share-button"
          >
            {shareState.kind === 'loading' ? (
              <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden />
            ) : ios && result.format === 'mp4' ? (
              <ImageDown className="size-5" aria-hidden />
            ) : (
              <Share2 className="size-5" aria-hidden />
            )}
            {shareState.kind === 'loading' ? 'Preparing…' : shareLabel}
          </Button>
        ) : null}
        <Button asChild size="lg" variant={shareFirst ? 'secondary' : 'default'} className="w-full sm:w-auto">
          <a href={result.download.url} download={result.filename}>
            <Download className="size-5" aria-hidden />
            Download {result.format.toUpperCase()}
          </a>
        </Button>
        {onRefreshLink ? (
          <Button variant="secondary" size="lg" onClick={() => void refresh()} disabled={refreshing}>
            {refreshing ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /> : <RefreshCw className="size-4" aria-hidden />}
            Refresh link
          </Button>
        ) : null}
        <Button variant="ghost" size="lg" onClick={onReset}>
          New download
        </Button>
      </CardFooter>
    </Card>
  );
}
