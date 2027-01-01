import { Wifi, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const { isOnline, justReconnected } = useOnlineStatus();

  if (isOnline && !justReconnected) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 max-w-[calc(100vw-2rem)] px-4 py-2.5 rounded-full bg-[#1D1D1D] border border-white/15 text-xs font-medium text-white shadow-2xl flex items-center gap-2.5"
    >
      {isOnline ? (
        <>
          <Wifi className="w-3.5 h-3.5 text-white shrink-0" strokeWidth={1.8} />
          <span>Back online — syncing changes.</span>
        </>
      ) : (
        <>
          <WifiOff className="w-3.5 h-3.5 text-[#A0A0A0] shrink-0" strokeWidth={1.8} />
          <span>Offline mode — app shell cached; edits sync when reconnected.</span>
        </>
      )}
    </div>
  );
}
