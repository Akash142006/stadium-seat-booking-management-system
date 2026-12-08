'use client';

import { useEffect, useState } from 'react';

export function useHoldCountdown(expiresAt: string | null) {
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => {
    if (!expiresAt) return 0;
    return Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
  });

  useEffect(() => {
    if (!expiresAt) {
      setRemainingSeconds(0);
      return;
    }

    const compute = () =>
      Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));

    setRemainingSeconds(compute());
    const id = window.setInterval(() => {
      setRemainingSeconds(compute());
    }, 1000);

    return () => window.clearInterval(id);
  }, [expiresAt]);

  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  const formatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  return {
    remainingSeconds,
    formatted,
    isExpired: Boolean(expiresAt) && remainingSeconds <= 0,
    isUrgent: Boolean(expiresAt) && remainingSeconds > 0 && remainingSeconds <= 90,
  };
}
