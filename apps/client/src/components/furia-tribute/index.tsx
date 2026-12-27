import { cn } from '@/lib/utils';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

type TFuriaTributeProps = {
  variant?: 'hero' | 'strip' | 'splash';
  className?: string;
};

type TPlayer = {
  nick: string;
  photo: string;
  focus: string;
};

// photos from liquipedia, resized into public/furia
const PLAYERS: TPlayer[] = [
  { nick: 'KSCERATO', photo: '/furia/kscerato.webp', focus: '45% 40%' },
  { nick: 'yuurih', photo: '/furia/yuurih.webp', focus: '62% 35%' },
  { nick: 'molodoy', photo: '/furia/molodoy.webp', focus: '62% 38%' },
  { nick: 'YEKINDAR', photo: '/furia/yekindar.webp', focus: '60% 32%' }
];

const FALLEN_FOCUS = '56% 30%';

const Roster = memo(() => {
  const { t } = useTranslation('common');

  return (
    <ul className="revo-furia-roster" aria-label={t('furiaRoster')}>
      <li className="revo-furia-player is-captain">
        <span className="revo-furia-face">
          <img
            src="/furia/fallen.webp"
            alt="FalleN"
            style={{
              objectPosition: FALLEN_FOCUS,
              transformOrigin: FALLEN_FOCUS
            }}
          />
        </span>
        <span>FalleN</span>
        <small>{t('furiaProfessor')}</small>
      </li>
      {PLAYERS.map((player) => (
        <li key={player.nick} className="revo-furia-player">
          <span className="revo-furia-face">
            <img
              src={player.photo}
              alt={player.nick}
              style={{
                objectPosition: player.focus,
                transformOrigin: player.focus
              }}
              loading="lazy"
            />
          </span>
          <span>{player.nick}</span>
        </li>
      ))}
    </ul>
  );
});

// championship tribute shown everywhere while the furia theme is active
const FuriaTribute = memo(
  ({ variant = 'strip', className }: TFuriaTributeProps) => {
    const { t } = useTranslation('common');

    if (variant === 'strip') {
      return (
        <div className={cn('revo-furia-strip', className)} role="note">
          <img
            src="/furia/furia-mark.webp"
            alt="FURIA"
            className="revo-furia-strip-mark"
          />
          <div className="flex min-w-0 flex-1 flex-col leading-tight">
            <strong className="truncate">{t('furiaChampion')}</strong>
            <span className="truncate">{t('furiaTribute')}</span>
          </div>
          <img
            src="/furia/fallen.webp"
            alt="FalleN"
            className="revo-furia-strip-avatar"
            style={{
              objectPosition: FALLEN_FOCUS,
              transformOrigin: FALLEN_FOCUS
            }}
          />
        </div>
      );
    }

    if (variant === 'splash') {
      return (
        <div className={cn('revo-furia-splash', className)} role="note">
          <img src="/furia/team.webp" alt="" className="revo-furia-bg" />
          <div className="revo-furia-shade" />
          <div className="revo-furia-splash-content">
            <img
              src="/furia/furia-logo.webp"
              alt="FURIA"
              className="revo-furia-splash-logo"
            />
            <strong className="revo-furia-title">{t('furiaChampion')}</strong>
            <span className="revo-furia-subtitle">{t('furiaTribute')}</span>
          </div>
        </div>
      );
    }

    return (
      <section className={cn('revo-furia-hero', className)} role="note">
        <img
          src="/furia/fallen.webp"
          alt=""
          className="revo-furia-bg"
          style={{ objectPosition: FALLEN_FOCUS }}
        />
        <div className="revo-furia-shade" />
        <div className="revo-furia-hero-content">
          <img
            src="/furia/furia-logo.webp"
            alt="FURIA"
            className="revo-furia-hero-logo"
          />
          <div className="flex min-w-0 flex-col gap-1">
            <span className="revo-furia-kicker">{t('furiaKicker')}</span>
            <strong className="revo-furia-title">{t('furiaChampion')}</strong>
            <span className="revo-furia-subtitle">{t('furiaTribute')}</span>
            <span className="revo-furia-goat">{t('furiaGoat')}</span>
          </div>
        </div>
        <Roster />
        <small className="revo-furia-credit">{t('furiaPhotoCredit')}</small>
      </section>
    );
  }
);

export { FuriaTribute };
