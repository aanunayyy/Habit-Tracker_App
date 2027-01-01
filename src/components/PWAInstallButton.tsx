import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isSafari, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Suppress entirely once running as an installed standalone app
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Install The Quiet Year app"
        className={
          compact
            ? 'mn-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer'
            : 'mn-btn-secondary w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-medium whitespace-nowrap cursor-pointer'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" strokeWidth={1.7} />
        <span>{compact ? 'Install' : 'Install app'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm bg-[#171717] border border-white/10 rounded-[26px] p-6 space-y-5 shadow-2xl mn-page-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-white tracking-tight">
                  Install The Quiet Year
                </h3>
                <p className="text-xs text-[#A0A0A0] mt-1">
                  Launch directly from your home screen or desktop.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#A0A0A0] hover:text-white hover:bg-[#1D1D1D] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" strokeWidth={1.7} />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-sm text-[#A0A0A0]">
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-white mt-0.5">01</span>
                  <span>
                    Open this page in <strong className="text-white">Safari</strong> and tap the{' '}
                    <span className="inline-flex items-center gap-1 text-white">
                      <Share className="w-3.5 h-3.5" strokeWidth={1.8} /> Share
                    </span>{' '}
                    button in the toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-white mt-0.5">02</span>
                  <span>
                    Scroll down and select <strong className="text-white">Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-white mt-0.5">03</span>
                  <span>
                    Tap <strong className="text-white">Add</strong> to install Quiet Year as a standalone app.
                  </span>
                </li>
              </ol>
            ) : isSafari ? (
              <ol className="space-y-3 text-sm text-[#A0A0A0]">
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-white mt-0.5">01</span>
                  <span>
                    In Safari&apos;s menu bar, choose <strong className="text-white">File</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-white mt-0.5">02</span>
                  <span>
                    Click <strong className="text-white">Add to Dock…</strong> to install as an app.
                  </span>
                </li>
              </ol>
            ) : (
              <div className="space-y-3 text-sm text-[#A0A0A0]">
                <p>
                  To install in <strong className="text-white">Chrome</strong> or{' '}
                  <strong className="text-white">Edge</strong>, open the browser menu (or click the
                  install icon in the address bar) and select{' '}
                  <strong className="text-white">Install The Quiet Year</strong>.
                </p>
                <p className="text-xs text-[#6F6F6F]">
                  Firefox desktop and some embedded preview frames do not expose direct install
                  prompts; open the app directly in Chrome, Edge, or Safari on HTTPS to install.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mn-btn-primary w-full py-2.5 text-xs font-semibold cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
