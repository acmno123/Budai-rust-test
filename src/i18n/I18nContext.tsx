import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DrivingSurfaceKind, RadioStationId, SaveSlotId, WeatherState } from '../types/game';
import { RADIO_STATION_LABELS } from '../game/audio';
import { SAVE_SLOT_LABELS } from '../game/saveSystem';
import { AppLanguage, TRANSLATIONS, TranslationKey } from './translations';

const LANG_STORAGE_KEY = 'budai_lang';

function detectInitialLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'zh-TW';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'zh-TW' || saved === 'en' || saved === 'ja') {
      return saved;
    }
    const nav = (window.navigator?.language || '').toLowerCase();
    if (nav.startsWith('ja')) return 'ja';
    if (nav.startsWith('en')) return 'en';
  } catch {
    // ignore storage read errors
  }
  return 'zh-TW';
}

interface I18nContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  t: (key: TranslationKey) => string;
  formatSurface: (surface: DrivingSurfaceKind, roadStyle?: boolean) => string;
  formatWeather: (weather: WeatherState, fallbackLabel?: string) => string;
  formatRadio: (station: RadioStationId) => string;
  formatSaveSlot: (slotId: SaveSlotId) => string;
  formatHero: (protagonist: 'ahhai' | 'xiaolan', full?: boolean) => string;
  formatCardinals: (deg: number) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

const RADIO_EN: Record<RadioStationId, string> = {
  auto: 'Auto Regional Track',
  chill: 'Chill Harbor Beats',
  synthwave: 'Synthwave Night Drive',
  folk: 'Coastal Folk Acoustic',
  hiphop: 'Salt Port Hip-Hop',
  off: 'Radio Off',
};

const RADIO_JA: Record<RadioStationId, string> = {
  auto: '自動エリアBGM',
  chill: 'チル港湾ビーツ',
  synthwave: 'シンセナイト',
  folk: '沿岸アコースティック',
  hiphop: '塩港ヒップホップ',
  off: 'ラジオオフ',
};

const SAVE_SLOT_EN: Record<SaveSlotId, string> = {
  autosave: 'Autosave',
  slot_1: 'Manual Slot 1',
  slot_2: 'Manual Slot 2',
};

const SAVE_SLOT_JA: Record<SaveSlotId, string> = {
  autosave: 'オートセーブ',
  slot_1: '手動スロット 1',
  slot_2: '手動スロット 2',
};

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(detectInitialLanguage);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang === 'zh-TW' ? 'zh-Hant' : lang;
      document.title =
        lang === 'en'
          ? 'Budai Coast | Chiayi 1:1 Open World'
          : lang === 'ja'
            ? '布袋風雲：塩海の大盗 | Budai Coast'
            : '布袋風雲：鹽海大盜 | Budai Coast';
    }
  }, [lang]);

  const t = useCallback(
    (key: TranslationKey): string => TRANSLATIONS[lang][key] ?? TRANSLATIONS['zh-TW'][key],
    [lang]
  );

  const formatSurface = useCallback(
    (surface: DrivingSurfaceKind, roadStyle = false): string => {
      if (roadStyle) {
        if (surface === 'sand') return t('surface.road.sand');
        if (surface === 'gravel') return t('surface.road.gravel');
        return t('surface.road.asphalt');
      }
      if (surface === 'sand') return t('surface.sand');
      if (surface === 'gravel') return t('surface.gravel');
      if (surface === 'water') return t('surface.water');
      return t('surface.asphalt');
    },
    [t]
  );

  const formatWeather = useCallback(
    (weather: WeatherState, fallbackLabel?: string): string => {
      if (weather === 'clear') return t('weather.clear');
      if (weather === 'overcast') return t('weather.overcast');
      if (weather === 'thunderstorm') return t('weather.thunderstorm');
      if (weather === 'haze') return t('weather.haze');
      return fallbackLabel ?? '';
    },
    [t]
  );

  const formatRadio = useCallback(
    (station: RadioStationId): string => {
      if (lang === 'en') return RADIO_EN[station] ?? RADIO_STATION_LABELS[station];
      if (lang === 'ja') return RADIO_JA[station] ?? RADIO_STATION_LABELS[station];
      return RADIO_STATION_LABELS[station];
    },
    [lang]
  );

  const formatSaveSlot = useCallback(
    (slotId: SaveSlotId): string => {
      if (lang === 'en') return SAVE_SLOT_EN[slotId] ?? SAVE_SLOT_LABELS[slotId];
      if (lang === 'ja') return SAVE_SLOT_JA[slotId] ?? SAVE_SLOT_LABELS[slotId];
      return SAVE_SLOT_LABELS[slotId];
    },
    [lang]
  );

  const formatHero = useCallback(
    (protagonist: 'ahhai' | 'xiaolan', full = false): string => {
      if (full) {
        return protagonist === 'ahhai' ? t('common.ahhaiFull') : t('common.xiaolanFull');
      }
      return protagonist === 'ahhai' ? t('common.ahhai') : t('common.xiaolan');
    },
    [t]
  );

  const formatCardinals = useCallback(
    (deg: number): string => {
      const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
      if (lang === 'en') {
        return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][idx];
      }
      if (lang === 'ja') {
        return ['北', '北東', '東', '南東', '南', '南西', '西', '北西'][idx];
      }
      return ['北', '東北', '東', '東南', '南', '西南', '西', '西北'][idx];
    },
    [lang]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      setLang,
      t,
      formatSurface,
      formatWeather,
      formatRadio,
      formatSaveSlot,
      formatHero,
      formatCardinals,
    }),
    [lang, setLang, t, formatSurface, formatWeather, formatRadio, formatSaveSlot, formatHero, formatCardinals]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return ctx;
}
