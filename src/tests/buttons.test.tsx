import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  ContextualButton,
  FloatingActionButton,
  GhostButton,
  IconButton,
  PrimaryButton,
  SecondaryButton,
  SidebarButton,
  ToolbarButton,
} from '../components/buttons/Buttons';
import { Modal } from '../components/modals/Modal';
import { ShortcutsHelpModal } from '../components/modals/ShortcutsHelpModal';
import { SettingsView } from '../features/settings/SettingsView';
import { DEFAULT_SETTINGS } from '../database/db';
import App from '../App';

vi.mock('virtual:pwa-register', () => ({
  registerSW: vi.fn(),
}));

describe('Composants Boutons réutilisables HolyRead', () => {
  it('déclenche les handlers réels et respecte l’état disabled', () => {
    const onPrimary = vi.fn();
    const onDisabled = vi.fn();
    const onSidebar = vi.fn();

    render(
      <div>
        <PrimaryButton onClick={onPrimary}>Importer</PrimaryButton>
        <SecondaryButton disabled onClick={onDisabled}>
          Indisponible
        </SecondaryButton>
        <GhostButton onClick={onPrimary}>Tout voir</GhostButton>
        <ContextualButton onClick={onPrimary}>Surligner</ContextualButton>
        <IconButton label="Fermer" onClick={onPrimary}>
          <span>X</span>
        </IconButton>
        <FloatingActionButton onClick={onPrimary}>Action</FloatingActionButton>
        <SidebarButton icon={<span>B</span>} label="Bibliothèque" active count={4} onClick={onSidebar} />
        <ToolbarButton icon={<span>Z</span>} label="Zoom" onClick={onPrimary} />
      </div>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Importer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Indisponible' }));
    fireEvent.click(screen.getByRole('button', { name: 'Surligner' }));
    fireEvent.click(screen.getByRole('button', { name: /Bibliothèque/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Zoom' }));

    expect(onPrimary).toHaveBeenCalledTimes(3);
    expect(onDisabled).not.toHaveBeenCalled();
    expect(onSidebar).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Bibliothèque/ })).toHaveAttribute('aria-current', 'page');
  });
});

describe('Modales & Fiche mémo raccourcis clavier', () => {
  it('ouvre et ferme Modal via le bouton fermer et la touche Échap', () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Boîte de dialogue test">
        <p>Contenu test</p>
      </Modal>
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Contenu test')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Fermer la fenêtre' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('affiche les sections Globaux et Lecteur PDF dans ShortcutsHelpModal et navigue vers Personnaliser', () => {
    const onClose = vi.fn();
    const onOpenSettings = vi.fn();
    render(
      <ShortcutsHelpModal
        open
        onClose={onClose}
        shortcuts={{ ...DEFAULT_SETTINGS.shortcuts, rotate: 'Alt+R' }}
        onOpenSettingsShortcuts={onOpenSettings}
      />
    );

    expect(screen.getByText('Fiche mémo — Raccourcis clavier')).toBeInTheDocument();
    expect(screen.getByText('Raccourcis globaux')).toBeInTheDocument();
    expect(screen.getByText('Lecteur PDF & Annotations')).toBeInTheDocument();
    expect(screen.getByText('Ouvrir / Importer un PDF')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Personnaliser/ }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });
});

describe('Bascule de style visuel (Cahier Ligné <-> Tryhard Ink) et thème (Clair <-> Sombre)', () => {
  it('permet de basculer entre Cahier Ligné, Tryhard Ink et les modes clair/sombre sans erreur', async () => {
    const onUpdateSettings = vi.fn().mockResolvedValue(undefined);
    const noop = vi.fn().mockResolvedValue(undefined);

    render(
      <SettingsView
        settings={DEFAULT_SETTINGS}
        collectionsCount={1}
        tagsCount={2}
        onUpdateSettings={onUpdateSettings}
        onResetSettings={noop}
        onFullReset={noop}
        onNavigate={vi.fn()}
        onDataChanged={noop}
        onNotify={vi.fn()}
      />
    );

    const tryhardBtn = screen.getByRole('button', { name: /Tryhard Ink/i });
    fireEvent.click(tryhardBtn);
    expect(onUpdateSettings).toHaveBeenCalledWith(
      expect.objectContaining({ visualStyle: 'tryhard', paperPreset: 'tryhard' })
    );

    const paperBtn = screen.getByRole('button', { name: /Cahier Ligné/i });
    fireEvent.click(paperBtn);
    expect(onUpdateSettings).toHaveBeenCalledWith(
      expect.objectContaining({ visualStyle: 'paper', paperPreset: 'lined', theme: 'light' })
    );

    fireEvent.click(screen.getByRole('tab', { name: /Disposition & Boutons/i }));
    const themeSelect = screen.getByLabelText(/Thème clair \/ nocturne/i);
    fireEvent.change(themeSelect, { target: { value: 'dark' } });
    expect(onUpdateSettings).toHaveBeenCalledWith({ theme: 'dark' });
  });
});

describe('Montage complet de l’application HolyRead (App.tsx)', () => {
  it('monte App sans erreur et affiche le carnet d’accueil, les 5 intercalaires et les contrôles de fenêtre', async () => {
    render(<App />);
    expect(await screen.findByText('HolyRead')).toBeInTheDocument();
    expect(screen.getByText(/Lire • Noter • Apprendre/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Bibliothèque/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: /Ouvrir PDF/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Personnaliser$/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Intercalaires de navigation/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Réduire la fenêtre/i })).toBeInTheDocument();

    const notesNav = screen.getByRole('button', { name: /^Notes$/i });
    fireEvent.click(notesNav);
    expect(await screen.findByPlaceholderText(/Rechercher par mot-clé/i)).toBeInTheDocument();
  });
});
