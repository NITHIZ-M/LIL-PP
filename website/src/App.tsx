import { lazy, Suspense, useEffect, useState } from 'react';
import { ScrollShowcase, type ThemePreference } from './components/ScrollShowcase';
import { ResearchSections } from './components/ResearchSections';

const ResearchModal = lazy(() =>
  import('./components/ResearchModal').then((m) => ({ default: m.ResearchModal }))
);

const THEME_STORAGE_KEY = 'sensory-steps-theme';

function readStoredTheme(): ThemePreference {
  try {
    const val = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // Ignore storage access restrictions (e.g. private browsing)
  }
  return 'system';
}

export function App() {
  const [jumpRequest, setJumpRequest] = useState<{
    componentId: string;
    nonce: number;
  } | null>(null);
  const [researchOpen, setResearchOpen] = useState(false);
  const [theme, setTheme] = useState<ThemePreference>(readStoredTheme);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', theme);
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }, [theme]);

  const handleCycleTheme = () => {
    setTheme((prev) => (prev === 'system' ? 'light' : prev === 'light' ? 'dark' : 'system'));
  };

  const handleInspectComponent = (componentId: string) => {
    setJumpRequest((prev) => ({
      componentId,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  };

  return (
    <main className="min-h-screen bg-[var(--bg-page)] text-[var(--text-main)]">
      <ScrollShowcase
        jumpRequest={jumpRequest}
        onOpenResearch={() => setResearchOpen(true)}
        paused={researchOpen}
        theme={theme}
        onCycleTheme={handleCycleTheme}
      />
      <ResearchSections
        onInspectComponent={handleInspectComponent}
        onOpenResearch={() => setResearchOpen(true)}
      />
      <Suspense fallback={null}>
        <ResearchModal open={researchOpen} onClose={() => setResearchOpen(false)} />
      </Suspense>
    </main>
  );
}

export default App;
