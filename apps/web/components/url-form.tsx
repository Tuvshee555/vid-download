'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ClipboardPaste, Download, Loader2 } from 'lucide-react';
import { detectUrl, guessPlatform, PLATFORM_NAMES } from '@vd/shared';
import { PlatformIcon } from '@/components/platform-icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface UrlFormProps {
  onSubmit: (url: string) => void;
  onPlatformChange?: (platform: ReturnType<typeof guessPlatform>) => void;
  busy?: boolean;
  /** A link handed to the page (phone share sheet or `?url=`): filled in and checked straight away. */
  initialUrl?: string | null;
}

/** Share sheets often send "Caption text https://link" — keep just the first link. */
export function firstLink(text: string): string {
  const match = text.match(/https?:\/\/[^\s<>"']+/i);
  return (match ? match[0] : text).trim();
}

const CLIPBOARD_HELP = "Couldn't read the clipboard. Long-press the box and choose Paste (Ctrl+V on a computer).";

export function UrlForm({ onSubmit, onPlatformChange, busy = false, initialUrl = null }: UrlFormProps) {
  const [value, setValue] = useState(() => (initialUrl ? firstLink(initialUrl) : ''));
  const [message, setMessage] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const messageId = useId();

  const platform = useMemo(() => guessPlatform(value), [value]);

  function update(next: string) {
    setValue(next);
    setMessage(null);
    onPlatformChange?.(guessPlatform(next));
  }

  // A shared link starts right away — one tap from the Instagram/TikTok/YouTube app.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (autoStarted.current || !initialUrl) return;
    autoStarted.current = true;
    const link = firstLink(initialUrl);
    onPlatformChange?.(guessPlatform(link));
    if (detectUrl(link).ok) onSubmit(link);
  }, [initialUrl, onPlatformChange, onSubmit]);

  async function paste() {
    let text: string;
    try {
      if (!navigator.clipboard?.readText) throw new Error('clipboard unavailable');
      text = firstLink(await navigator.clipboard.readText());
    } catch {
      setMessage(CLIPBOARD_HELP);
      return;
    }
    update(text);
    // On a phone, Paste is the whole step: a valid link is checked immediately.
    if (!busy && detectUrl(text).ok) onSubmit(text);
    else inputRef.current?.focus();
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = firstLink(value);
    if (trimmed === '') {
      setMessage('Paste a YouTube, Instagram or Facebook link first.');
      inputRef.current?.focus();
      return;
    }
    const detection = detectUrl(trimmed);
    if (!detection.ok) {
      setMessage(detection.message);
      inputRef.current?.focus();
      return;
    }
    setMessage(null);
    onSubmit(trimmed);
  }

  return (
    <form onSubmit={submit} noValidate className="w-full space-y-3">
      <label htmlFor={inputId} className="sr-only">
        Media link
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Input
            id={inputId}
            ref={inputRef}
            value={value}
            onChange={(event) => update(event.target.value)}
            inputMode="url"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="Paste a YouTube, Instagram, Facebook or TikTok link"
            aria-invalid={message ? true : undefined}
            aria-describedby={message ? messageId : undefined}
            className="h-14 pr-28 text-base"
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void paste()}
            className="absolute right-2 top-1/2 -translate-y-1/2"
          >
            <ClipboardPaste className="size-4" aria-hidden />
            Paste
          </Button>
        </div>
        <Button type="submit" size="lg" disabled={busy} className="h-14 sm:min-w-52">
          {busy ? (
            <>
              <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden />
              Checking link…
            </>
          ) : (
            <>
              <Download className="size-5" aria-hidden />
              Download
            </>
          )}
        </Button>
      </div>

      <div className="min-h-6 text-sm" aria-live="polite">
        {message ? (
          <p id={messageId} className="font-medium text-red-700">
            {message}
          </p>
        ) : platform ? (
          <p data-testid="platform-chip" className="inline-flex items-center gap-2 text-brand-800">
            <PlatformIcon platform={platform} className="size-4" />
            <span>{PLATFORM_NAMES[platform]} link detected</span>
          </p>
        ) : (
          <p className="text-muted">We&apos;ll check what&apos;s available for the link, then you choose MP4 or MP3.</p>
        )}
      </div>
    </form>
  );
}
