import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  Box,
  Clock,
  Compass,
  Cpu,
  FileUp,
  Layers,
  Pause,
  Play,
  PlusCircle,
  Sparkles,
  SunMedium,
  Trash2,
  X,
} from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useI18n } from '../i18n/I18nContext';
import {
  AaaPrefabCatalogItem,
  AaaQualityPreset,
  AaaStreamingStats,
  FrameTimeSample,
  LoadedCustomModelSummary,
  PerfMetricsSnapshot,
} from '../types/game';

interface AaaShowcaseDockProps {
  stats: AaaStreamingStats;
  perfMetrics: PerfMetricsSnapshot;
  bloomEnabled: boolean;
  worldHour: number;
  autoTimeCycle: boolean;
  timeCycleSpeed: number;
  timePhaseLabel: string;
  catalog: AaaPrefabCatalogItem[];
  customModels: LoadedCustomModelSummary[];
  onSetQuality: (preset: AaaQualityPreset) => void;
  onToggleBloom: () => void;
  onToggleSsao: () => void;
  onOptimizeMaterials: () => void;
  onToggleAutoTimeCycle: () => void;
  onSetTimeCycleSpeed: (speed: number) => void;
  onSetWorldHour: (hour: number) => void;
  onTeleportShowcase: (prefabId: string) => void;
  onSpawnNear: (prefabId: string) => void;
  onClearSpawned: () => void;
  onLoadGlbFile: (file: File) => Promise<LoadedCustomModelSummary | void>;
  onCycleCustomAnim: (id: string) => void;
  onTeleportCustom: (id: string) => void;
  onRemoveCustom: (id: string) => void;
  onClose: () => void;
}

type DockTab = 'render' | 'landmarks' | 'import';

function formatHourClock(hourFloat: number): string {
  const norm = ((hourFloat % 24) + 24) % 24;
  const h = Math.floor(norm) % 24;
  const m = Math.floor((norm - Math.floor(norm)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const AaaShowcaseDock: React.FC<AaaShowcaseDockProps> = ({
  stats,
  perfMetrics,
  bloomEnabled,
  worldHour,
  autoTimeCycle,
  timeCycleSpeed,
  timePhaseLabel,
  catalog,
  customModels,
  onSetQuality,
  onToggleBloom,
  onToggleSsao,
  onOptimizeMaterials,
  onToggleAutoTimeCycle,
  onSetTimeCycleSpeed,
  onSetWorldHour,
  onTeleportShowcase,
  onSpawnNear,
  onClearSpawned,
  onLoadGlbFile,
  onCycleCustomAnim,
  onTeleportCustom,
  onRemoveCustom,
  onClose,
}) => {
  const { t } = useI18n();
  const [tab, setTab] = useState<DockTab>('render');
  const [loadingFile, setLoadingFile] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [chartFrozen, setChartFrozen] = useState(false);
  const [frozenHistory, setFrozenHistory] = useState<FrameTimeSample[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeHistory = chartFrozen ? frozenHistory : perfMetrics.frameHistory;

  const { peakFrameMs, yAxisMax, dipCount } = useMemo(() => {
    if (activeHistory.length === 0) {
      return { peakFrameMs: 16.7, yAxisMax: 40, dipCount: 0 };
    }
    let peak = 0;
    let dips = 0;
    for (let i = 0; i < activeHistory.length; i++) {
      const f = activeHistory[i].frameMs;
      if (f > peak) peak = f;
      if (f > 16.67) dips++;
    }
    const maxDomain = Math.min(120, Math.max(40, Math.ceil((peak + 6) / 10) * 10));
    return {
      peakFrameMs: Number(peak.toFixed(1)),
      yAxisMax: maxDomain,
      dipCount: dips,
    };
  }, [activeHistory]);

  const toggleFreezeChart = () => {
    if (!chartFrozen) {
      setFrozenHistory(perfMetrics.frameHistory);
      setChartFrozen(true);
    } else {
      setChartFrozen(false);
    }
  };

  const handleFiles = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (!/\.(glb|gltf)$/i.test(file.name)) {
      setLoadError('請選擇 .glb 或 .gltf 格式的 3D 模型檔案');
      return;
    }
    setLoadError(null);
    setLoadingFile(true);
    try {
      await onLoadGlbFile(file);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : '模型載入失敗');
    } finally {
      setLoadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div
      className="fixed bottom-20 right-4 z-40 w-[400px] max-w-[94vw] rounded-2xl border border-cyan-400/35 bg-[#070b13] shadow-2xl overflow-hidden text-slate-100 pointer-events-auto"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 bg-[#090f1b]">
        <div className="flex items-center gap-2">
          <Box className="w-4 h-4 text-cyan-400" />
          <span className="text-xs font-black tracking-wide text-white font-display">
            {t('aaa.title')}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          title={`${t('common.close')} (U / Esc)`}
          className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 flex items-center justify-center cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-1 p-1.5 border-b border-white/10 bg-[#050810]">
        <button
          type="button"
          onClick={() => setTab('render')}
          className={`h-8 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
            tab === 'render'
              ? 'bg-emerald-400 text-slate-950'
              : 'text-slate-300 hover:bg-white/5'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>{t('aaa.tabRender')}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('landmarks')}
          className={`h-8 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors tabular-nums ${
            tab === 'landmarks'
              ? 'bg-cyan-500 text-slate-950'
              : 'text-slate-300 hover:bg-white/5'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          <span>{t('aaa.tabLandmarks')} ({catalog.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('import')}
          className={`h-8 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors tabular-nums ${
            tab === 'import'
              ? 'bg-amber-400 text-slate-950'
              : 'text-slate-300 hover:bg-white/5'
          }`}
        >
          <FileUp className="w-3.5 h-3.5" />
          <span>{t('aaa.tabImport')} ({customModels.length})</span>
        </button>
      </div>

      {/* Body */}
      <div className="p-3 max-h-[440px] overflow-y-auto space-y-2.5">
        {tab === 'render' && (
          <>
            {/* Real-time Recharts Frame Time Graph */}
            <div className="rounded-xl border border-cyan-500/25 bg-[#050810] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Activity className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="text-[11px] font-black text-white truncate">
                    {t('aaa.frameGraph')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={toggleFreezeChart}
                  className={`h-6 px-2 rounded-md border text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0 ${
                    chartFrozen
                      ? 'border-amber-400/60 bg-amber-400/15 text-amber-200'
                      : 'border-white/15 bg-white/5 hover:bg-white/10 text-slate-300'
                  }`}
                >
                  {chartFrozen ? <Play className="w-2.5 h-2.5" /> : <Pause className="w-2.5 h-2.5" />}
                  <span>{chartFrozen ? t('aaa.resumeGraph') : t('aaa.freezeGraph')}</span>
                </button>
              </div>

              {/* Metrics strip */}
              <div className="grid grid-cols-4 gap-1.5 text-[10px] font-mono-num">
                <div className="rounded-lg bg-white/[0.03] border border-white/10 px-2 py-1">
                  <div className="text-slate-400 text-[9px]">AVG FPS</div>
                  <div className="text-emerald-300 font-bold">{perfMetrics.avgFps}</div>
                </div>
                <div className="rounded-lg bg-white/[0.03] border border-white/10 px-2 py-1">
                  <div className="text-slate-400 text-[9px]">1% LOW</div>
                  <div
                    className={`font-bold ${
                      perfMetrics.low1PercentFps < 30
                        ? 'text-rose-400'
                        : perfMetrics.low1PercentFps < 50
                          ? 'text-amber-300'
                          : 'text-cyan-300'
                    }`}
                  >
                    {perfMetrics.low1PercentFps}
                  </div>
                </div>
                <div className="rounded-lg bg-white/[0.03] border border-white/10 px-2 py-1">
                  <div className="text-slate-400 text-[9px]">P95 幀時</div>
                  <div className="text-slate-100 font-bold">{perfMetrics.p95FrameMs}ms</div>
                </div>
                <div className="rounded-lg bg-white/[0.03] border border-white/10 px-2 py-1">
                  <div className="text-slate-400 text-[9px]">峰值 / 掉幀</div>
                  <div
                    className={`font-bold ${
                      peakFrameMs > 33.3
                        ? 'text-rose-400'
                        : peakFrameMs > 16.67
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                    }`}
                  >
                    {peakFrameMs}ms · {dipCount}
                  </div>
                </div>
              </div>

              {/* Recharts Graph */}
              <div className="w-full h-[142px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={activeHistory}
                    margin={{ top: 6, right: 6, left: -24, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="frameTimeFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.38} />
                        <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="sampleIndex"
                      tick={false}
                      axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, yAxisMax]}
                      tick={{ fill: '#94a3b8', fontSize: 9 }}
                      axisLine={false}
                      tickLine={false}
                      width={42}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'rgba(8, 13, 22, 0.96)',
                        border: '1px solid rgba(34, 211, 238, 0.35)',
                        borderRadius: '8px',
                        fontSize: '10px',
                        padding: '6px 8px',
                      }}
                      labelFormatter={(label) => `樣本 #${label}`}
                      formatter={(val: unknown, name: unknown) => {
                        const labelMap: Record<string, string> = {
                          frameMs: '總幀時間',
                          renderMs: 'GPU 渲染',
                          updateMs: '物理 / AI',
                        };
                        const key = String(name ?? '');
                        return [`${Number(val ?? 0).toFixed(2)} ms`, labelMap[key] ?? key];
                      }}
                    />
                    <ReferenceLine
                      y={16.67}
                      stroke="#10b981"
                      strokeDasharray="4 4"
                      strokeOpacity={0.75}
                    />
                    <ReferenceLine
                      y={33.33}
                      stroke="#f43f5e"
                      strokeDasharray="4 4"
                      strokeOpacity={0.75}
                    />
                    <Area
                      type="monotone"
                      dataKey="frameMs"
                      stroke="#22d3ee"
                      strokeWidth={1.8}
                      fill="url(#frameTimeFill)"
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="renderMs"
                      stroke="#34d399"
                      strokeWidth={1.25}
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="updateMs"
                      stroke="#f59e0b"
                      strokeWidth={1.25}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              <div className="flex items-center justify-between text-[9px] text-slate-400 font-mono-num px-0.5">
                <span className="flex items-center gap-2">
                  <span className="text-cyan-300">■ 總幀時</span>
                  <span className="text-emerald-300">━ 渲染 {perfMetrics.renderMs}ms</span>
                  <span className="text-amber-300">━ 更新 {perfMetrics.updateMs}ms</span>
                </span>
                <span>基準: 16.7ms(60) / 33.3ms(30)</span>
              </div>
            </div>

            {/* 24-Minute Automated Time-of-Day Cycle Control */}
            <div className="rounded-xl border border-amber-400/25 bg-[#050810] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span className="text-[11px] font-black text-white truncate">
                    {t('aaa.dayNightTitle')}
                  </span>
                </div>
                <span className="text-[10px] font-mono-num tabular-nums font-bold text-amber-300 shrink-0">
                  {formatHourClock(worldHour)} · {timePhaseLabel}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleAutoTimeCycle}
                  className={`h-7 px-2.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                    autoTimeCycle
                      ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                      : 'border-white/15 bg-white/5 text-slate-300'
                  }`}
                >
                  {autoTimeCycle ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  <span>{autoTimeCycle ? t('aaa.running') : t('aaa.paused')}</span>
                </button>
                {[
                  { speed: 1, label: '1x (24分)' },
                  { speed: 12, label: '12x 預覽' },
                  { speed: 60, label: '60x 縮時' },
                ].map((opt) => (
                  <button
                    key={opt.speed}
                    type="button"
                    onClick={() => onSetTimeCycleSpeed(opt.speed)}
                    className={`flex-1 h-7 rounded-lg border text-[10px] font-mono-num font-bold cursor-pointer ${
                      autoTimeCycle && Math.abs(timeCycleSpeed - opt.speed) < 0.05
                        ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                        : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={23.95}
                  step={0.05}
                  value={((worldHour % 24) + 24) % 24}
                  onChange={(e) => onSetWorldHour(Number(e.target.value))}
                  aria-label="遊戲時間手動微調"
                  className="flex-1 accent-amber-400 cursor-pointer h-1.5"
                />
                <span className="text-[9px] font-mono-num text-slate-400 w-14 text-right">
                  {((worldHour % 24) + 24) % 24 >= 10
                    ? (((worldHour % 24) + 24) % 24).toFixed(1)
                    : `0${(((worldHour % 24) + 24) % 24).toFixed(1)}`}
                  h
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'standard', title: '標準流暢', sub: '1024px · 420m' },
                  { id: 'high', title: 'AAA 高畫質', sub: 'FXAA · 680m' },
                  { id: 'ultra', title: '旗艦極致', sub: '4xMSAA · 900m' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSetQuality(opt.id)}
                  className={`rounded-xl border px-2 py-2 text-center cursor-pointer transition-colors ${
                    stats.preset === opt.id
                      ? 'border-emerald-400 bg-emerald-400/20 text-white'
                      : 'border-white/12 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                  }`}
                >
                  <div className="text-xs font-black">{opt.title}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5 font-mono-num">{opt.sub}</div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onToggleBloom}
                className={`h-9 rounded-xl border text-[11px] font-bold flex items-center justify-between px-2.5 cursor-pointer ${
                  bloomEnabled
                    ? 'border-amber-400/50 bg-amber-400/15 text-amber-200'
                    : 'border-white/15 bg-white/5 text-slate-300'
                }`}
              >
                <span className="flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>ACES Bloom</span>
                </span>
                <span>{bloomEnabled ? t('common.on') : t('common.off')}</span>
              </button>

              <button
                type="button"
                onClick={onToggleSsao}
                className={`h-9 rounded-xl border text-[11px] font-bold flex items-center justify-between px-2.5 cursor-pointer ${
                  stats.ssaoEnabled
                    ? 'border-cyan-400/50 bg-cyan-400/15 text-cyan-200'
                    : 'border-white/15 bg-white/5 text-slate-300'
                }`}
              >
                <span className="flex items-center gap-1">
                  <SunMedium className="w-3.5 h-3.5" />
                  <span>動態 SSAO</span>
                </span>
                <span>
                  {stats.ssaoTier === 'high'
                    ? '高品質'
                    : stats.ssaoTier === 'medium'
                      ? '中品質'
                      : stats.ssaoTier === 'low'
                        ? '節能低'
                        : '關閉'}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={onOptimizeMaterials}
              className="w-full h-9 rounded-xl border border-emerald-400/45 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-100 text-[11px] font-bold flex items-center justify-between px-3 cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-emerald-300" />
                <span>執行 WebGL2 紋理壓縮 (optimizeAaaMaterials)</span>
              </span>
              <span className="font-mono-num text-[10px] text-emerald-300">
                {stats.compressedCodec !== 'none'
                  ? `${stats.compressedCodec.toUpperCase()} · -${stats.vramSavedMb} MB`
                  : '立即壓縮'}
              </span>
            </button>

            <div className="rounded-xl border border-white/10 bg-[#050810] p-3 grid grid-cols-2 gap-y-2 gap-x-3 text-[11px] font-mono-num">
              <div>
                <div className="text-slate-400 text-[10px]">距離光影 LOD (動態 / 烘焙)</div>
                <div className="text-amber-300 font-bold">
                  動態 {stats.shadowDynamicCount} · 烘焙 {stats.shadowBakedCount}
                </div>
              </div>
              <div>
                <div className="text-slate-400 text-[10px]">WebGL2 紋理壓縮狀態</div>
                <div className="text-emerald-300 font-bold">
                  {stats.compressedCodec !== 'none'
                    ? `${stats.compressedCodec.toUpperCase()} (${stats.compressedTexturesCount}張)`
                    : '未壓縮 RGBA8'}
                </div>
              </div>
              <div>
                <div className="text-slate-400 text-[10px]">串流區塊 (240m²)</div>
                <div className="text-cyan-300 font-bold">
                  {stats.activeChunks} / {stats.totalChunks} 活躍
                </div>
              </div>
              <div>
                <div className="text-slate-400 text-[10px]">LOD 層級分佈</div>
                <div className="text-emerald-300 font-bold">
                  高精 {stats.lodHighCount} · 遠景 {stats.lodMidCount}
                </div>
              </div>
              <div>
                <div className="text-slate-400 text-[10px]">GPU 三角面繪製</div>
                <div className="text-amber-300 font-bold">
                  {stats.gpuTriangles.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-slate-400 text-[10px]">VRAM 幾何 / 貼圖</div>
                <div className="text-slate-200 font-bold">
                  {stats.gpuGeometries} / {stats.gpuTextures}
                </div>
              </div>
            </div>
          </>
        )}

        {tab === 'landmarks' && (
          <>
            <div className="flex items-center justify-between text-[11px] text-slate-300 px-0.5 tabular-nums">
              <span>{t('aaa.tabLandmarks')}: {stats.mountedProps}</span>
              <button
                type="button"
                onClick={onClearSpawned}
                className="text-[11px] text-rose-300 hover:text-rose-200 underline cursor-pointer"
              >
                {t('aaa.clearSpawned')}
              </button>
            </div>
            <div className="space-y-1.5">
              {catalog.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{item.name}</div>
                    <div className="text-[10px] text-slate-400 truncate">{item.subtitle}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onTeleportShowcase(item.id)}
                      className="h-7 px-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-sky-200 text-[11px] font-bold cursor-pointer"
                    >
                      {t('common.teleport')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSpawnNear(item.id)}
                      className="h-7 px-2 rounded-lg bg-amber-400/20 hover:bg-amber-400/35 border border-amber-400/40 text-amber-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <PlusCircle className="w-3 h-3" />
                      <span>{t('common.spawn')}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === 'import' && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept=".glb,.gltf"
              className="hidden"
              onChange={(e) => void handleFiles(e.target.files)}
            />
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                void handleFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`rounded-xl border-2 border-dashed px-4 py-4 text-center cursor-pointer transition-colors ${
                dragOver
                  ? 'border-amber-400 bg-amber-400/10'
                  : 'border-white/20 hover:border-cyan-400/60 bg-white/[0.02]'
              }`}
            >
              <FileUp className="w-6 h-6 text-amber-400 mx-auto mb-1.5" />
              <div className="text-xs font-bold text-white">
                {loadingFile ? t('aaa.parsingGlb') : t('aaa.dropGlb')}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">{t('aaa.glbHint')}</div>
            </div>

            {loadError && (
              <div className="rounded-lg border border-rose-500/45 bg-rose-950/50 px-3 py-2 text-[11px] text-rose-200">
                {loadError}
              </div>
            )}

            {customModels.length === 0 ? (
              <div className="text-[11px] text-slate-400 text-center py-2">
                {t('aaa.noCustomModels')}
              </div>
            ) : (
              <div className="space-y-1.5">
                {customModels.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{m.name}</div>
                      <div className="text-[10px] text-slate-400 font-mono-num tabular-nums">
                        {m.triangleCount.toLocaleString()} tris
                        {m.animationCount > 0 ? ` · ${m.activeClipName ?? ''}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {m.animationCount > 1 && (
                        <button
                          type="button"
                          onClick={() => onCycleCustomAnim(m.id)}
                          className="h-7 px-2 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold flex items-center gap-0.5 cursor-pointer"
                        >
                          <Play className="w-3 h-3" />
                          <span>{t('aaa.animBtn')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onTeleportCustom(m.id)}
                        className="h-7 px-2 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 text-[11px] font-bold cursor-pointer"
                      >
                        {t('common.go')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveCustom(m.id)}
                        className="h-7 w-7 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
