'use client';

import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PwaRegister() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  if (!deferredPrompt || dismissed) return null;

  const handleInstall = async () => {
    try {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
    } finally {
      setDeferredPrompt(null);
    }
  };

  return (
    <div className="no-print fixed bottom-20 left-4 right-4 z-40 mx-auto max-w-md rounded-2xl border border-orange-200 bg-white/95 p-3.5 shadow-gold backdrop-blur-md md:bottom-6 md:left-6 md:right-auto">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs">
          <Download className="h-4 w-4 shrink-0 text-brand-gold" />
          <span className="font-bold text-brand-ivory">
            أضف منصة عصائر الأمير إلى الشاشة الرئيسية للوصول السريع
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleInstall}
            className="rounded-full bg-brand-gold px-3.5 py-1.5 text-xs font-bold text-white hover:bg-brand-gold-dark"
          >
            تثبيت
          </button>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={() => setDismissed(true)}
            className="rounded-lg p-1 text-brand-muted hover:text-brand-ivory"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
