import { memo, useState } from 'react';
import type { TMatch, TTeam } from './types';

export const TeamLogo = memo(
  ({
    team,
    size = 'md',
    className = ''
  }: {
    team?: TTeam;
    size?: 'xs' | 'sm' | 'md' | 'lg';
    className?: string;
  }) => {
    const [err, setErr] = useState(false);
    const dim =
      size === 'xs'
        ? 'size-4'
        : size === 'sm'
          ? 'size-6'
          : size === 'lg'
            ? 'size-10'
            : 'size-8';

    if (!team) {
      return (
        <div
          className={`${dim} rounded-lg bg-black/40 border border-amber-500/20 flex items-center justify-center text-[11px] font-bold text-[#A7A3B7] shrink-0 ${className}`}
        >
          ?
        </div>
      );
    }

    if (!err && team.logo) {
      return (
        <img
          src={team.logo}
          alt={team.name}
          onError={() => setErr(true)}
          className={`${dim} object-contain shrink-0 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)] ${className}`}
        />
      );
    }

    return (
      <div
        className={`${dim} rounded-lg flex items-center justify-center font-semibold text-[11px] shrink-0 border border-white/15 ${className}`}
        style={{ backgroundColor: `${team.color}30`, color: team.color }}
      >
        {team.short.slice(0, 4)}
      </div>
    );
  }
);

export const UserAvatar = memo(
  ({
    name,
    avatarUrl,
    size = 'sm',
    ringClass = 'border-amber-400/50'
  }: {
    name: string;
    avatarUrl?: string | null;
    size?: 'sm' | 'md' | 'lg';
    ringClass?: string;
  }) => {
    const [err, setErr] = useState(false);
    const dim =
      size === 'lg'
        ? 'size-14 text-lg'
        : size === 'md'
          ? 'size-9 text-xs'
          : 'size-7 text-[11px]';

    if (avatarUrl && !err) {
      return (
        <img
          src={avatarUrl}
          alt={name}
          onError={() => setErr(true)}
          className={`${dim} rounded-full object-cover border-2 ${ringClass} shrink-0 shadow`}
        />
      );
    }

    return (
      <div
        className={`${dim} rounded-full bg-amber-500/20 border-2 ${ringClass} flex items-center justify-center font-semibold text-[#F5F2FF] shrink-0`}
      >
        {name.slice(0, 2).toUpperCase()}
      </div>
    );
  }
);

export const MatchRow = memo(
  ({ match, teams }: { match: TMatch; teams: Record<string, TTeam> }) => {
    const ta = teams[match.a];
    const tb = teams[match.b];
    const hasScore =
      typeof match.sa === 'number' && typeof match.sb === 'number';
    const aWon = hasScore && (match.sa ?? 0) > (match.sb ?? 0);
    const bWon = hasScore && (match.sb ?? 0) > (match.sa ?? 0);

    return (
      <div
        className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg border transition-colors ${
          match.live
            ? 'bg-red-950/45 border-red-500/55 shadow-[0_0_12px_rgba(239,68,68,0.18)]'
            : 'bg-[#15141D] border-[#332E3D] hover:border-amber-500/40'
        }`}
      >
        <div
          className={`flex items-center gap-1.5 min-w-0 flex-1 ${
            bWon ? 'opacity-45' : ''
          }`}
          title={ta?.name || match.a}
        >
          <TeamLogo team={ta} size="sm" />
          <span
            className={`truncate text-[11px] ${
              aWon ? 'font-semibold text-white' : 'font-semibold text-[#A7A3B7]'
            }`}
          >
            {ta?.short || match.a}
          </span>
        </div>

        {match.live ? (
          <div className="flex items-center gap-1 shrink-0">
            {hasScore && (
              <span className="font-mono text-[11px] font-semibold text-white">
                {match.sa}:{match.sb}
              </span>
            )}
            <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[11px] font-semibold tracking-wider animate-pulse">
              LIVE
            </span>
          </div>
        ) : hasScore ? (
          <span className="px-1.5 py-0.5 rounded bg-black/35 font-mono text-[11px] font-semibold text-[#F5F2FF] shrink-0">
            {match.sa}:{match.sb}
          </span>
        ) : (
          <span className="text-[11px] font-semibold text-[#A7A3B7] shrink-0">
            vs
          </span>
        )}

        <div
          className={`flex items-center justify-end gap-1.5 min-w-0 flex-1 ${
            aWon ? 'opacity-45' : ''
          }`}
          title={tb?.name || match.b}
        >
          <span
            className={`truncate text-[11px] ${
              bWon ? 'font-semibold text-white' : 'font-semibold text-[#A7A3B7]'
            }`}
          >
            {tb?.short || match.b}
          </span>
          <TeamLogo team={tb} size="sm" />
        </div>
      </div>
    );
  }
);

export const formatMoney = (value: number): string => {
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `$${m % 1 === 0 ? m.toFixed(0) : m.toFixed(2)}M`;
  }
  if (value >= 1_000) {
    return `$${Math.round(value / 1_000)}k`;
  }
  return `$${value}`;
};

export const formatMoneyFull = (value: number): string => {
  return `$${value.toLocaleString('en-US')}`;
};
