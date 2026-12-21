'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Sparkles, Compass, Info } from 'lucide-react';
import { useTranslations } from 'next-intl';
import EliteActionBar from './EliteActionBar';

export type TownTabId = 'experiences' | 'discover' | 'info';

interface TownTabsProps {
  panels: Record<TownTabId, ReactNode>;
  defaultTabId?: TownTabId;
  town?: { title: string; slug: string };
}

export default function TownTabs({ panels, defaultTabId = 'discover', town }: TownTabsProps) {
  const t = useTranslations('TownTabs');
  const uid = useId();
  const tabs = [
    { id: 'discover', label: t('discover'), Icon: Compass },
    { id: 'experiences', label: t('experiences'), Icon: Sparkles },
    { id: 'info', label: t('practicalInfo'), Icon: Info },
  ] as const;
  const [activeTab, setActiveTab] = useState<TownTabId>(defaultTabId);
  useEffect(() => {
    const sync = () => {
      const value = new URLSearchParams(window.location.search).get('tab');
      setActiveTab(value === 'experiences' || value === 'info' || value === 'discover' ? value : defaultTabId);
    };
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, [defaultTabId, town?.slug]);
  const selectTab = (id: TownTabId) => {
    setActiveTab(id);
    const url = new URL(window.location.href);
    if (id === defaultTabId) url.searchParams.delete('tab');
    else url.searchParams.set('tab', id);
    window.history.replaceState(window.history.state, '', url);
  };
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const handleKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next: number;
    switch (event.key) {
      case 'ArrowRight': next = (index + 1) % tabs.length; break;
      case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break;
      case 'Home': next = 0; break;
      case 'End': next = tabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    refs.current[next]?.focus();
    selectTab(tabs[next].id);
  };

  return (
    <div className="w-full">
      {town && <EliteActionBar title={town.title} slug={town.slug} onExperiencesClick={() => {
        selectTab('experiences');
        requestAnimationFrame(() => {
          document.getElementById('town-exploration')?.scrollIntoView({ block: 'start' });
          refs.current[1]?.focus({ preventScroll: true });
        });
      }} />}
      <div id="town-exploration" className="nf-scroll-mt-nav" />
      <div className="sticky nf-sticky-below-nav z-40 mb-6 border-b border-border/70 bg-background/95 py-2 backdrop-blur-md sm:mb-8">
        <div role="tablist" aria-label={t('discover')} className="grid grid-cols-3 gap-1 rounded-2xl border border-border/80 bg-card/80 p-1 sm:flex sm:w-fit">
          {tabs.map(({ id, label, Icon }, index) => (
            <button key={id}
              ref={node => { refs.current[index] = node; }}
              id={uid + '-' + id}
              role="tab"
              type="button"
              aria-selected={activeTab === id}
              aria-controls={uid + '-panel-' + id}
              tabIndex={activeTab === id ? 0 : -1}
              onClick={() => selectTab(id)}
              onKeyDown={event => handleKey(event, index)}
              className={`relative flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-center text-xs font-medium leading-tight transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none sm:flex-row sm:gap-2 sm:px-5 sm:text-sm ${activeTab === id ? 'bg-primary/10 text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}>
              <Icon aria-hidden="true" className={`h-4 w-4 shrink-0 ${activeTab === id ? 'text-primary' : ''}`} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>
      {tabs.map(({ id }) => (
        <div key={id} id={uid + '-panel-' + id} role="tabpanel" aria-labelledby={uid + '-' + id}
          hidden={activeTab !== id} tabIndex={activeTab === id ? 0 : -1}
          className="min-w-0 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
          {activeTab === id ? panels[id] : null}
        </div>
      ))}
    </div>
  );
}
