import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-3 left-3 z-50 flex items-center gap-2 rounded-lg border border-amber-300/40 bg-amber-600/95 px-3 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur-xs"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Modalità offline — Gioco disponibile dalla cache locale</span>
    </div>
  );
};
