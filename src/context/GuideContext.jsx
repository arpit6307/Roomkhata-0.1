import { createContext, useContext, useMemo, useState } from 'react';
import { ORDERED_GUIDES, SECTION_GUIDES } from '../data/sectionGuides.js';

const STORAGE_GUIDE_LANG_KEY = 'roomkhata_guide_lang_v1';

const GuideContext = createContext(null);

export function GuideProvider({ children, showAdminHub = false }) {
  const [activeGuideKey, setActiveGuideKey] = useState(null);
  const [viewMode, setViewMode] = useState('detail'); // 'detail' | 'index'
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_GUIDE_LANG_KEY);
      return saved === 'en' ? 'en' : 'hi';
    } catch {
      return 'hi';
    }
  });

  const setLang = (nextLang) => {
    const safe = nextLang === 'en' ? 'en' : 'hi';
    setLangState(safe);
    try {
      localStorage.setItem(STORAGE_GUIDE_LANG_KEY, safe);
    } catch {}
  };

  const availableGuides = useMemo(
    () => ORDERED_GUIDES.filter((g) => g.key !== 'admin_hub' || showAdminHub),
    [showAdminHub]
  );

  const openGuide = (guideKey) => {
    if (guideKey && SECTION_GUIDES[guideKey] && (guideKey !== 'admin_hub' || showAdminHub)) {
      setActiveGuideKey(guideKey);
      setViewMode('detail');
    } else {
      setActiveGuideKey(availableGuides[0]?.key || 'dashboard_overview');
      setViewMode('index');
    }
  };

  const openAllGuides = () => {
    setActiveGuideKey((cur) => cur || availableGuides[0]?.key || 'dashboard_overview');
    setViewMode('index');
  };

  const closeGuide = () => {
    setActiveGuideKey(null);
  };

  const value = useMemo(
    () => ({
      activeGuideKey,
      viewMode,
      setViewMode,
      lang,
      setLang,
      availableGuides,
      openGuide,
      openAllGuides,
      closeGuide,
    }),
    [activeGuideKey, viewMode, lang, availableGuides]
  );

  return <GuideContext.Provider value={value}>{children}</GuideContext.Provider>;
}

export function useGuide() {
  const ctx = useContext(GuideContext);
  if (!ctx) {
    return {
      activeGuideKey: null,
      viewMode: 'detail',
      setViewMode: () => {},
      lang: 'hi',
      setLang: () => {},
      availableGuides: ORDERED_GUIDES.filter((g) => g.key !== 'admin_hub'),
      openGuide: () => {},
      openAllGuides: () => {},
      closeGuide: () => {},
    };
  }
  return ctx;
}
