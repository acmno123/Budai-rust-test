import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Cloud,
  Globe,
  HardDrive,
  Monitor,
  Play,
  RotateCcw,
  Smartphone,
  Sparkles,
  Sun,
  Tablet,
  X,
} from 'lucide-react';
import { CHANGELOG_ENTRIES } from '../game/changelogData';
import { useI18n } from '../i18n/I18nContext';
import { LANGUAGE_OPTIONS } from '../i18n/translations';
import { CloudUserSummary, PlatformMode, SaveSlotId, SaveSlotSummary, TimeOfDay } from '../types/game';
import { ChangelogModal } from './ChangelogModal';
import { SaveSlotsPanel } from './SaveSlotsPanel';

interface TitleScreenProps {
  platform: PlatformMode;
  timeOfDay: TimeOfDay;
  saveSlots: SaveSlotSummary[];
  cloudUser: CloudUserSummary | null;
  cloudSyncing: boolean;
  authError?: string | null;
  hasSeenUpdateLog?: boolean;
  onOpenUpdateLog?: () => void;
  onSelectPlatform: (mode: PlatformMode) => void;
  onSelectTimeOfDay: (tod: TimeOfDay) => void;
  onStart: () => void;
  onContinueSaved: () => void;
  onLoadSlot: (slotId: SaveSlotId) => void;
  onDeleteSlot: (slotId: SaveSlotId) => void;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  platform,
  timeOfDay,
  saveSlots,
  cloudUser,
  cloudSyncing,
  authError,
  hasSeenUpdateLog = true,
  onOpenUpdateLog,
  onSelectPlatform,
  onSelectTimeOfDay,
  onStart,
  onContinueSaved,
  onLoadSlot,
  onDeleteSlot,
  onSignInGoogle,
  onSignOutGoogle,
}) => {
  const { lang, setLang, t } = useI18n();
  const [showOlderLogs, setShowOlderLogs] = useState(false);
  const [showFullChangelog, setShowFullChangelog] = useState(false);
  const [showSaveManager, setShowSaveManager] = useState(false);
  const latestSave = saveSlots[0] ?? null;

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between bg-gradient-to-br from-[#0a0616]/94 via-[#180c29]/72 to-[#ff2e93]/18 p-5 sm:p-8 md:p-12 overflow-y-auto">
      <div aria-hidden="true" className="budai-title-glow" />
      {/* Top Bar: Location Banner + Language & Time-of-Day Switchers */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs sm:text-sm font-medium tracking-wider text-amber-400 max-w-2xl">
          {t('title.locationBanner')}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label={t('common.language')}
            className="flex items-center gap-1 bg-[#090f1b]/95 border border-white/15 p-1 rounded-lg"
          >
            <Globe className="w-3.5 h-3.5 text-sky-400 ml-1.5 mr-0.5 shrink-0" />
            {LANGUAGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-lang-option={opt.id}
                onClick={() => setLang(opt.id)}
                className={`px-2 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  lang === opt.id
                    ? 'bg-sky-400 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-[#090f1b]/95 border border-white/15 p-1 rounded-lg">
            {(['sunset', 'noon', 'night'] as TimeOfDay[]).map((tod) => (
              <button
                key={tod}
                type="button"
                onClick={() => onSelectTimeOfDay(tod)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  timeOfDay === tod
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {t(`title.tod.${tod}`)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content Split: Left Title & Launch Controls + Right Update Changelog */}
      <div className="my-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 py-4">
        <div className="max-w-2xl flex flex-col gap-5">
          {/* Bespoke GTA-inspired Inline SVG Title Lockup */}
          <div>
            <svg
              viewBox="0 0 680 148"
              className="w-full max-w-[540px] h-auto drop-shadow-[0_10px_28px_rgba(255,46,147,0.42)]"
              aria-label="布袋風雲 BUDAI COAST VI"
            >
              <defs>
                <linearGradient id="gta6Vice" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#ffd166" />
                  <stop offset="48%" stopColor="#ff7b54" />
                  <stop offset="100%" stopColor="#ff2e93" />
                </linearGradient>
                <linearGradient id="gta6Water" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#00f0ff" />
                  <stop offset="100%" stopColor="#ff2e93" />
                </linearGradient>
              </defs>
              <text
                x="390"
                y="124"
                fill="url(#gta6Vice)"
                opacity="0.28"
                style={{
                  fontFamily: '"Chakra Petch", sans-serif',
                  fontWeight: 900,
                  fontSize: '132px',
                  fontStyle: 'italic',
                }}
              >
                {"VI"}
              </text>
              <text
                x="4"
                y="78"
                fill="#ffffff"
                stroke="#0c0618"
                strokeWidth="9"
                paintOrder="stroke"
                style={{
                  fontFamily: '"Noto Sans TC", sans-serif',
                  fontWeight: 900,
                  fontSize: lang === 'en' ? '56px' : '68px',
                  letterSpacing: lang === 'en' ? '3px' : '5px',
                }}
              >
                {lang === 'en' ? 'BUDAI COAST' : '布袋風雲'}
              </text>
              <text
                x="8"
                y="126"
                fill="url(#gta6Water)"
                stroke="#0c0618"
                strokeWidth="6"
                paintOrder="stroke"
                style={{
                  fontFamily: '"Chakra Petch", sans-serif',
                  fontWeight: 800,
                  fontSize: lang === 'en' ? '26px' : '30px',
                  letterSpacing: '3px',
                  fontStyle: 'italic',
                }}
              >
                {t('title.svgSubtitle')}
              </text>
            </svg>
            <p className="text-sm sm:text-base text-slate-200 mt-3 max-w-xl leading-relaxed">
              {t('title.desc')}
            </p>
          </div>

          {/* 3-Tier Graphics Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl">
            <button
              type="button"
              onClick={() => onSelectPlatform('desktop')}
              className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                platform === 'desktop'
                  ? 'gta6-glass border-[#ff2e93] shadow-[0_0_28px_rgba(255,46,147,0.32)]'
                  : 'bg-[#090f1b]/92 border-white/12 hover:border-white/30'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-bold text-sm text-white">
                  <Monitor className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{t('title.platform.desktop')}</span>
                </span>
                {platform === 'desktop' && (
                  <span className="text-[11px] font-bold text-amber-400 shrink-0">
                    {t('title.platform.desktopBadge')}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 mt-1.5 leading-snug">
                {t('title.platform.desktopDesc')}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onSelectPlatform('tablet')}
              className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                platform === 'tablet'
                  ? 'gta6-glass border-[#00f0ff] shadow-[0_0_28px_rgba(0,240,255,0.28)]'
                  : 'bg-[#090f1b]/92 border-white/12 hover:border-white/30'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-bold text-sm text-white">
                  <Tablet className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>{t('title.platform.tablet')}</span>
                </span>
                {platform === 'tablet' && (
                  <span className="text-[11px] font-bold text-sky-400 shrink-0">
                    {t('title.platform.selected')}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 mt-1.5 leading-snug">
                {t('title.platform.tabletDesc')}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onSelectPlatform('mobile')}
              className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                platform === 'mobile'
                  ? 'bg-[#0d1629] border-emerald-400 shadow-[0_0_24px_rgba(52,211,153,0.18)]'
                  : 'bg-[#090f1b]/92 border-white/12 hover:border-white/30'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-bold text-sm text-white">
                  <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{t('title.platform.mobile')}</span>
                </span>
                {platform === 'mobile' && (
                  <span className="text-[11px] font-bold text-emerald-400 shrink-0">
                    {t('title.platform.selected')}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 mt-1.5 leading-snug">
                {t('title.platform.mobileDesc')}
              </p>
            </button>
          </div>

          {/* Primary Start CTA */}
          <div className="flex flex-wrap items-center gap-2.5">
            {latestSave ? (
              <>
                <button
                  type="button"
                  data-continue="true"
                  onClick={onContinueSaved}
                  className="h-12 px-6 rounded-xl bg-gradient-to-r from-emerald-300 via-emerald-400 to-teal-400 hover:brightness-105 text-slate-950 font-black text-base tracking-wide flex items-center gap-2 shadow-[0_10px_28px_rgba(16,185,129,0.28)] cursor-pointer transition-transform active:scale-95"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>
                    {t('title.cta.continue')} ({t('title.cta.chapter')} {latestSave.storyChapter} · ${latestSave.cash.toLocaleString()})
                  </span>
                </button>

                <button
                  type="button"
                  data-start="true"
                  onClick={onStart}
                  className="h-12 px-5 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 hover:brightness-105 text-slate-950 font-black text-sm tracking-wide flex items-center gap-2 shadow-[0_8px_22px_rgba(245,158,11,0.25)] cursor-pointer transition-transform active:scale-95"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{t('title.cta.newGame')}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                data-start="true"
                onClick={onStart}
                className="h-12 px-8 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 hover:brightness-105 text-slate-950 font-black text-base tracking-wide flex items-center gap-2.5 shadow-[0_10px_28px_rgba(245,158,11,0.3)] cursor-pointer transition-transform active:scale-95"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>{t('title.cta.enter')}</span>
              </button>
            )}

            <button
              type="button"
              data-save-manager="true"
              onClick={() => setShowSaveManager(true)}
              className={`h-12 px-4 rounded-xl bg-[#090f1b]/95 hover:bg-slate-800 border text-sm font-bold flex items-center gap-2 cursor-pointer ${
                cloudUser
                  ? 'border-sky-400/50 text-sky-200'
                  : 'border-white/15 text-slate-200'
              }`}
            >
              {cloudUser ? (
                <Cloud className="w-4 h-4 text-sky-400" />
              ) : (
                <HardDrive className="w-4 h-4 text-emerald-400" />
              )}
              <span>
                {cloudUser
                  ? `${t('title.cta.cloudSave')} (${saveSlots.length})`
                  : saveSlots.length > 0
                    ? `${t('title.cta.localSave')} (${saveSlots.length})`
                    : t('title.cta.saveManager')}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                onSelectTimeOfDay(
                  timeOfDay === 'sunset' ? 'noon' : timeOfDay === 'noon' ? 'night' : 'sunset'
                )
              }
              className="h-12 px-4 rounded-xl bg-[#090f1b]/95 hover:bg-slate-800 border border-white/15 text-slate-200 text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sun className="w-4 h-4 text-amber-400" />
              <span>{t('title.cta.cycleSky')}</span>
            </button>

            <button
              type="button"
              data-open-update-log="true"
              onClick={() => (onOpenUpdateLog ? onOpenUpdateLog() : setShowFullChangelog(true))}
              className={`h-12 px-4 rounded-xl bg-[#090f1b]/95 hover:bg-slate-800 border text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                hasSeenUpdateLog
                  ? 'border-white/15 text-slate-200'
                  : 'border-amber-400/55 text-amber-300'
              }`}
            >
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>{hasSeenUpdateLog ? t('title.cta.updateLogSeen') : t('title.cta.updateLogNew')}</span>
            </button>
          </div>
        </div>

        {/* Update Changelog Panel */}
        <aside className="w-full lg:w-[376px] shrink-0 rounded-2xl border border-amber-400/30 bg-[#090f1b]/95 p-4 shadow-2xl text-slate-100">
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-black tracking-wide text-white font-display">
                {t('title.changelog.title')}
              </h2>
            </div>
            <span className="text-[11px] font-bold font-mono-num text-amber-300">
              {CHANGELOG_ENTRIES[0].version}
            </span>
          </div>

          <div className="mt-3 space-y-3 max-h-[260px] lg:max-h-[340px] overflow-y-auto pr-1">
            {(showOlderLogs ? CHANGELOG_ENTRIES : [CHANGELOG_ENTRIES[0]]).map((entry) => (
              <div key={entry.version} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-amber-300">{entry.version}</span>
                  <span className="text-[11px] font-mono-num text-slate-400">{entry.date}</span>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-200 leading-relaxed">
                  {entry.items.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-xs bg-amber-400" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => setShowOlderLogs((v) => !v)}
              className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#0d1526] py-1.5 text-[11px] font-semibold text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              {showOlderLogs ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>{t('title.changelog.collapse')}</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>{t('title.changelog.expand')}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => (onOpenUpdateLog ? onOpenUpdateLog() : setShowFullChangelog(true))}
              className="px-3 rounded-lg border border-amber-400/35 bg-amber-500/12 py-1.5 text-[11px] font-bold text-amber-300 hover:bg-amber-500/20 cursor-pointer shrink-0 whitespace-nowrap"
            >
              {t('title.changelog.full')}
            </button>
          </div>
        </aside>
      </div>

      {/* Single Flat Control-Hint Line */}
      <div className="text-xs text-slate-300 tracking-wide">
        {platform === 'desktop' ? t('title.controls.desktop') : t('title.controls.mobile')}
      </div>

      {/* Save Slots & Google Cloud Sync Modal */}
      {showSaveManager && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060911]/90 p-4">
          <div className="w-full max-w-lg bg-[#0c1424] border border-white/15 rounded-2xl p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
              <div>
                <div className="text-[11px] font-bold tracking-wider text-amber-400 uppercase">
                  {t('title.saveModal.kicker')}
                </div>
                <h2 className="text-lg font-black text-white mt-0.5">{t('title.saveModal.title')}</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSaveManager(false)}
                aria-label={t('title.saveModal.close')}
                className="h-9 w-9 rounded-lg bg-[#070b13] hover:bg-slate-800 border border-white/15 text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <SaveSlotsPanel
              mode="title"
              saveSlots={saveSlots}
              cloudUser={cloudUser}
              cloudSyncing={cloudSyncing}
              authError={authError}
              onLoadSlot={(slotId) => {
                setShowSaveManager(false);
                onLoadSlot(slotId);
              }}
              onDeleteSlot={onDeleteSlot}
              onSignInGoogle={onSignInGoogle}
              onSignOutGoogle={onSignOutGoogle}
            />
          </div>
        </div>
      )}
      {showFullChangelog && (
        <ChangelogModal onClose={() => setShowFullChangelog(false)} />
      )}
    </div>
  );
};
