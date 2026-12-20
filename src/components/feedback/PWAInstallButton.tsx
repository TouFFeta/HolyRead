import React, { useState } from 'react';
import { Download, WifiOff, Share } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWA';
import { SecondaryButton, PrimaryButton } from '../buttons/Buttons';
import { Modal } from '../modals/Modal';

import { isTauriDesktop } from '../../services/desktop/tauriBridge';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  const isDesktopRuntime =
    isTauriDesktop() ||
    (typeof window !== 'undefined' && window.location.protocol === 'file:');

  if (isInstalled || isDesktopRuntime) return null;

  if (isInstallable) {
    return (
      <PrimaryButton
        onClick={install}
        icon={<Download className="h-4 w-4" />}
        className="text-xs px-3 py-1.5"
      >
        Installer l’app
      </PrimaryButton>
    );
  }

  return (
    <>
      <SecondaryButton
        onClick={() => setShowGuide(true)}
        icon={isIOS ? <Share className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
        className="text-xs px-3 py-1.5"
      >
        Installer (PWA)
      </SecondaryButton>
      <Modal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title="Installer HolyRead en application Windows / mobile"
        description="Utilisez HolyRead dans sa propre fenêtre hors ligne, comme un logiciel natif."
      >
        {isIOS ? (
          <ol className="space-y-2 text-sm text-[#152238] dark:text-[#EBF1FA]">
            <li>1. Touchez le bouton <strong>Partager</strong> dans la barre de Safari.</li>
            <li>2. Faites défiler puis sélectionnez <strong>Sur l’écran d’accueil</strong>.</li>
          </ol>
        ) : (
          <div className="space-y-3 text-sm text-[#68758A] dark:text-[#93A3BC]">
            <p>
              Dans <strong>Microsoft Edge</strong> ou <strong>Google Chrome</strong> sous Windows 11 :
            </p>
            <ol className="space-y-1.5 text-[#152238] dark:text-[#EBF1FA]">
              <li>1. Cliquez sur l’icône d’installation dans la barre d’adresse (à droite de l’URL).</li>
              <li>2. Ou ouvrez le menu du navigateur → <strong>Applications</strong> → <strong>Installer HolyRead</strong>.</li>
            </ol>
            <p className="text-xs">
              Note : dans l’aperçu intégré en iframe, l’installation directe est parfois bloquée par le navigateur ; ouvrez l’URL de l’application dans un onglet dédié pour installer le raccourci bureau.
            </p>
          </div>
        )}
      </Modal>
    </>
  );
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-xl border-2 border-[var(--hr-border)] bg-[var(--hr-note-yellow)] px-3 py-1 text-xs font-semibold text-[var(--hr-text)] shadow-[2px_2px_0px_var(--hr-shadow-color)]"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Hors ligne · Données locales</span>
    </div>
  );
};
