import React, { useEffect, useState } from 'react';
import { History, Sparkles, X } from 'lucide-react';
import {
  CHANGELOG_ENTRIES,
  ChangelogCategory,
  LATEST_UPDATE_LOG_VERSION,
  UPDATE_LOG_METRICS,
} from '../game/changelogData';
import { AppLanguage } from '../i18n/translations';
import { useI18n } from '../i18n/I18nContext';

interface ChangelogModalProps {
  onClose: () => void;
}

const FILTER_OPTIONS_BY_LANG: Record<AppLanguage, Array<{ id: ChangelogCategory; label: string }>> = {
  'zh-TW': [
    { id: 'all', label: '全部版本' },
    { id: 'world', label: '1:1 嘉義縣版圖' },
    { id: 'engine', label: '物理與引擎' },
    { id: 'ai', label: '車流與行為 AI' },
    { id: 'dashboard', label: '儀表與介面' },
  ],
  en: [
    { id: 'all', label: 'All Releases' },
    { id: 'world', label: '1:1 Chiayi World' },
    { id: 'engine', label: 'Physics & Audio' },
    { id: 'ai', label: 'Traffic & AI' },
    { id: 'dashboard', label: 'HUD & Gauge' },
  ],
  ja: [
    { id: 'all', label: '全バージョン' },
    { id: 'world', label: '1:1 嘉義県マップ' },
    { id: 'engine', label: '物理＆エンジン' },
    { id: 'ai', label: '交通＆AI' },
    { id: 'dashboard', label: '計器＆UI' },
  ],
};

export const ChangelogModal: React.FC<ChangelogModalProps> = ({ onClose }) => {
  const { lang, t } = useI18n();
  const [filter, setFilter] = useState<ChangelogCategory>('all');
  const filterOptions = FILTER_OPTIONS_BY_LANG[lang];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const entries =
    filter === 'all'
      ? CHANGELOG_ENTRIES
      : CHANGELOG_ENTRIES.filter((entry) => entry.category === filter);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050810]/92 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="changelog-modal-title"
        className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-[#090f1b] border border-amber-400/35 rounded-2xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-white/10 bg-gradient-to-r from-[#080d18] via-[#0e1729] to-[#080d18]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center shrink-0">
                <History className="w-5 h-5 text-amber-400" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2
                    id="changelog-modal-title"
                    className="text-lg font-black text-white font-display tracking-wide truncate"
                  >
                    {t('changelog.title')}
                  </h2>
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black font-mono-num shrink-0">
                    {LATEST_UPDATE_LOG_VERSION}
                  </span>
                </div>
                <p className="text-xs text-slate-400 truncate mt-0.5">
                  {t('changelog.latest')} {CHANGELOG_ENTRIES[0].version}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t('updateLog.close')}
              className="h-9 w-9 rounded-lg bg-[#070b13] hover:bg-slate-800 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {UPDATE_LOG_METRICS.map((m) => (
              <div
                key={m.label}
                className="rounded-lg border border-white/10 bg-[#060a12]/90 px-2.5 py-1.5"
              >
                <div className="text-[10px] text-slate-400 font-bold">{m.label}</div>
                <div className={`text-xs font-black font-mono-num mt-0.5 ${m.accent}`}>{m.value}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="px-6 py-2.5 border-b border-white/10 flex items-center gap-1.5 flex-wrap bg-[#070b13]">
          {filterOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`h-8 px-3 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                filter === opt.id
                  ? 'bg-amber-400 border-amber-300 text-slate-950'
                  : 'bg-[#0b111c] border-white/12 text-slate-300 hover:text-white hover:border-white/25'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-3.5">
          {entries.map((entry, idx) => (
            <section
              key={entry.version}
              className={`rounded-xl border p-4 ${
                idx === 0
                  ? 'border-amber-400/40 bg-[#0b1322]'
                  : 'border-white/10 bg-[#060a12]'
              }`}
            >
              <div className="flex items-baseline justify-between gap-3 flex-wrap border-b border-white/8 pb-2">
                <h3 className="text-sm font-black text-amber-300 flex items-center gap-1.5">
                  {idx === 0 && <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                  <span>{entry.version}</span>
                </h3>
                <span className="text-[11px] text-slate-400 font-mono-num">{entry.date}</span>
              </div>
              <ul className="mt-2.5 space-y-1.5 text-xs text-slate-200 leading-relaxed">
                {entry.items.map((item, itemIdx) => (
                  <li key={itemIdx} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-xs bg-amber-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};
