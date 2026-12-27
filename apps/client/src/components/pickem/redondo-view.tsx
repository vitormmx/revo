import {
  Check,
  CheckCircle2,
  Crown,
  Eye,
  Lock,
  RefreshCw,
  Shield,
  Sparkles,
  Trophy,
  Unlock,
  X
} from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { MatchRow, TeamLogo, UserAvatar } from './shared';
import {
  CHALLENGES,
  SLOT_LIMITS,
  type TPickemStateV2,
  type TPlayoffsStage,
  type TSlotKey,
  type TSwissStage
} from './types';

type TStageTab = 'stage1' | 'stage2' | 'stage3' | 'playoffs' | 'ranking';

const STAGE_TAB_LABELS: Record<
  'stage1' | 'stage2' | 'stage3' | 'playoffs',
  string
> = {
  stage1: '1ª FASE',
  stage2: '2ª FASE',
  stage3: '3ª FASE',
  playoffs: 'MATA-MATA'
};

type TRedondoViewProps = {
  data: TPickemStateV2 | null;
  ownUserId?: number;
  ownUserName?: string;
  ownAvatarUrl?: string | null;
  isAdmin: boolean;
  showAdmin: boolean;
  syncing: boolean;
  onSync: () => void;
  onUpdateData: (
    updater: (prev: TPickemStateV2 | null) => TPickemStateV2 | null
  ) => void;
  onFeedback: (msg: string | null) => void;
};

export const RedondoView = memo(
  ({
    data,
    ownUserId,
    ownUserName,
    ownAvatarUrl,
    isAdmin,
    showAdmin,
    syncing,
    onSync,
    onUpdateData,
    onFeedback
  }: TRedondoViewProps) => {
    const [stageId, setStageId] = useState<TStageTab>('stage3');
    const [activeSlot, setActiveSlot] = useState<TSlotKey>('threeZero');
    const [dragOverSlot, setDragOverSlot] = useState<TSlotKey | null>(null);
    const [showFinalPlacements, setShowFinalPlacements] = useState(false);
    const [saving, setSaving] = useState(false);
    const [inspectedUserId, setInspectedUserId] = useState<string | null>(null);
    const [showChallenges, setShowChallenges] = useState(false);

    const [draftSwiss, setDraftSwiss] = useState<{
      threeZero: string[];
      advancing: string[];
      zeroThree: string[];
    }>({ threeZero: [], advancing: [], zeroThree: [] });

    useEffect(() => {
      if (!data || !ownUserId) return;
      if (stageId === 'playoffs' || stageId === 'ranking') return;
      const myPick = data.picks[String(ownUserId)]?.stages?.[stageId];
      setDraftSwiss({
        threeZero: myPick?.threeZero || [],
        advancing: myPick?.advancing || [],
        zeroThree: myPick?.zeroThree || []
      });
    }, [data, ownUserId, stageId]);

    const currentStage =
      stageId !== 'ranking' ? data?.stages?.[stageId] : undefined;

    const assignTeamToSlot = useCallback(
      (teamId: string, targetSlot: TSlotKey) => {
        if (!currentStage || currentStage.locked) return;
        onFeedback(null);
        setDraftSwiss((prev) => {
          if (prev[targetSlot].includes(teamId)) {
            return {
              ...prev,
              [targetSlot]: prev[targetSlot].filter((id) => id !== teamId)
            };
          }
          const next = {
            threeZero: prev.threeZero.filter((id) => id !== teamId),
            advancing: prev.advancing.filter((id) => id !== teamId),
            zeroThree: prev.zeroThree.filter((id) => id !== teamId)
          };
          if (next[targetSlot].length >= SLOT_LIMITS[targetSlot]) return prev;
          next[targetSlot] = [...next[targetSlot], teamId];
          return next;
        });
      },
      [currentStage, onFeedback]
    );

    const toggleSwissTeam = useCallback(
      (teamId: string) => assignTeamToSlot(teamId, activeSlot),
      [activeSlot, assignTeamToSlot]
    );

    const handleSave = useCallback(async () => {
      if (!ownUserId || !ownUserName || !currentStage) return;
      setSaving(true);
      onFeedback(null);
      try {
        const res = await fetch('/api/pickem/picks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: String(ownUserId),
            userName: ownUserName,
            avatarUrl: ownAvatarUrl || null,
            stageId,
            ...draftSwiss
          })
        });
        const json = await res.json();
        if (!res.ok || !json.ok) {
          onFeedback(json.error || 'Erro ao salvar palpites.');
          return;
        }
        onUpdateData((prev) =>
          prev
            ? { ...prev, picks: json.picks, leaderboard: json.leaderboard }
            : prev
        );
        onFeedback('Palpites salvos com sucesso!');
      } catch {
        onFeedback('Erro de rede ao salvar.');
      } finally {
        setSaving(false);
      }
    }, [
      currentStage,
      draftSwiss,
      onFeedback,
      onUpdateData,
      ownAvatarUrl,
      ownUserId,
      ownUserName,
      stageId
    ]);

    const handleToggleLock = useCallback(async () => {
      if (!currentStage) return;
      try {
        const res = await fetch('/api/pickem/admin/results', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stageId, locked: !currentStage.locked })
        });
        const json = await res.json();
        if (json.ok) {
          onUpdateData((prev) =>
            prev
              ? { ...prev, stages: json.stages, leaderboard: json.leaderboard }
              : prev
          );
          onFeedback(
            !currentStage.locked ? 'Fase travada!' : 'Fase destravada!'
          );
        }
      } catch {
        onFeedback('Falha ao atualizar trava.');
      }
    }, [currentStage, onFeedback, onUpdateData, stageId]);

    const myRow = useMemo(() => {
      if (!ownUserId || !data) return undefined;
      return data.leaderboard.find((r) => r.userId === String(ownUserId));
    }, [data, ownUserId]);

    const teams = data?.teams || {};
    const inspectedPick = inspectedUserId
      ? data?.picks[inspectedUserId]
      : undefined;

    const inspectStageKey =
      stageId === 'ranking' || stageId === 'playoffs' ? 'stage3' : stageId;

    const getHitStatus = (
      slot: TSlotKey,
      teamId: string,
      stage: TSwissStage
    ): 'hit' | 'miss' | null => {
      const res30 = stage.results.threeZero || [];
      const resAdv = stage.results.advancing || [];
      const res03 = stage.results.zeroThree || [];
      const resOut = [
        ...(stage.results.twoThree || []),
        ...(stage.results.oneThree || [])
      ];
      const hasAnyResult =
        res30.length + resAdv.length + res03.length + resOut.length > 0;
      if (!hasAnyResult) return null;

      if (slot === 'threeZero') {
        if (res30.includes(teamId)) return 'hit';
        if (
          resAdv.includes(teamId) ||
          res03.includes(teamId) ||
          resOut.includes(teamId)
        )
          return 'miss';
      } else if (slot === 'advancing') {
        if (resAdv.includes(teamId) || res30.includes(teamId)) return 'hit';
        if (res03.includes(teamId) || resOut.includes(teamId)) return 'miss';
      } else if (slot === 'zeroThree') {
        if (res03.includes(teamId)) return 'hit';
        if (
          res30.includes(teamId) ||
          resAdv.includes(teamId) ||
          resOut.includes(teamId)
        )
          return 'miss';
      }
      return null;
    };

    const renderOutcomeSlot = (
      slot: TSlotKey,
      idx: number,
      stage: TSwissStage
    ) => {
      const list = showFinalPlacements
        ? stage.results[slot] || []
        : draftSwiss[slot] || [];
      const teamId = list[idx];
      const team = teamId ? teams[teamId] : undefined;
      const hit =
        !showFinalPlacements && teamId
          ? getHitStatus(slot, teamId, stage)
          : null;

      return (
        <button
          key={idx}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (teamId && !showFinalPlacements && !stage.locked) {
              setActiveSlot(slot);
              toggleSwissTeam(teamId);
            }
          }}
          title={
            team
              ? `${team.name}${!showFinalPlacements && !stage.locked ? ' (clique para remover)' : ''}`
              : 'Slot vazio — arraste ou clique em um time'
          }
          className={`relative flex flex-col items-center justify-center gap-1 size-16 rounded-xl border transition-all ${
            team
              ? hit === 'hit'
                ? 'bg-emerald-950/75 border-emerald-400/80 shadow-[0_0_12px_rgba(16,185,129,0.28)]'
                : hit === 'miss'
                  ? 'bg-rose-950/70 border-rose-400/70 opacity-85'
                  : 'bg-black/55 border-white/20 hover:border-amber-400/80 hover:scale-105'
              : 'bg-black/30 border-dashed border-white/15 hover:border-white/35'
          }`}
        >
          <TeamLogo team={team} size="md" />
          {team ? (
            <span className="text-[11px] font-semibold tracking-tight text-[#F5F2FF] leading-none truncate max-w-[54px]">
              {team.short}
            </span>
          ) : (
            <span className="text-[8px] font-semibold text-white/30">
              VAZIO
            </span>
          )}
          {hit === 'hit' && (
            <span
              title="Acertou!"
              className="absolute -top-1.5 -right-1.5 size-5 rounded-full bg-emerald-500 text-black flex items-center justify-center shadow-md ring-2 ring-[#1a0b04]"
            >
              <Check className="size-3 stroke-[3]" />
            </span>
          )}
          {hit === 'miss' && (
            <span
              title="Errou"
              className="absolute -top-1.5 -right-1.5 size-5 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-md ring-2 ring-[#1a0b04]"
            >
              <X className="size-3 stroke-[3]" />
            </span>
          )}
        </button>
      );
    };

    const totalPicked =
      draftSwiss.threeZero.length +
      draftSwiss.advancing.length +
      draftSwiss.zeroThree.length;

    return (
      <div className="revo-redondo flex-1 min-h-0 flex flex-col overflow-hidden">
        {/* Stage Tabs & Quick Controls Bar */}
        <div className="revo-hub-tabs flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-[#332E3D] bg-[#15141D] shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(['stage1', 'stage2', 'stage3', 'playoffs'] as const).map(
              (sid) => {
                const st = data?.stages?.[sid];
                const active = stageId === sid;
                const isLive = st?.status === 'live';
                return (
                  <button
                    key={sid}
                    aria-pressed={active}
                    type="button"
                    onClick={() => setStageId(sid)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold tracking-wider uppercase transition-all flex items-center gap-1.5 ${
                      active
                        ? 'bg-gradient-to-b from-amber-500/30 to-amber-700/30 text-white border border-amber-400/60 shadow-sm'
                        : 'text-[#A7A3B7] hover:text-white hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    {isLive && (
                      <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    )}
                    {STAGE_TAB_LABELS[sid]}
                  </button>
                );
              }
            )}

            <button
              type="button"
              aria-pressed={stageId === 'ranking'}
              onClick={() => setStageId('ranking')}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold tracking-wider uppercase transition-all flex items-center gap-1.5 ${
                stageId === 'ranking'
                  ? 'bg-amber-500 text-black border border-amber-300 shadow-sm'
                  : 'text-amber-300 hover:text-[#F5F2FF] hover:bg-amber-500/15 border border-amber-500/25'
              }`}
            >
              <Trophy className="size-3.5" />
              🏆 RANKING ({data?.leaderboard?.length || 0})
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowChallenges((p) => !p)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors flex items-center gap-1.5 ${
                showChallenges
                  ? 'bg-amber-500/15 border-amber-400/40 text-[#F5F2FF]'
                  : 'bg-white/5 border-white/10 text-[#A7A3B7] hover:text-white'
              }`}
            >
              <Sparkles className="size-3" />
              Pass ({myRow?.challenges ?? 1}/11)
            </button>

            <button
              type="button"
              onClick={onSync}
              disabled={syncing}
              title="Sincronizar placares reais da Liquipedia"
              className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[#F5F2FF] hover:text-white text-[11px] font-semibold flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw
                className={`size-3 ${syncing ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Sincronizar</span>
            </button>
          </div>
        </div>

        {/* Main Body: Optional Pass Sidebar + Canvas */}
        <div className="revo-redondo-body flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Left Sidebar: Singapore Pass + Challenges */}
          {showChallenges && (
            <div className="revo-challenges w-full lg:w-[250px] shrink-0 border-b lg:border-b-0 lg:border-r border-[#332E3D] bg-[#15141D] p-3.5 flex flex-col gap-3 overflow-y-auto">
              <div className="rounded-xl border border-[#332E3D] bg-gradient-to-br from-[#15141D] via-[#15141D] to-[#15141D] p-2.5 flex flex-col gap-2 shadow-inner">
                <img
                  src="/pickem-logos/singapore-pass.png"
                  alt="PGL Major Singapore 2026"
                  className="w-full rounded-lg border border-amber-400/35 shadow-lg object-cover"
                />
                <div className="flex items-center justify-between px-1">
                  <div className="text-xs font-semibold text-[#F5F2FF] truncate">
                    Moeda {myRow?.coin || 'Bronze'}
                  </div>
                  <div className="text-[11px] font-mono font-bold text-emerald-300">
                    {myRow?.points ?? 0} pts
                  </div>
                </div>
                <div className="w-full h-1.5 rounded-full bg-black/50 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, Math.round(((myRow?.challenges ?? 1) / 11) * 100))}%`
                    }}
                  />
                </div>
              </div>

              {isAdmin && showAdmin && currentStage && (
                <div className="rounded-xl border border-amber-500/45 bg-amber-500/10 p-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#F5F2FF]">
                    <Shield className="size-3.5 text-amber-400" />
                    {currentStage.locked ? 'Fase Travada' : 'Fase Aberta'}
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleLock}
                    className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-[11px] font-semibold flex items-center gap-1 transition-colors"
                  >
                    {currentStage.locked ? (
                      <>
                        <Unlock className="size-3" /> Destravar
                      </>
                    ) : (
                      <>
                        <Lock className="size-3" /> Travar
                      </>
                    )}
                  </button>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A7A3B7] px-1">
                  Desafios do Major ({myRow?.challenges ?? 1}/11)
                </div>
                {CHALLENGES.map((label, idx) => {
                  const done = idx < (myRow?.challenges ?? 1);
                  return (
                    <div
                      key={label}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] ${
                        done
                          ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                          : 'bg-[#15141D] border-[#332E3D] text-[#A7A3B7]'
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="size-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <Lock className="size-3 text-[#A7A3B7] shrink-0" />
                      )}
                      <span className="leading-tight">{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Center & Right Area */}
          <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
            {/* Action Sub-header (only for Swiss stages) */}
            {currentStage?.type === 'swiss' && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 border-b border-[#332E3D] bg-[#15141D] shrink-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {currentStage.locked ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-950/60 border border-amber-500/30 text-[#A7A3B7] font-bold text-[11px]">
                      <Lock className="size-3.5" />
                      Palpites encerrados nesta fase
                    </span>
                  ) : (
                    <>
                      <span className="text-[11px] text-[#A7A3B7] font-semibold">
                        Arraste ou clique:
                      </span>
                      {(
                        [
                          ['threeZero', '3x0', 'bg-emerald-600'],
                          ['advancing', '3x1 / 3x2', 'bg-sky-600'],
                          ['zeroThree', '0x3', 'bg-rose-600']
                        ] as const
                      ).map(([key, label, bg]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setActiveSlot(key)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                            activeSlot === key
                              ? `${bg} text-white ring-2 ring-white/50 shadow`
                              : 'bg-[#15141D] text-[#A7A3B7] hover:text-white border border-[#332E3D]'
                          }`}
                        >
                          {label} ({draftSwiss[key].length}/{SLOT_LIMITS[key]})
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleSave}
                        className="ml-1 px-3.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black font-semibold text-[11px] flex items-center gap-1.5 shadow-sm transition-colors"
                      >
                        <Check className="size-3.5 stroke-[2.5]" />
                        {saving
                          ? 'Salvando...'
                          : `Salvar Palpites (${totalPicked}/10)`}
                      </button>
                    </>
                  )}
                </div>

                <label className="flex items-center gap-2 text-[11px] font-bold text-[#A7A3B7] cursor-pointer select-none px-2.5 py-1 rounded-lg bg-black/25 border border-[#332E3D] hover:border-amber-400/50 transition-colors">
                  <input
                    type="checkbox"
                    checked={showFinalPlacements}
                    onChange={(e) => setShowFinalPlacements(e.target.checked)}
                    className="accent-amber-500 size-3.5"
                  />
                  Exibir colocações finais
                </label>
              </div>
            )}

            {/* Inspected Friend Banner */}
            {inspectedPick && (
              <div className="px-4 py-2 bg-amber-500/15 border-b border-amber-500/35 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Eye className="size-4 text-amber-400 shrink-0" />
                  <span>
                    Palpites de{' '}
                    <strong className="text-amber-300">
                      {inspectedPick.userName}
                    </strong>{' '}
                    ({STAGE_TAB_LABELS[inspectStageKey]}):
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 font-semibold text-[11px]">
                    3x0:{' '}
                    {(inspectedPick.stages?.[inspectStageKey]?.threeZero || [])
                      .map((id) => teams[id]?.short || id)
                      .join(', ') || '—'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-200 font-semibold text-[11px]">
                    3x1/3x2:{' '}
                    {(inspectedPick.stages?.[inspectStageKey]?.advancing || [])
                      .map((id) => teams[id]?.short || id)
                      .join(', ') || '—'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-200 font-semibold text-[11px]">
                    0x3:{' '}
                    {(inspectedPick.stages?.[inspectStageKey]?.zeroThree || [])
                      .map((id) => teams[id]?.short || id)
                      .join(', ') || '—'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedUserId(null)}
                  className="text-amber-300 hover:text-white font-bold text-[11px] flex items-center gap-1"
                >
                  <X className="size-3.5" /> Fechar
                </button>
              </div>
            )}

            {/* Stage Canvas */}
            <div className="revo-pickem-canvas flex-1 overflow-auto p-4 relative">
              {stageId === 'ranking' ? (
                <div className="max-w-4xl mx-auto space-y-5 py-1">
                  {(data?.leaderboard || []).length > 0 ? (
                    <>
                      {/* Top 3 Podium */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                        {(data?.leaderboard || [])
                          .slice(0, 3)
                          .map((row, idx) => {
                            const podiumStyle =
                              idx === 0
                                ? 'border-amber-400/80 bg-gradient-to-b from-amber-500/25 via-amber-900/20 to-[#15141D] sm:order-2 sm:-translate-y-1 shadow-[0_0_24px_rgba(245,158,11,0.18)]'
                                : idx === 1
                                  ? 'border-slate-300/60 bg-gradient-to-b from-slate-300/15 to-[#15141D] sm:order-1'
                                  : 'border-orange-500/60 bg-gradient-to-b from-orange-600/20 to-[#15141D] sm:order-3';
                            const badge =
                              idx === 0
                                ? '🥇 1º LUGAR'
                                : idx === 1
                                  ? '🥈 2º LUGAR'
                                  : '🥉 3º LUGAR';
                            return (
                              <button
                                key={row.userId}
                                type="button"
                                onClick={() => setInspectedUserId(row.userId)}
                                className={`rounded-xl border p-4 flex flex-col items-center text-center gap-2 cursor-pointer hover:scale-[1.02] transition-all ${podiumStyle}`}
                              >
                                <span className="text-[11px] font-semibold tracking-widest uppercase text-[#F5F2FF]">
                                  {badge}
                                </span>
                                <UserAvatar
                                  name={row.userName}
                                  avatarUrl={row.avatarUrl}
                                  size="lg"
                                  ringClass={
                                    idx === 0
                                      ? 'border-amber-400'
                                      : idx === 1
                                        ? 'border-slate-300'
                                        : 'border-orange-500'
                                  }
                                />
                                <div className="text-sm font-semibold text-white truncate max-w-full">
                                  {row.userName}
                                </div>
                                <div className="text-2xl font-semibold font-mono text-emerald-400">
                                  {row.points}{' '}
                                  <span className="text-xs font-semibold text-[#A7A3B7]">
                                    pts
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 text-[11px] font-bold">
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                                    3x0 ({row.hits30})
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300">
                                    ADV ({row.hitsAdv})
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300">
                                    0x3 ({row.hits03})
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                      </div>

                      {/* Full Squad Table */}
                      <div className="rounded-xl border border-[#332E3D] bg-[#15141D] overflow-hidden shadow-lg">
                        <table className="w-full text-xs">
                          <thead className="bg-[#15141D] text-[#A7A3B7] uppercase text-[11px] tracking-wider">
                            <tr>
                              <th className="text-left px-4 py-3">#</th>
                              <th className="text-left px-4 py-3">Jogador</th>
                              <th className="text-center px-3 py-3">3x0</th>
                              <th className="text-center px-3 py-3">
                                3x1 / 3x2
                              </th>
                              <th className="text-center px-3 py-3">0x3</th>
                              <th className="text-center px-3 py-3">Moeda</th>
                              <th className="text-right px-4 py-3">Pontos</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#6b3617]/40">
                            {(data?.leaderboard || []).map((row, idx) => {
                              const isMe = String(ownUserId) === row.userId;
                              return (
                                <tr
                                  key={row.userId}
                                  onClick={() => setInspectedUserId(row.userId)}
                                  className={`hover:bg-amber-500/10 cursor-pointer transition-colors ${
                                    isMe ? 'bg-amber-500/10' : ''
                                  }`}
                                >
                                  <td className="px-4 py-3 font-mono font-bold text-amber-400">
                                    {idx + 1}º
                                  </td>
                                  <td className="px-4 py-3">
                                    <div className="flex items-center gap-2.5">
                                      <UserAvatar
                                        name={row.userName}
                                        avatarUrl={row.avatarUrl}
                                        size="sm"
                                      />
                                      <span className="font-bold text-white">
                                        {row.userName}
                                      </span>
                                      {isMe && (
                                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[11px] font-semibold uppercase">
                                          Você
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="px-3 py-3 text-center font-mono text-emerald-400 font-bold">
                                    {row.hits30}
                                  </td>
                                  <td className="px-3 py-3 text-center font-mono text-sky-400 font-bold">
                                    {row.hitsAdv}
                                  </td>
                                  <td className="px-3 py-3 text-center font-mono text-rose-400 font-bold">
                                    {row.hits03}
                                  </td>
                                  <td className="px-3 py-3 text-center">
                                    <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-[#F5F2FF] text-[11px] font-bold">
                                      {row.coin}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono font-semibold text-base text-emerald-400">
                                    {row.points}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : (
                    <div className="py-16 text-center text-sm text-[#A7A3B7]">
                      Ninguém salvou palpites ainda. Vá na{' '}
                      <strong className="text-amber-300">3ª FASE</strong> e
                      monte seu bolão!
                    </div>
                  )}
                </div>
              ) : currentStage?.type === 'swiss' ? (
                <div className="revo-swiss-board min-w-[1060px] flex gap-3.5 items-start">
                  {/* Left 16-Team Column (Drag or 1-Click) */}
                  <div className="revo-swiss-teams w-[162px] shrink-0 flex flex-col gap-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-center text-[#A7A3B7] mb-0.5">
                      Equipes ({currentStage.teams.length})
                    </div>
                    <div className="flex flex-col gap-1">
                      {currentStage.teams.map((id) => {
                        const t = teams[id];
                        const tag = draftSwiss.threeZero.includes(id)
                          ? '3x0'
                          : draftSwiss.advancing.includes(id)
                            ? 'ADV'
                            : draftSwiss.zeroThree.includes(id)
                              ? '0x3'
                              : null;
                        const tagColor =
                          tag === '3x0'
                            ? 'bg-emerald-400 text-black'
                            : tag === 'ADV'
                              ? 'bg-sky-400 text-black'
                              : 'bg-rose-400 text-black';

                        return (
                          <button
                            key={id}
                            type="button"
                            draggable={!currentStage.locked}
                            onDragStart={(e) => {
                              e.dataTransfer.setData('text/plain', id);
                            }}
                            disabled={currentStage.locked}
                            title={t?.name || id}
                            onClick={() => toggleSwissTeam(id)}
                            className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg border text-left transition-all ${
                              tag
                                ? 'border-amber-400/60 bg-amber-500/15 opacity-60'
                                : 'border-[#332E3D] bg-[#15141D] hover:border-amber-400/80 hover:bg-[#15141D] cursor-grab active:cursor-grabbing'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <TeamLogo team={t} size="sm" />
                              <span className="text-[11px] font-bold truncate text-[#F5F2FF]">
                                {t?.short || id}
                              </span>
                            </div>
                            {tag && (
                              <span
                                className={`text-[11px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${tagColor}`}
                              >
                                {tag}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Swiss Tree 5 Columns */}
                  <div className="revo-swiss-tree flex-1 grid grid-cols-5 gap-3 items-start">
                    {/* Col 1: 0x0 */}
                    <div className="rounded-xl border border-[#332E3D] bg-[#15141D] p-2.5 space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-center text-[#A7A3B7]">
                        0x0
                      </div>
                      {(currentStage.rounds.r0x0 || []).length > 0 ? (
                        (currentStage.rounds.r0x0 || []).map((m, i) => (
                          <MatchRow key={i} match={m} teams={teams} />
                        ))
                      ) : (
                        <div className="py-4 text-center text-[11px] text-[#A7A3B7]">
                          A definir
                        </div>
                      )}
                    </div>

                    {/* Col 2: 1x0 & 0x1 */}
                    <div className="space-y-3">
                      {(
                        [
                          ['1x0', currentStage.rounds.r1x0],
                          ['0x1', currentStage.rounds.r0x1]
                        ] as const
                      ).map(([label, list]) => (
                        <div
                          key={label}
                          className="rounded-xl border border-[#332E3D] bg-[#15141D] p-2.5 space-y-1.5"
                        >
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-center text-[#A7A3B7]">
                            {label}
                          </div>
                          {(list || []).length > 0 ? (
                            (list || []).map((m, i) => (
                              <MatchRow key={i} match={m} teams={teams} />
                            ))
                          ) : (
                            <div className="py-3 text-center text-[11px] text-[#A7A3B7]">
                              ? x ?
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Col 3: 2x0, 1x1, 0x2 */}
                    <div className="space-y-3">
                      {(
                        [
                          ['2x0', currentStage.rounds.r2x0],
                          ['1x1', currentStage.rounds.r1x1],
                          ['0x2', currentStage.rounds.r0x2]
                        ] as const
                      ).map(([label, list]) => (
                        <div
                          key={label}
                          className="rounded-xl border border-[#332E3D] bg-[#15141D] p-2.5 space-y-1.5"
                        >
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-center text-[#A7A3B7]">
                            {label}
                          </div>
                          {(list || []).length > 0 ? (
                            (list || []).map((m, i) => (
                              <MatchRow key={i} match={m} teams={teams} />
                            ))
                          ) : (
                            <div className="py-3 text-center text-[11px] text-[#A7A3B7]">
                              ? x ?
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Col 4: 3x0 (interactive), 2x1, 1x2, 0x3 (interactive) */}
                    <div className="space-y-3">
                      <div
                        onClick={() => setActiveSlot('threeZero')}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOverSlot('threeZero');
                        }}
                        onDragLeave={() => setDragOverSlot(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragOverSlot(null);
                          const tid = e.dataTransfer.getData('text/plain');
                          if (tid) assignTeamToSlot(tid, 'threeZero');
                        }}
                        className={`rounded-xl border border-emerald-500/50 bg-gradient-to-b from-[#15141D] to-[#15141D] p-3 cursor-pointer transition-all ${
                          dragOverSlot === 'threeZero'
                            ? 'ring-2 ring-emerald-300 scale-[1.02]'
                            : !currentStage.locked && activeSlot === 'threeZero'
                              ? 'ring-2 ring-emerald-400'
                              : ''
                        }`}
                      >
                        <div className="text-[11px] font-semibold tracking-wider text-center text-emerald-200 mb-2">
                          3x0 — CLASSIFICADAS (2)
                        </div>
                        <div className="flex justify-center gap-2.5">
                          {[0, 1].map((idx) =>
                            renderOutcomeSlot('threeZero', idx, currentStage)
                          )}
                        </div>
                      </div>

                      {(
                        [
                          ['2x1', currentStage.rounds.r2x1],
                          ['1x2', currentStage.rounds.r1x2]
                        ] as const
                      ).map(([label, list]) => (
                        <div
                          key={label}
                          className="rounded-xl border border-[#332E3D] bg-[#15141D] p-2.5 space-y-1.5"
                        >
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-center text-[#A7A3B7]">
                            {label}
                          </div>
                          {(list || []).length > 0 ? (
                            (list || []).map((m, i) => (
                              <MatchRow key={i} match={m} teams={teams} />
                            ))
                          ) : (
                            <div className="py-3 text-center text-[11px] text-[#A7A3B7]">
                              ? x ?
                            </div>
                          )}
                        </div>
                      ))}

                      <div
                        onClick={() => setActiveSlot('zeroThree')}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOverSlot('zeroThree');
                        }}
                        onDragLeave={() => setDragOverSlot(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragOverSlot(null);
                          const tid = e.dataTransfer.getData('text/plain');
                          if (tid) assignTeamToSlot(tid, 'zeroThree');
                        }}
                        className={`rounded-xl border border-rose-500/50 bg-gradient-to-b from-[#15141D] to-[#15141D] p-3 cursor-pointer transition-all ${
                          dragOverSlot === 'zeroThree'
                            ? 'ring-2 ring-rose-300 scale-[1.02]'
                            : !currentStage.locked && activeSlot === 'zeroThree'
                              ? 'ring-2 ring-rose-400'
                              : ''
                        }`}
                      >
                        <div className="text-[11px] font-semibold tracking-wider text-center text-rose-200 mb-2">
                          0x3 — ELIMINADAS (2)
                        </div>
                        <div className="flex justify-center gap-2.5">
                          {[0, 1].map((idx) =>
                            renderOutcomeSlot('zeroThree', idx, currentStage)
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Col 5: 3x1/3x2 (interactive), 2x2, Eliminadas */}
                    <div className="space-y-3">
                      <div
                        onClick={() => setActiveSlot('advancing')}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOverSlot('advancing');
                        }}
                        onDragLeave={() => setDragOverSlot(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragOverSlot(null);
                          const tid = e.dataTransfer.getData('text/plain');
                          if (tid) assignTeamToSlot(tid, 'advancing');
                        }}
                        className={`rounded-xl border border-sky-500/50 bg-gradient-to-b from-[#15141D] to-[#15141D] p-3 cursor-pointer transition-all ${
                          dragOverSlot === 'advancing'
                            ? 'ring-2 ring-sky-300 scale-[1.02]'
                            : !currentStage.locked && activeSlot === 'advancing'
                              ? 'ring-2 ring-sky-400'
                              : ''
                        }`}
                      >
                        <div className="text-[11px] font-semibold tracking-wider text-center text-sky-200 mb-2">
                          3x1 / 3x2 — CLASSIFICADAS (6)
                        </div>
                        <div className="grid grid-cols-3 gap-2 justify-items-center">
                          {[0, 1, 2, 3, 4, 5].map((idx) =>
                            renderOutcomeSlot('advancing', idx, currentStage)
                          )}
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#332E3D] bg-[#15141D] p-2.5 space-y-1.5">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-center text-[#A7A3B7]">
                          2x2
                        </div>
                        {(currentStage.rounds.r2x2 || []).length > 0 ? (
                          currentStage.rounds.r2x2.map((m, i) => (
                            <MatchRow key={i} match={m} teams={teams} />
                          ))
                        ) : (
                          <div className="py-3 text-center text-[11px] text-[#A7A3B7]">
                            ? x ?
                          </div>
                        )}
                      </div>

                      <div className="rounded-xl border border-[#332E3D] bg-[#15141D] p-2.5">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-center text-rose-300/85 mb-2">
                          ELIMINADAS (2x3 / 1x3)
                        </div>
                        <div className="flex flex-wrap justify-center gap-2 min-h-[32px]">
                          {[
                            ...(currentStage.results.twoThree || []),
                            ...(currentStage.results.oneThree || [])
                          ].length > 0 ? (
                            [
                              ...(currentStage.results.twoThree || []),
                              ...(currentStage.results.oneThree || [])
                            ].map((id) => (
                              <div
                                key={id}
                                title={teams[id]?.name || id}
                                className="p-1 rounded-lg bg-black/35 border border-white/10"
                              >
                                <TeamLogo team={teams[id]} size="sm" />
                              </div>
                            ))
                          ) : (
                            <span className="text-[11px] text-[#A7A3B7] self-center">
                              Nenhuma ainda
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <PlayoffsCanvas
                  stage={currentStage as TPlayoffsStage | undefined}
                  teams={teams}
                  ownUserId={ownUserId}
                  ownUserName={ownUserName}
                  ownAvatarUrl={ownAvatarUrl}
                  savedPick={
                    ownUserId
                      ? (data?.picks?.[String(ownUserId)]?.stages?.playoffs as
                          | {
                              qf?: (string | null)[];
                              sf?: (string | null)[];
                              champion?: string | null;
                            }
                          | undefined)
                      : undefined
                  }
                  onSaved={(nextData) => {
                    onUpdateData(() => nextData);
                    onFeedback('Palpite do Mata-Mata salvo com sucesso!');
                  }}
                  onError={(msg) => onFeedback(msg)}
                />
              )}
            </div>
          </div>
          {stageId !== 'ranking' && (
            <aside
              className="revo-hub-ranking"
              aria-label="Ranking da comunidade"
            >
              <div className="revo-hub-ranking-heading">
                <h2>Ranking da comunidade</h2>
                <span>{data?.leaderboard.length || 0} jog.</span>
              </div>
              {data?.leaderboard.length ? (
                data.leaderboard.slice(0, 10).map((row, index) => (
                  <button
                    type="button"
                    key={row.userId}
                    data-own={row.userId === String(ownUserId) || undefined}
                    onClick={() => setInspectedUserId(row.userId)}
                  >
                    <span>#{index + 1}</span>
                    <UserAvatar name={row.userName} avatarUrl={row.avatarUrl} />
                    <strong>{row.userName}</strong>
                    <span>{row.points} pts</span>
                  </button>
                ))
              ) : (
                <p>
                  Nenhum palpite salvo ainda. O ranking aparece após a primeira
                  participação.
                </p>
              )}
              <button
                type="button"
                className="revo-hub-full-ranking"
                onClick={() => setStageId('ranking')}
              >
                Ver ranking completo
              </button>
            </aside>
          )}
        </div>
      </div>
    );
  }
);

const cn = (...classes: (string | false | null | undefined)[]) =>
  classes.filter(Boolean).join(' ');

const PlayoffsCanvas = memo(
  ({
    stage,
    teams,
    ownUserId,
    ownUserName,
    ownAvatarUrl,
    savedPick,
    onSaved,
    onError
  }: {
    stage?: TPlayoffsStage;
    teams: Record<string, import('./types').TTeam>;
    ownUserId?: number;
    ownUserName?: string;
    ownAvatarUrl?: string | null;
    savedPick?: {
      qf?: (string | null)[];
      sf?: (string | null)[];
      champion?: string | null;
    };
    onSaved: (nextData: TPickemStateV2) => void;
    onError: (msg: string) => void;
  }) => {
    const bracketTeams = stage?.teams || [];
    const qfPairs: [string | null, string | null][] = [
      [bracketTeams[0] ?? null, bracketTeams[1] ?? null],
      [bracketTeams[2] ?? null, bracketTeams[3] ?? null],
      [bracketTeams[4] ?? null, bracketTeams[5] ?? null],
      [bracketTeams[6] ?? null, bracketTeams[7] ?? null]
    ];

    const [qfPicks, setQfPicks] = useState<(string | null)[]>([
      null,
      null,
      null,
      null
    ]);
    const [sfPicks, setSfPicks] = useState<(string | null)[]>([null, null]);
    const [champPick, setChampPick] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
      if (!savedPick) return;
      if (Array.isArray(savedPick.qf)) {
        setQfPicks([
          savedPick.qf[0] ?? null,
          savedPick.qf[1] ?? null,
          savedPick.qf[2] ?? null,
          savedPick.qf[3] ?? null
        ]);
      }
      if (Array.isArray(savedPick.sf)) {
        setSfPicks([savedPick.sf[0] ?? null, savedPick.sf[1] ?? null]);
      }
      if (savedPick.champion !== undefined) {
        setChampPick(savedPick.champion ?? null);
      }
    }, [savedPick]);

    const locked = Boolean(stage?.locked);
    const officialQf = stage?.results?.qf || [null, null, null, null];
    const officialSf = stage?.results?.sf || [null, null];
    const officialChamp = stage?.results?.champion || null;

    const handlePickQf = (matchIdx: number, teamId: string) => {
      if (locked) return;
      setQfPicks((prev) => {
        const next = [...prev];
        next[matchIdx] = teamId;
        return next;
      });
      const sfIdx = matchIdx < 2 ? 0 : 1;
      setSfPicks((prev) => {
        const next = [...prev];
        if (next[sfIdx] && next[sfIdx] !== teamId) {
          const otherIdx = matchIdx % 2 === 0 ? matchIdx + 1 : matchIdx - 1;
          if (next[sfIdx] !== qfPicks[otherIdx]) {
            next[sfIdx] = null;
          }
        }
        return next;
      });
    };

    const handlePickSf = (sfIdx: number, teamId: string) => {
      if (locked) return;
      setSfPicks((prev) => {
        const next = [...prev];
        next[sfIdx] = teamId;
        return next;
      });
      if (champPick && champPick !== teamId) {
        const otherSf = sfPicks[sfIdx === 0 ? 1 : 0];
        if (champPick !== otherSf) {
          setChampPick(null);
        }
      }
    };

    const handlePickChamp = (teamId: string) => {
      if (locked) return;
      setChampPick(teamId);
    };

    const isComplete =
      qfPicks.every(Boolean) && sfPicks.every(Boolean) && Boolean(champPick);

    const handleSave = async () => {
      if (!ownUserId || locked || saving) return;
      setSaving(true);
      try {
        const res = await fetch('/api/pickem/picks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: String(ownUserId),
            userName: ownUserName || 'Jogador',
            avatarUrl: ownAvatarUrl ?? null,
            stageId: 'playoffs',
            qf: qfPicks,
            sf: sfPicks,
            champion: champPick
          })
        });
        const json = await res.json();
        if (json.ok && json.state) {
          onSaved(json.state as TPickemStateV2);
        } else {
          onError(json.error || 'Erro ao salvar palpite do Mata-Mata.');
        }
      } catch {
        onError('Falha de rede ao salvar palpite do Mata-Mata.');
      } finally {
        setSaving(false);
      }
    };

    const renderMatchSlot = (
      teamA: string | null,
      teamB: string | null,
      selected: string | null,
      officialWinner: string | null,
      onSelect: (tid: string) => void,
      placeholder: string
    ) => {
      const renderSide = (tid: string | null) => {
        const team = tid ? teams[tid] : undefined;
        if (!tid || !team) {
          return (
            <div className="px-3 py-2 text-xs text-[#6B667A] italic">
              {placeholder}
            </div>
          );
        }
        const isSelected = selected === tid;
        const isCorrect =
          Boolean(officialWinner) && isSelected && officialWinner === tid;
        const isWrong =
          Boolean(officialWinner) && isSelected && officialWinner !== tid;

        return (
          <button
            type="button"
            disabled={locked}
            onClick={() => onSelect(tid)}
            className={cn(
              'w-full px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors',
              locked ? 'cursor-default' : 'cursor-pointer hover:bg-white/5',
              isCorrect
                ? 'bg-emerald-500/20 text-emerald-200'
                : isWrong
                  ? 'bg-rose-500/20 text-rose-200'
                  : isSelected
                    ? 'bg-amber-500/20 text-amber-200'
                    : 'text-[#E5E3EE]'
            )}
          >
            <div className="flex items-center gap-2 min-w-0">
              <TeamLogo team={team} size="sm" />
              <span className="text-xs font-semibold truncate">{team.name}</span>
            </div>
            {isSelected && (
              <span
                className={cn(
                  'text-[10px] font-bold uppercase px-1.5 py-0.5 rounded',
                  isCorrect
                    ? 'bg-emerald-500/30 text-emerald-200'
                    : isWrong
                      ? 'bg-rose-500/30 text-rose-200'
                      : 'bg-amber-500/30 text-amber-200'
                )}
              >
                {isCorrect ? '✓' : isWrong ? '✕' : 'PICK'}
              </span>
            )}
          </button>
        );
      };

      return (
        <div className="rounded-xl border border-[#332E3D] bg-[#15141D] overflow-hidden divide-y divide-[#262231] shadow">
          {renderSide(teamA)}
          {renderSide(teamB)}
        </div>
      );
    };

    const champTeam = champPick ? teams[champPick] : undefined;

    return (
      <div className="min-w-[780px] max-w-5xl mx-auto flex flex-col gap-5 py-4">
        <div className="flex items-center justify-between gap-4 rounded-xl border border-[#2B2636] bg-[#15141D]/90 px-4 py-3">
          <div className="text-xs text-[#C7C3D6]">
            {locked
              ? 'Palpites do Mata-Mata encerrados.'
              : 'Clique no vencedor de cada confronto para montar sua chave até o Campeão do Major.'}
          </div>
          {!locked && (
            <button
              type="button"
              disabled={!isComplete || saving || !ownUserId}
              onClick={handleSave}
              className={cn(
                'px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors',
                isComplete && !saving
                  ? 'bg-amber-500 text-black hover:bg-amber-400 cursor-pointer'
                  : 'bg-[#262231] text-[#6B667A] cursor-not-allowed'
              )}
            >
              {saving
                ? 'Salvando...'
                : isComplete
                  ? 'Salvar Palpite do Mata-Mata'
                  : 'Complete a chave (7 escolhas)'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-4 gap-5 items-center">
          <div className="space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A7A3B7] text-center">
              Quartas de Final
            </div>
            {qfPairs.map(([a, b], idx) => (
              <div key={idx}>
                {renderMatchSlot(
                  a,
                  b,
                  qfPicks[idx],
                  officialQf[idx] ?? null,
                  (tid) => handlePickQf(idx, tid),
                  'Aguardando definição'
                )}
              </div>
            ))}
          </div>

          <div className="space-y-12">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A7A3B7] text-center">
              Semifinais
            </div>
            {[0, 1].map((sfIdx) => (
              <div key={sfIdx}>
                {renderMatchSlot(
                  qfPicks[sfIdx * 2],
                  qfPicks[sfIdx * 2 + 1],
                  sfPicks[sfIdx],
                  officialSf[sfIdx] ?? null,
                  (tid) => handlePickSf(sfIdx, tid),
                  'Escolha nas Quartas'
                )}
              </div>
            ))}
          </div>

          <div className="space-y-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A7A3B7] text-center">
              Grande Final
            </div>
            {renderMatchSlot(
              sfPicks[0],
              sfPicks[1],
              champPick,
              officialChamp,
              handlePickChamp,
              'Escolha nas Semis'
            )}
          </div>

          <div className="flex flex-col items-center justify-center gap-3 p-5 rounded-xl border border-amber-500/50 bg-gradient-to-b from-amber-500/20 to-[#15141D] shadow-lg">
            <Crown className="size-10 text-amber-400 drop-shadow" />
            <div className="text-xs font-semibold uppercase tracking-widest text-amber-300">
              Campeão do Major
            </div>
            {champTeam ? (
              <div className="flex flex-col items-center gap-1.5">
                <TeamLogo team={champTeam} size="lg" />
                <span className="text-sm font-semibold text-white">
                  {champTeam.name}
                </span>
              </div>
            ) : (
              <div className="text-[11px] text-[#A7A3B7] text-center">
                Selecione o vencedor da Grande Final
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
);
