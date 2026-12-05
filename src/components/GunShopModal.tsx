import React, { useState } from 'react';
import { Check, Crosshair, Shield, ShoppingBag, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  GUN_SHOP_ARMOR_GAIN,
  GUN_SHOP_ARMOR_PRICE,
  WEAPON_CATALOG,
} from '../game/gtaSystems';
import { WeaponId, WeaponInventoryState } from '../types/game';

interface GunShopModalProps {
  cash: number;
  armor: number;
  weapons: WeaponInventoryState;
  onBuyWeapon: (weaponId: Exclude<WeaponId, 'none'>) => { ok: boolean; message: string };
  onBuyAmmo: (weaponId: Exclude<WeaponId, 'none'>) => { ok: boolean; message: string };
  onBuyArmor: () => { ok: boolean; message: string };
  onEquipWeapon: (weaponId: WeaponId) => void;
  onClose: () => void;
}

const WEAPON_ORDER: Array<Exclude<WeaponId, 'none'>> = ['pistol', 'shotgun', 'smg'];

export const GunShopModal: React.FC<GunShopModalProps> = ({
  cash,
  armor,
  weapons,
  onBuyWeapon,
  onBuyAmmo,
  onBuyArmor,
  onEquipWeapon,
  onClose,
}) => {
  const { t } = useI18n();
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const handleAction = (res: { ok: boolean; message: string }) => {
    setStatusNotice(res.message);
  };

  const armorFull = armor >= 100;
  const canAffordArmor = cash >= GUN_SHOP_ARMOR_PRICE;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#050810]/88 p-3 sm:p-5 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gunshop-title"
    >
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-[#070b13] border border-orange-400/40 rounded-2xl shadow-2xl p-4 sm:p-6 text-slate-100">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-orange-500/15 border border-orange-400/45 flex items-center justify-center shrink-0">
              <Crosshair className="w-5 h-5 text-orange-400" />
            </div>
            <div>
              <div className="text-[11px] font-bold tracking-widest text-orange-400 uppercase">
                {t('gunshop.kicker')}
              </div>
              <h2 id="gunshop-title" className="text-xl sm:text-2xl font-black text-white">
                {t('gunshop.title')}
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                {t('gunshop.hint')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="bg-[#0b111c] border border-sky-400/35 rounded-xl px-3 py-2 text-right">
              <div className="text-[10px] text-slate-400">{t('gunshop.armor')}</div>
              <div className="text-base sm:text-lg font-black text-sky-300 font-mono-num tabular-nums">
                {Math.round(armor)}%
              </div>
            </div>
            <div className="bg-[#0b111c] border border-emerald-400/35 rounded-xl px-3.5 py-2 text-right">
              <div className="text-[10px] text-slate-400">{t('gunshop.cash')}</div>
              <div className="text-lg sm:text-xl font-black text-emerald-400 font-mono-num tabular-nums">
                ${cash.toLocaleString()}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('common.close')}
              className="w-10 h-10 rounded-xl bg-[#0b111c] hover:bg-slate-800 border border-white/15 flex items-center justify-center text-slate-200 cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {statusNotice && (
          <div className="mt-3 px-3.5 py-2 rounded-lg bg-orange-500/15 border border-orange-400/40 text-orange-200 text-xs font-bold">
            {statusNotice}
          </div>
        )}

        {/* Armor & Holster Strip */}
        <section className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 bg-[#090f1b] border border-sky-400/30 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-400/40 flex items-center justify-center shrink-0">
                <Shield className="w-5 h-5 text-sky-300" />
              </div>
              <div>
                <div className="text-sm font-black text-white">
                  {t('gunshop.armorTitle')} (+{GUN_SHOP_ARMOR_GAIN} {t('gunshop.armorGain')})
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {t('gunshop.armorDesc')}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={armorFull || !canAffordArmor}
              onClick={() => handleAction(onBuyArmor())}
              className={`h-10 px-4 rounded-lg text-xs font-black shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                armorFull
                  ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300'
                  : canAffordArmor
                    ? 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                    : 'bg-slate-800 border border-white/10 text-slate-500'
              }`}
            >
              {armorFull ? t('gunshop.armorFull') : `${t('gunshop.buyArmor')} · $${GUN_SHOP_ARMOR_PRICE}`}
            </button>
          </div>

          <div className="bg-[#090f1b] border border-white/12 rounded-xl p-4 flex flex-col justify-between gap-2">
            <div className="text-xs font-bold text-slate-300">{t('gunshop.holsterLabel')}</div>
            <button
              type="button"
              onClick={() => {
                onEquipWeapon('none');
                setStatusNotice(t('gunshop.holsterNotice'));
              }}
              className={`h-10 px-3 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                weapons.activeWeapon === 'none'
                  ? 'bg-slate-700 border-amber-400 text-amber-200'
                  : 'bg-[#070b13] hover:bg-slate-800 border-white/15 text-slate-200'
              }`}
            >
              {weapons.activeWeapon === 'none' ? t('gunshop.holstered') : t('gunshop.holsterAction')}
            </button>
          </div>
        </section>

        {/* Firearms Catalog */}
        <section className="mt-5">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-300 uppercase mb-3">
            <ShoppingBag className="w-4 h-4 text-orange-400" />
            <span>{t('gunshop.catalogTitle')}</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {WEAPON_ORDER.map((wId, index) => {
              const spec = WEAPON_CATALOG[wId];
              const owned = weapons.ownedWeapons.includes(wId);
              const equipped = weapons.activeWeapon === wId;
              const currentAmmo = weapons.ammo[wId] ?? 0;
              const ammoFull = currentAmmo >= spec.maxAmmo;
              const canBuyWeapon = cash >= spec.price;
              const canBuyAmmo = cash >= spec.ammoPackPrice;
              const hotkey = index + 2;

              return (
                <div
                  key={wId}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-3.5 ${
                    equipped
                      ? 'bg-[#121d2f] border-orange-400 shadow-lg'
                      : 'bg-[#0e1624] border-white/12'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-mono-num font-bold text-orange-300">
                          {t('gunshop.hotkey')} {hotkey}
                        </div>
                        <h3 className="text-base font-black text-white mt-0.5">{spec.name}</h3>
                      </div>
                      {equipped ? (
                        <span className="px-2 py-0.5 rounded bg-orange-500/20 border border-orange-400/50 text-[10px] font-bold text-orange-200 inline-flex items-center gap-1 shrink-0">
                          <Check className="w-3 h-3" />
                          <span>{t('gunshop.equipped')}</span>
                        </span>
                      ) : owned ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-[10px] font-bold text-emerald-300 shrink-0">
                          {t('gunshop.owned')}
                        </span>
                      ) : (
                        <span className="text-sm font-mono-num tabular-nums font-black text-emerald-400 shrink-0">
                          ${spec.price}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">{spec.subtitle}</p>

                    <div className="mt-3 grid grid-cols-2 gap-1.5 text-[11px] font-mono-num tabular-nums">
                      <div className="bg-[#070b13] border border-white/8 rounded-lg px-2.5 py-1.5">
                        <span className="text-slate-400">{t('gunshop.damage')}</span>
                        <div className="font-bold text-white">
                          {spec.damage}
                          {spec.pellets > 1 ? ` × ${spec.pellets}` : ''}
                        </div>
                      </div>
                      <div className="bg-[#070b13] border border-white/8 rounded-lg px-2.5 py-1.5">
                        <span className="text-slate-400">{t('gunshop.range')}</span>
                        <div className="font-bold text-white">{spec.rangeMeters}m</div>
                      </div>
                      <div className="col-span-2 bg-[#070b13] border border-white/8 rounded-lg px-2.5 py-1.5 flex items-center justify-between">
                        <span className="text-slate-400">{t('gunshop.ammo')}</span>
                        <span className="font-bold text-amber-300">
                          {owned ? `${currentAmmo} / ${spec.maxAmmo}` : `${t('gunshop.includedAmmo')} ${spec.initialAmmo}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      disabled={!owned && !canBuyWeapon}
                      onClick={() => handleAction(onBuyWeapon(wId))}
                      className={`w-full h-10 rounded-lg text-xs font-black transition-colors cursor-pointer disabled:cursor-not-allowed ${
                        equipped
                          ? 'bg-orange-500/20 border border-orange-400 text-orange-200'
                          : owned
                            ? 'bg-slate-700 hover:bg-slate-600 text-white'
                            : canBuyWeapon
                              ? 'bg-orange-400 hover:bg-orange-300 text-slate-950'
                              : 'bg-slate-800 border border-white/10 text-slate-500'
                      }`}
                    >
                      {equipped
                        ? t('gunshop.currentlyEquipped')
                        : owned
                          ? t('gunshop.switchWeapon')
                          : `${t('gunshop.buyWeapon')} · $${spec.price.toLocaleString()}`}
                    </button>

                    {owned && (
                      <button
                        type="button"
                        disabled={ammoFull || !canBuyAmmo}
                        onClick={() => handleAction(onBuyAmmo(wId))}
                        className={`w-full h-9 rounded-lg border text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed ${
                          ammoFull
                            ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
                            : canBuyAmmo
                              ? 'bg-[#070b13] hover:bg-slate-800 border-amber-400/45 text-amber-200'
                              : 'bg-[#070b13] border-white/10 text-slate-500'
                        }`}
                      >
                        {ammoFull
                          ? t('gunshop.ammoFull')
                          : `${t('gunshop.buyAmmo')} +${spec.ammoPackCount} · $${spec.ammoPackPrice}`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Footer */}
        <div className="mt-6 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-400">
            {t('gunshop.footerHint')}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-sm font-bold text-white cursor-pointer transition-colors"
          >
            {t('gunshop.leave')}
          </button>
        </div>
      </div>
    </div>
  );
};
