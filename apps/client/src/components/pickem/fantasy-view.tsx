import {
  Check,
  Crown,
  Eye,
  Filter,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Star,
  Trash2,
  Trophy,
  Unlock,
  Users,
  Wallet,
  X,
  Zap
} from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { TeamLogo, UserAvatar, formatMoney, formatMoneyFull } from './shared';
import {
  DEFAULT_FANTASY_BUDGET,
  DEFAULT_FANTASY_MAX_PER_TEAM,
  DEFAULT_FANTASY_MAX_PLAYERS,
  FANTASY_ROLES,
  type TFantasyLeaderboardRow,
  type TFantasyPlayer,
  type TFantasyState,
  type TTeam
} from './types';

type TFantasySubTab = 'squad' | 'ranking';

const playerScoreLabel = (player: TFantasyPlayer, multiplier = 1) => {
  if (player.scoreStatus === 'awaiting_stats') return 'Aguardando estatísticas';
  if (player.scoreStatus === 'awaiting_score') return 'Aguardando pontuação';
  return `${player.points * multiplier} pts`;
};

const squadScoreLabel = (players: TFantasyPlayer[], points: number) => {
  if (!players.length) return '—';
  const pending = players.filter((p) => p.scoreStatus === 'awaiting_stats' || p.scoreStatus === 'awaiting_score');
  if (pending.length === players.length) {
    return pending.some((p) => p.scoreStatus === 'awaiting_stats') ? 'Aguardando estatísticas' : 'Aguardando pontuação';
  }
  return `${points} pts${pending.length ? ' · parcial' : ''}`;
};

const PlayerPhoto = memo(({ player }: { player: TFantasyPlayer }) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [player.photoUrl]);
  return (
    <span className="revo-player-photo" aria-hidden="true">
      {player.photoUrl && !failed ? (
        <img src={player.photoUrl} alt="" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <Users size={18} />
      )}
    </span>
  );
});
type TSortBy =
  'price_desc' | 'price_asc' | 'points_desc' | 'rating_desc' | 'nick_asc';

type TFantasyViewProps = {
  fallbackTeams: Record<string, TTeam>;
  ownUserId?: number;
  ownUserName?: string;
  ownAvatarUrl?: string | null;
  isAdmin: boolean;
  showAdmin: boolean;
  onFeedback: (msg: string | null) => void;
};

export const FantasyView = memo(
  ({
    fallbackTeams,
    ownUserId,
    ownUserName,
    ownAvatarUrl,
    isAdmin,
    showAdmin,
    onFeedback
  }: TFantasyViewProps) => {
    const [state, setState] = useState<TFantasyState | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [subTab, setSubTab] = useState<TFantasySubTab>('squad');

    // Draft lineup state
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [captainId, setCaptainId] = useState<string>('');
    const [saving, setSaving] = useState(false);

    // Market filters
    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState<string>('ALL');
    const [teamFilter, setTeamFilter] = useState<string>('ALL');
    const [sortBy, setSortBy] = useState<TSortBy>('price_desc');

    // Ranking squad inspector
    const [inspectedUserId, setInspectedUserId] = useState<string | null>(null);

    const fetchFantasyState = useCallback(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/fantasy/state');
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = (await res.json()) as TFantasyState;
        try {
          const photosResponse = await fetch('/fantasy-photos.json');
          if (photosResponse.ok) {
            const photos = (await photosResponse.json()) as Record<string, string>;
            json.players = json.players.map((player) => ({
              ...player,
              photoUrl: photos[player.id]
            }));
          }
        } catch {
          // The market remains usable if the photo catalog is unavailable.
        }
        if (json.ok) {
          setState(json);
        } else {
          setError('Não foi possível carregar o Fantasy CS2.');
        }
      } catch {
        setError('Fantasy CS2 indisponível no momento. Tente atualizar.');
      } finally {
        setLoading(false);
      }
    }, []);

    useEffect(() => {
      fetchFantasyState();
    }, [fetchFantasyState]);

    // Sync user's saved lineup into draft when state loads
    useEffect(() => {
      if (!state || !ownUserId) return;
      const myLineup = state.lineups?.[String(ownUserId)];
      if (myLineup) {
        setSelectedIds(myLineup.playerIds || []);
        setCaptainId(myLineup.captainId || myLineup.playerIds?.[0] || '');
      }
    }, [state, ownUserId]);

    const config = state?.config;
    const budget = config?.budget ?? DEFAULT_FANTASY_BUDGET;
    const rosterSize = config?.rosterSize ?? DEFAULT_FANTASY_MAX_PLAYERS;
    const maxPerTeam = config?.maxPerTeam ?? DEFAULT_FANTASY_MAX_PER_TEAM;
    const captainMultiplier = config?.captainMultiplier ?? 2;
    const isLocked = config?.locked ?? false;

    const teams = useMemo(
      () => ({ ...fallbackTeams, ...(state?.teams || {}) }),
      [fallbackTeams, state?.teams]
    );

    const playerMap = useMemo(() => {
      const map: Record<string, TFantasyPlayer> = {};
      for (const p of state?.players || []) {
        map[p.id] = p;
      }
      return map;
    }, [state?.players]);

    const selectedPlayers = useMemo(
      () => selectedIds.map((id) => playerMap[id]).filter(Boolean),
      [selectedIds, playerMap]
    );

    const totalCost = useMemo(
      () => selectedPlayers.reduce((acc, p) => acc + p.price, 0),
      [selectedPlayers]
    );

    const remainingBudget = budget - totalCost;
    const budgetPercent = Math.min(100, Math.round((totalCost / budget) * 100));

    const teamCounts = useMemo(() => {
      const counts: Record<string, number> = {};
      for (const p of selectedPlayers) {
        counts[p.teamId] = (counts[p.teamId] || 0) + 1;
      }
      return counts;
    }, [selectedPlayers]);

    const availableTeams = useMemo(() => {
      const ids = Array.from(
        new Set((state?.players || []).map((p) => p.teamId))
      );
      return ids
        .map((id) => ({
          id,
          name: teams[id]?.name || id,
          short: teams[id]?.short || id
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
    }, [state?.players, teams]);

    const filteredPlayers = useMemo(() => {
      const q = search.trim().toLowerCase();
      const list = (state?.players || []).filter((p) => {
        if (roleFilter !== 'ALL' && p.role !== roleFilter) return false;
        if (teamFilter !== 'ALL' && p.teamId !== teamFilter) return false;
        if (q) {
          const team = teams[p.teamId];
          const matchNick = p.nick.toLowerCase().includes(q);
          const matchTeam =
            team?.name.toLowerCase().includes(q) ||
            team?.short.toLowerCase().includes(q) ||
            p.teamId.toLowerCase().includes(q);
          if (!matchNick && !matchTeam) return false;
        }
        return true;
      });

      return [...list].sort((a, b) => {
        if (sortBy === 'price_desc') return b.price - a.price;
        if (sortBy === 'price_asc') return a.price - b.price;
        if (sortBy === 'points_desc') return b.points - a.points;
        if (sortBy === 'rating_desc') return (b.rating ?? 0) - (a.rating ?? 0);
        return a.nick.localeCompare(b.nick);
      });
    }, [state?.players, roleFilter, teamFilter, search, sortBy, teams]);

    const handleAddPlayer = useCallback(
      (player: TFantasyPlayer) => {
        if (isLocked) return;
        onFeedback(null);
        setSelectedIds((prev) => {
          if (prev.includes(player.id)) return prev;
          if (prev.length >= rosterSize) return prev;
          const next = [...prev, player.id];
          setCaptainId((cap) => (cap && next.includes(cap) ? cap : next[0]));
          return next;
        });
      },
      [isLocked, onFeedback, rosterSize]
    );

    const handleRemovePlayer = useCallback(
      (playerId: string) => {
        if (isLocked) return;
        onFeedback(null);
        setSelectedIds((prev) => {
          const next = prev.filter((id) => id !== playerId);
          setCaptainId((cap) => {
            if (cap === playerId) return next[0] || '';
            return cap;
          });
          return next;
        });
      },
      [isLocked, onFeedback]
    );

    const handleClearSquad = useCallback(() => {
      if (isLocked) return;
      setSelectedIds([]);
      setCaptainId('');
      onFeedback(null);
    }, [isLocked, onFeedback]);

    const canSave =
      !isLocked &&
      !saving &&
      selectedIds.length === rosterSize &&
      remainingBudget >= 0 &&
      Boolean(captainId) &&
      selectedIds.includes(captainId);

    const handleSaveLineup = useCallback(async () => {
      if (!ownUserId || !ownUserName || !canSave) return;
      setSaving(true);
      onFeedback(null);
      try {
        const res = await fetch('/api/fantasy/lineup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: String(ownUserId),
            userName: ownUserName,
            avatarUrl: ownAvatarUrl || null,
            playerIds: selectedIds,
            captainId
          })
        });
        const json = await res.json();
        if (!res.ok || !json.ok) {
          onFeedback(json.error || 'Erro ao salvar time Fantasy.');
          return;
        }
        setState((prev) =>
          prev
            ? {
                ...prev,
                lineups: json.lineups || prev.lineups,
                leaderboard: json.leaderboard || prev.leaderboard
              }
            : prev
        );
        onFeedback('Time Fantasy salvo com sucesso!');
      } catch {
        onFeedback('Erro de rede ao salvar time Fantasy.');
      } finally {
        setSaving(false);
      }
    }, [
      canSave,
      captainId,
      onFeedback,
      ownAvatarUrl,
      ownUserId,
      ownUserName,
      selectedIds
    ]);

    const handleToggleFantasyLock = useCallback(async () => {
      try {
        const res = await fetch('/api/fantasy/admin/scores', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ locked: !isLocked })
        });
        const json = await res.json();
        if (json.ok) {
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  config: json.config || prev.config,
                  players: json.players || prev.players,
                  leaderboard: json.leaderboard || prev.leaderboard
                }
              : prev
          );
          onFeedback(
            !isLocked ? 'Mercado Fantasy travado!' : 'Mercado Fantasy aberto!'
          );
        }
      } catch {
        onFeedback('Erro ao alterar trava do Fantasy.');
      }
    }, [isLocked, onFeedback]);

    const myTotalDraftPoints = useMemo(() => {
      return selectedPlayers.reduce((sum, p) => {
        const mult = p.id === captainId ? captainMultiplier : 1;
        return sum + p.points * mult;
      }, 0);
    }, [selectedPlayers, captainId, captainMultiplier]);

    const inspectedRow: TFantasyLeaderboardRow | undefined = useMemo(() => {
      if (!inspectedUserId || !state) return undefined;
      return state.leaderboard.find((r) => r.userId === inspectedUserId);
    }, [inspectedUserId, state]);

    return (
      <div className="revo-fantasy flex-1 min-h-0 flex flex-col overflow-hidden">
        {/* Fantasy Sub-Navigation Bar */}
        <div className="revo-hub-tabs flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-[#332E3D] bg-[#15141D] shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-pressed={subTab === 'squad'}
              onClick={() => setSubTab('squad')}
              className={`px-3.5 py-1.5 rounded-lg text-[11px] font-semibold tracking-wider uppercase transition-all flex items-center gap-1.5 ${
                subTab === 'squad'
                  ? 'bg-gradient-to-b from-amber-500/30 to-amber-700/30 text-white border border-amber-400/60 shadow-sm'
                  : 'text-[#A7A3B7] hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              <Zap className="size-3.5 text-amber-400" />
              Meu Time &amp; Mercado
            </button>

            <button
              type="button"
              aria-pressed={subTab === 'ranking'}
              onClick={() => setSubTab('ranking')}
              className={`px-3.5 py-1.5 rounded-lg text-[11px] font-semibold tracking-wider uppercase transition-all flex items-center gap-1.5 ${
                subTab === 'ranking'
                  ? 'bg-amber-500 text-black border border-amber-300 shadow-sm'
                  : 'text-amber-300 hover:text-[#F5F2FF] hover:bg-amber-500/15 border border-amber-500/25'
              }`}
            >
              <Trophy className="size-3.5" />
              Ranking Fantasy ({state?.leaderboard?.length || 0})
            </button>
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && showAdmin && (
              <button
                type="button"
                onClick={handleToggleFantasyLock}
                className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-[#F5F2FF] text-[11px] font-bold flex items-center gap-1.5 transition-colors"
              >
                <Shield className="size-3 text-amber-400" />
                {isLocked ? (
                  <>
                    <Unlock className="size-3" /> Abrir Mercado
                  </>
                ) : (
                  <>
                    <Lock className="size-3" /> Travar Mercado
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={fetchFantasyState}
              disabled={loading}
              className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[#F5F2FF] hover:text-white text-[11px] font-semibold flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw
                className={`size-3 ${loading ? 'animate-spin' : ''}`}
              />
              Atualizar
            </button>
          </div>
        </div>

        {/* Loading / Error State */}
        {loading && !state ? (
          <div className="flex-1 flex items-center justify-center text-sm text-[#A7A3B7] gap-2">
            <RefreshCw className="size-4 animate-spin text-amber-400" />
            Carregando mercado Fantasy CS2...
          </div>
        ) : error && !state ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center p-6">
            <div className="text-sm font-semibold text-rose-300">{error}</div>
            <button
              type="button"
              onClick={fetchFantasyState}
              className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs"
            >
              Tentar novamente
            </button>
          </div>
        ) : subTab === 'squad' ? (
          <div className="revo-fantasy-layout flex-1 min-h-0 overflow-y-auto">
            {/* 5-Player Pitch / Roster Cards */}
            <div className="revo-fantasy-roster space-y-2">
            {/* Top Budget Bar + Save CTA */}
            <div className="revo-fantasy-budget rounded-xl border border-[#332E3D] bg-[#15141D] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-lg">
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Wallet className="size-4 text-amber-400" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#F5F2FF]">
                      Orçamento Cartola CS2
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white/10 text-[11px] font-bold text-[#F5F2FF]">
                      {selectedIds.length}/{rosterSize} jogadores · Máx{' '}
                      {maxPerTeam}/time
                    </span>
                    {isLocked && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-300 text-[11px] font-semibold">
                        <Lock className="size-2.5" /> MERCADO FECHADO
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 font-mono text-xs">
                    <span className="text-[#A7A3B7]">
                      Gasto:{' '}
                      <strong className="text-white">
                        {formatMoneyFull(totalCost)}
                      </strong>
                    </span>
                    <span
                      className={`font-semibold ${
                        remainingBudget < 0
                          ? 'text-rose-400'
                          : 'text-emerald-400'
                      }`}
                    >
                      Restante: {formatMoneyFull(remainingBudget)}
                    </span>
                  </div>
                </div>

                <div className="w-full h-2.5 rounded-full bg-black/55 border border-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      remainingBudget < 0
                        ? 'bg-rose-500'
                        : budgetPercent > 90
                          ? 'bg-gradient-to-r from-amber-500 to-amber-300'
                          : 'bg-gradient-to-r from-emerald-500 to-amber-400'
                    }`}
                    style={{ width: `${budgetPercent}%` }}
                  />
                </div>
              </div>

            </div>

              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F5F2FF]">
                  <Users className="size-3.5 text-amber-400" />
                  Sua Escalação ({selectedIds.length}/{rosterSize})
                </div>
                <span className="text-[11px] text-[#A7A3B7] flex items-center gap-1">
                  <Star className="size-3 text-amber-400 fill-amber-400" />
                  Clique na estrela para escolher seu{' '}
                  <strong className="text-amber-300">
                    Capitão ({captainMultiplier}× pts)
                  </strong>
                </span>
              </div>

              <div className="revo-roster-list grid grid-cols-1 gap-2">
                {Array.from({ length: rosterSize }).map((_, idx) => {
                  const player = selectedPlayers[idx];
                  if (!player) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        className="rounded-xl border-2 border-dashed border-[#332E3D] bg-[#15141D] p-4 flex flex-col items-center justify-center text-center gap-2 min-h-[146px]"
                      >
                        <div className="size-10 rounded-full bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-300/50">
                          <Plus className="size-5" />
                        </div>
                        <div className="text-[11px] font-bold text-[#A7A3B7]">
                          Slot #{idx + 1}
                        </div>
                        <div className="text-[11px] text-[#A7A3B7]">
                          Escolha um jogador no mercado
                        </div>
                      </div>
                    );
                  }

                  const team = teams[player.teamId];
                  const isCaptain = captainId === player.id;
                  return (
                    <div key={player.id} className="revo-roster-player" data-captain={isCaptain || undefined}>
                      <button type="button" className="revo-captain" disabled={isLocked} aria-pressed={isCaptain} aria-label={`Definir ${player.nick} como capitão`} onClick={() => setCaptainId(player.id)}>
                        <Star size={14} aria-hidden="true" />
                        {isCaptain ? `C · ${captainMultiplier}×` : 'Capitão'}
                      </button>
                      <PlayerPhoto player={player} />
                      <div className="revo-roster-player-info">
                        <div><strong>{player.nick}</strong><span>{team?.short || player.teamId} · {player.role}</span></div>
                        <p>{formatMoney(player.price)}{typeof player.rating === 'number' && ` · ${player.rating.toFixed(2)} Rating`} · {playerScoreLabel(player, isCaptain ? captainMultiplier : 1)}</p>
                      </div>
                      {!isLocked && <button type="button" className="revo-roster-remove" aria-label={`Remover ${player.nick} da escalação`} onClick={() => handleRemovePlayer(player.id)}><X size={16} /></button>}
                    </div>
                  );
                })}
              </div>
              <div className="revo-roster-actions">
                <div className="px-3 py-1.5 rounded-xl bg-black/35 border border-white/10 text-center">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#A7A3B7]">
                    Pts Time
                  </div>
                  <div className="font-mono text-sm font-semibold text-emerald-400">
                    {squadScoreLabel(selectedPlayers, myTotalDraftPoints)}
                  </div>
                </div>

                {selectedIds.length > 0 && !isLocked && (
                  <button
                    type="button"
                    onClick={handleClearSquad}
                    title="Limpar escalação"
                    aria-label="Limpar escalação"
                    className="p-2.5 rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/10 hover:border-rose-400/40 text-[#A7A3B7] hover:text-rose-300 transition-colors"
                  >
                    <Trash2 className="size-4" /> Limpar
                  </button>
                )}

                <button
                  type="button"
                  disabled={!canSave}
                  onClick={handleSaveLineup}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-white/10 disabled:text-white/35 text-black font-semibold text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg transition-all cursor-pointer disabled:cursor-not-allowed"
                >
                  <Check className="size-4 stroke-[3]" />
                  {saving ? 'Salvando...' : 'Salvar escalação'}
                </button>
              </div>
            </div>

            {/* Searchable / Filterable Player Market */}
            <div className="revo-fantasy-market rounded-xl border border-[#332E3D] bg-[#15141D] overflow-hidden flex flex-col">
              <h2 className="revo-market-title">Mercado de jogadores</h2>
              {/* Market Filter Header */}
              <div className="p-3.5 border-b border-[#332E3D] bg-[#15141D] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                  <div className="relative flex-1 min-w-[180px] max-w-[280px]">
                    <Search className="size-3.5 text-[#A7A3B7] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Buscar nick ou time..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-black/45 border border-[#332E3D] text-xs text-white placeholder:text-[#A7A3B7] focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  {/* Role Filter Pills */}
                  <div className="flex items-center gap-1 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setRoleFilter('ALL')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold uppercase transition-colors ${
                        roleFilter === 'ALL'
                          ? 'bg-amber-500 text-black'
                          : 'bg-black/35 text-[#A7A3B7] hover:text-white border border-white/10'
                      }`}
                    >
                      Todas Roles
                    </button>
                    {FANTASY_ROLES.map((role) => (
                      <button
                        key={role}
                        type="button"
                        onClick={() => setRoleFilter(role)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                          roleFilter === role
                            ? 'bg-amber-500 text-black'
                            : 'bg-black/35 text-[#A7A3B7] hover:text-white border border-white/10'
                        }`}
                      >
                        {role}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <Filter className="size-3.5 text-[#A7A3B7]" />
                    <select
                      aria-label="Filtrar por equipe"
                      value={teamFilter}
                      onChange={(e) => setTeamFilter(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#15141D] border border-[#332E3D] text-xs text-[#F5F2FF] focus:outline-none focus:border-amber-400"
                    >
                      <option value="ALL">Todos os Times</option>
                      {availableTeams.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <select
                    aria-label="Ordenar jogadores"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as TSortBy)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#15141D] border border-[#332E3D] text-xs text-[#F5F2FF] focus:outline-none focus:border-amber-400"
                  >
                    <option value="price_desc">Maior Preço</option>
                    <option value="price_asc">Menor Preço</option>
                    <option value="points_desc">Mais Pontos</option>
                    <option value="rating_desc">Maior Rating</option>
                    <option value="nick_asc">Nome (A-Z)</option>
                  </select>
                </div>
              </div>

              {/* Player List Grid */}
              <div className="revo-market-list">
                <table className="revo-market-table">
                  <thead>
                    <tr>
                      <th>Jogador</th>
                      <th>Equipe</th><th>Função</th>
                      <th>Preço</th><th>Pontos</th>
                      <th>Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPlayers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-10 text-center text-xs text-[#A7A3B7]"
                        >
                          Nenhum jogador encontrado com esses filtros.
                        </td>
                      </tr>
                    ) : (
                      filteredPlayers.map((player) => {
                        const team = teams[player.teamId];
                        const isPicked = selectedIds.includes(player.id);
                        const teamFull =
                          !isPicked &&
                          (teamCounts[player.teamId] || 0) >= maxPerTeam;
                        const overBudget =
                          !isPicked && player.price > remainingBudget;
                        const rosterFull =
                          !isPicked && selectedIds.length >= rosterSize;
                        const disabled =
                          isLocked ||
                          (!isPicked && (teamFull || overBudget || rosterFull));

                        let blockReason = '';
                        if (teamFull) blockReason = `Máx ${maxPerTeam}/time`;
                        else if (overBudget) blockReason = 'Sem saldo';
                        else if (rosterFull) blockReason = 'Time cheio';

                        return (
                          <tr
                            key={player.id}
                            data-picked={isPicked || undefined}
                          >
                            <td>
                              <div className="revo-market-player">
                                <PlayerPhoto player={player} />
                                <span>{player.nick}</span>
                              </div>
                              {typeof player.rating === 'number' && (
                                <span className="revo-market-detail">
                                  {player.rating.toFixed(2)} Rating
                                </span>
                              )}
                            </td>
                            <td>
                              <span>{team?.short || player.teamId}</span>
                              </td><td className="revo-market-role">{player.role}
                            </td>
                            <td className="font-mono">
                              <span>{formatMoney(player.price)}</span>
                              </td><td className="font-mono text-emerald-400">{playerScoreLabel(player)}
                              {player.demoStats && <span className="block text-[11px] text-[#A7A3B7]">{player.demoStats.kills}/{player.demoStats.deaths}/{player.demoStats.assists} K/D/A · {player.demoStats.maps} mapa(s)</span>}
                            </td>
                            <td>
                              {isPicked ? (
                                <button
                                  type="button"
                                  disabled={isLocked}
                                  onClick={() => handleRemovePlayer(player.id)}
                                  aria-label={`Remover ${player.nick}`}
                                  className="revo-market-remove"
                                >
                                  Remover
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={disabled}
                                  onClick={() => handleAddPlayer(player)}
                                  aria-label={`Escalar ${player.nick}`}
                                  title={blockReason || 'Adicionar ao time'}
                                  className="revo-market-add"
                                >
                                  {isLocked
                                    ? 'Fechado'
                                    : blockReason || 'Escalar'}
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          /* Ranking Fantasy View + Squad Inspector */
          <div className="flex-1 min-h-0 overflow-auto p-4">
            <div className="max-w-5xl mx-auto space-y-5">
              {(state?.leaderboard || []).length > 0 ? (
                <>
                  {/* Top 3 Fantasy Podium */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                    {(state?.leaderboard || []).slice(0, 3).map((row, idx) => {
                      const captain = playerMap[row.captainId];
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
                            {squadScoreLabel(row.playerIds.map((id) => playerMap[id]).filter(Boolean), row.points)}
                          </div>
                          {captain && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/35 text-[11px] font-bold text-[#F5F2FF] flex items-center gap-1">
                              <Star className="size-2.5 fill-amber-400 text-amber-400" />
                              Cap: {captain.nick}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Inspected Friend 5-Player Squad Panel */}
                  {inspectedRow && (
                    <div className="rounded-xl border border-amber-400/60 bg-gradient-to-br from-[#15141D] to-[#15141D] p-4 space-y-3 shadow-xl">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar
                            name={inspectedRow.userName}
                            avatarUrl={inspectedRow.avatarUrl}
                            size="md"
                          />
                          <div>
                            <div className="text-sm font-semibold text-white flex items-center gap-2">
                              Escalação de {inspectedRow.userName}
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono text-xs">
                                {squadScoreLabel(inspectedRow.playerIds.map((id) => playerMap[id]).filter(Boolean), inspectedRow.points)}
                              </span>
                            </div>
                            {typeof inspectedRow.totalCost === 'number' && (
                              <div className="text-[11px] font-mono text-[#A7A3B7]">
                                Custo total:{' '}
                                {formatMoneyFull(inspectedRow.totalCost)}
                              </div>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setInspectedUserId(null)}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[#F5F2FF] hover:text-white"
                        >
                          <X className="size-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                        {(inspectedRow.playerIds || []).map((pid) => {
                          const p = playerMap[pid];
                          const team = p ? teams[p.teamId] : undefined;
                          const isCap = inspectedRow.captainId === pid;
                          return (
                            <div
                              key={pid}
                              className={`rounded-xl border p-3 flex flex-col gap-2 ${
                                isCap
                                  ? 'border-amber-400/80 bg-amber-500/15'
                                  : 'border-[#332E3D] bg-black/35'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <TeamLogo team={team} size="sm" />
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-white truncate flex items-center gap-1">
                                    {p?.nick || pid}
                                    {isCap && (
                                      <Crown className="size-3 text-amber-400 shrink-0" />
                                    )}
                                  </div>
                                  <div className="text-[11px] text-[#A7A3B7] truncate">
                                    {team?.short || p?.teamId || '—'} ·{' '}
                                    {p?.role || '—'}
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center justify-between pt-1.5 border-t border-white/10 font-mono text-[11px]">
                                <span className="text-amber-300 font-bold">
                                  {p ? formatMoney(p.price) : '—'}
                                </span>
                                <span className="text-emerald-400 font-semibold">
                                  {p ? playerScoreLabel(p, isCap ? captainMultiplier : 1) : '—'}
                                  {isCap ? ` (${captainMultiplier}×)` : ''}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Full Leaderboard Table */}
                  <div className="rounded-xl border border-[#332E3D] bg-[#15141D] overflow-hidden shadow-lg">
                    <table className="w-full text-xs">
                      <thead className="bg-[#15141D] text-[#A7A3B7] uppercase text-[11px] tracking-wider">
                        <tr>
                          <th className="text-left px-4 py-3">#</th>
                          <th className="text-left px-4 py-3">Manager</th>
                          <th className="text-left px-4 py-3">Capitão (2×)</th>
                          <th className="text-center px-3 py-3">Elenco</th>
                          <th className="text-right px-4 py-3">Pontos</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#6b3617]/40">
                        {(state?.leaderboard || []).map((row, idx) => {
                          const cap = playerMap[row.captainId];
                          const isSelected = inspectedUserId === row.userId;
                          const isMe = String(ownUserId) === row.userId;
                          return (
                            <tr
                              key={row.userId}
                              onClick={() =>
                                setInspectedUserId(
                                  isSelected ? null : row.userId
                                )
                              }
                              className={`cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-amber-500/20'
                                  : isMe
                                    ? 'bg-amber-500/10 hover:bg-amber-500/15'
                                    : 'hover:bg-amber-500/10'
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
                              <td className="px-4 py-3">
                                {cap ? (
                                  <div className="flex items-center gap-1.5">
                                    <TeamLogo
                                      team={teams[cap.teamId]}
                                      size="xs"
                                    />
                                    <span className="font-bold text-[#F5F2FF]">
                                      {cap.nick}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-[#A7A3B7]">—</span>
                                )}
                              </td>
                              <td className="px-3 py-3 text-center">
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px] font-bold text-[#F5F2FF] hover:border-amber-400/50">
                                  <Eye className="size-3" />
                                  Ver 5 jogadores
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right font-mono font-semibold text-base text-emerald-400">
                                {squadScoreLabel(row.playerIds.map((id) => playerMap[id]).filter(Boolean), row.points)}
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
                  Nenhum time Fantasy escalado ainda. Monte seu quinteto na aba{' '}
                  <strong className="text-amber-300">
                    Meu Time &amp; Mercado
                  </strong>
                  !
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }
);
