import React from 'react';
import {
  Camera,
  Crosshair,
  Flashlight,
  Hand,
  KeyRound,
  Radio,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { AppLanguage } from '../i18n/translations';
import { WEAPON_CATALOG } from '../game/gtaSystems';
import { PlayerToolId, RadioStationId, WeaponId, WeaponInventoryState } from '../types/game';

interface ActionWheelModalProps {
  activeTool: PlayerToolId;
  weapons: WeaponInventoryState;
  radioStation: RadioStationId;
  cash: number;
  health: number;
  onSelectTool: (tool: PlayerToolId) => void;
  onSelectWeapon: (weapon: WeaponId) => void;
  onSelectRadio: (station: RadioStationId) => void;
  onClose: () => void;
}

const TOOL_TEXT: Record<AppLanguage, Record<PlayerToolId, { title: string; desc: string }>> = {
  'zh-TW': {
    unarmed: { title: '徒手自由行動', desc: '標準靈活移動與駕駛狀態，不佔視野照明' },
    flashlight: { title: '戰術強光手電筒', desc: '開啟隨身 SpotLight 聚光照明，適合夜晚與建築室內探險' },
    camera: { title: '海岸風景相機', desc: '裝備後按 E 或點擊快門立即打卡攝影，每張獲得 +$350 賞金' },
    lockpick_kit: { title: '萬能撬鎖組', desc: '提升路邊停放車輛撬鎖成功區間與鋼絲耐力' },
    oyster_meal: { title: '鮮蚵能量便當 (-$80)', desc: '即時進食回復 +45 生命值（補血補給道具）' },
  },
  en: {
    unarmed: { title: 'Unarmed Free Roam', desc: 'Standard agile movement & driving without obstructing HUD' },
    flashlight: { title: 'Tactical Flashlight', desc: 'Projects SpotLight beam ahead for night & interior exploration' },
    camera: { title: 'Coastal Camera', desc: 'Press E or tap shutter to snap landmarks for +$350 bonus' },
    lockpick_kit: { title: 'Pro Lockpick Kit', desc: 'Expands tumbler sweet spot & pick durability when stealing cars' },
    oyster_meal: { title: 'Fresh Oyster Bento (-$80)', desc: 'Eat immediately to restore +45 HP' },
  },
  ja: {
    unarmed: { title: '素手・自由行動', desc: '視界を妨げない標準の軽快な移動・運転状態' },
    flashlight: { title: '戦術フラッシュライト', desc: '夜間や建物探索に便利な強力スポットライトを点灯' },
    camera: { title: '沿岸カメラ', desc: '装備して E キーまたはシャッターで撮影 (+$350 報酬)' },
    lockpick_kit: { title: '万能ピッキングキット', desc: '路上車両の解錠ゾーン拡大＆ピック耐久アップ' },
    oyster_meal: { title: '特製牡蠣弁当 (-$80)', desc: 'すぐに食べて体力 +45 HP 回復' },
  },
};

const TOOL_META: Array<{
  id: PlayerToolId;
  accent: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'unarmed', accent: 'border-slate-400/50 text-slate-200', icon: Hand },
  { id: 'flashlight', accent: 'border-amber-400/70 text-amber-300', icon: Flashlight },
  { id: 'camera', accent: 'border-sky-400/70 text-sky-300', icon: Camera },
  { id: 'lockpick_kit', accent: 'border-emerald-400/70 text-emerald-300', icon: KeyRound },
  { id: 'oyster_meal', accent: 'border-rose-400/70 text-rose-300', icon: UtensilsCrossed },
];

const RADIO_LIST: RadioStationId[] = ['auto', 'chill', 'synthwave', 'folk', 'hiphop', 'off'];

const WEAPON_LABELS: Record<AppLanguage, Record<WeaponId, string>> = {
  'zh-TW': { none: '徒手', pistol: '9mm 手槍', shotgun: '12G 霰彈槍', smg: 'MP9 衝鋒槍' },
  en: { none: 'Unarmed', pistol: '9mm Pistol', shotgun: '12G Shotgun', smg: 'MP9 SMG' },
  ja: { none: '素手', pistol: '9mm 拳銃', shotgun: '12G ショットガン', smg: 'MP9 サブマシンガン' },
};

const WEAPON_KEYS: Array<{ id: WeaponId; keyLabel: string }> = [
  { id: 'none', keyLabel: '1' },
  { id: 'pistol', keyLabel: '2' },
  { id: 'shotgun', keyLabel: '3' },
  { id: 'smg', keyLabel: '4' },
];

export const ActionWheelModal: React.FC<ActionWheelModalProps> = ({
  activeTool,
  weapons,
  radioStation,
  cash,
  health,
  onSelectTool,
  onSelectWeapon,
  onSelectRadio,
  onClose,
}) => {
  const { lang, t, formatRadio } = useI18n();
  const toolText = TOOL_TEXT[lang];
  const weaponNames = WEAPON_LABELS[lang];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#050810]/88 p-4 pointer-events-auto">
      <div className="w-full max-w-2xl bg-[#070b13] border border-rose-400/40 rounded-2xl p-5 shadow-2xl flex flex-col gap-5">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <div className="text-[11px] font-bold tracking-widest uppercase text-rose-400">
              {t('wheel.kicker')}
            </div>
            <h2 className="text-xl font-black text-white mt-0.5 font-display">
              {t('wheel.title')}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right text-xs font-mono-num tabular-nums">
              <div className="text-emerald-400 font-bold">${cash.toLocaleString()}</div>
              <div className="text-slate-400">HP {health}%</div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('common.close')}
              className="h-9 w-9 rounded-lg bg-[#0b111c] hover:bg-slate-800 border border-white/15 text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div>
          <div className="text-xs font-bold text-slate-400 mb-2">{t('wheel.toolsHeader')}</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {TOOL_META.map((item) => {
              const Icon = item.icon;
              const isSelected = activeTool === item.id;
              const copy = toolText[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectTool(item.id);
                    if (item.id !== 'oyster_meal') onClose();
                  }}
                  className={`text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-start gap-3 ${
                    isSelected
                      ? 'bg-[#121c2e] border-amber-400 shadow-lg'
                      : 'bg-[#090f1b] border-white/12 hover:border-white/30'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-lg bg-[#070b13] border flex items-center justify-center shrink-0 ${item.accent}`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white truncate">{copy.title}</span>
                      {isSelected && (
                        <span className="text-[10px] font-bold text-amber-400 shrink-0">{t('wheel.equippedBadge')}</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 leading-snug">{copy.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-white/10 pt-3">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-bold text-slate-300 flex items-center gap-1.5">
              <Crosshair className="w-3.5 h-3.5 text-orange-400" />
              <span>{t('wheel.weaponsHeader')}</span>
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {WEAPON_KEYS.map((slot) => {
              const owned = slot.id === 'none' || weapons.ownedWeapons.includes(slot.id);
              const active = weapons.activeWeapon === slot.id;
              const ammoCount = slot.id === 'none' ? null : weapons.ammo[slot.id];
              const maxAmmo = slot.id === 'none' ? null : WEAPON_CATALOG[slot.id].maxAmmo;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => {
                    onSelectWeapon(slot.id);
                    if (owned) onClose();
                  }}
                  className={`px-3 py-2 rounded-lg border text-left cursor-pointer transition-colors ${
                    active
                      ? 'bg-orange-500/20 border-orange-400 text-orange-200'
                      : owned
                        ? 'bg-[#090f1b] border-white/15 text-slate-200 hover:border-white/30'
                        : 'bg-[#090f1b]/60 border-white/8 text-slate-500 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-xs font-bold">
                    <span className="truncate">
                      [{slot.keyLabel}] {weaponNames[slot.id]}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono-num tabular-nums mt-0.5 text-slate-400">
                    {slot.id === 'none'
                      ? t('wheel.melee')
                      : owned
                        ? `${t('wheel.ammoCount')} ${ammoCount}/${maxAmmo}`
                        : t('wheel.unownedGunshop')}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-white/10 pt-3">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-bold text-slate-300 flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-rose-400" />
              <span>{t('wheel.radioHeader')}</span>
            </span>
            <span className="text-amber-300 font-bold">{formatRadio(radioStation)}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {RADIO_LIST.map((st) => {
              const active = radioStation === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => onSelectRadio(st)}
                  className={`px-3 py-2 rounded-lg border text-xs font-bold text-left truncate cursor-pointer transition-colors ${
                    active
                      ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                      : 'bg-[#090f1b] border-white/12 text-slate-300 hover:border-white/25'
                  }`}
                >
                  {formatRadio(st)}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
