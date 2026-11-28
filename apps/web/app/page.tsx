import { redirect } from 'next/navigation';
import { ServerCrash } from 'lucide-react';
import { AppShell } from '@/components/app-shell';
import { Downloader } from '@/components/downloader';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { authDisabled, serverMode } from '@/lib/server/standalone';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** A link shared from a phone app (manifest share_target) or opened as `/?url=…`. */
function sharedLink(params: Record<string, string | string[] | undefined>): string | null {
  const pick = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value)?.trim() || '';
  };
  const found = [pick('url'), pick('text'), pick('title')].find((value) => /https?:\/\//i.test(value));
  return found ? found.slice(0, 2048) : null;
}

export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const session = await getSession();
  if (session.status === 'unauthenticated') redirect('/login');

  if (session.status === 'unreachable') {
    return (
      <AppShell>
        <Alert variant="destructive">
          <ServerCrash aria-hidden />
          <AlertTitle>The MediaDock server is unreachable</AlertTitle>
          <AlertDescription>
            <p>The API didn&apos;t respond. It may be starting up (free hosting plans sleep when idle) — refresh in a minute.</p>
          </AlertDescription>
        </Alert>
      </AppShell>
    );
  }

  return (
    <AppShell signedIn={!authDisabled()}>
      <Downloader mode={serverMode()} initialUrl={sharedLink(await searchParams)} />
    </AppShell>
  );
}
