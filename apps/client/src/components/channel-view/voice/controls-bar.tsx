import { Protect } from '@/components/protect';
import { useIsCurrentVoiceChannelSelected } from '@/features/server/channels/hooks';
import { useChannelCan } from '@/features/server/hooks';
import {
  useAlwaysShowVoiceControls,
  useLeaveVoice,
  useOwnVoiceState,
  useVoice
} from '@/features/server/voice/hooks';
import { cn } from '@/lib/utils';
import { ChannelPermission, Permission } from '@sharkord/shared';
import { Button, Tooltip } from '@sharkord/ui';
import {
  HeadphoneOff,
  Headphones,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  ScreenShareOff,
  Video,
  VideoOff
} from 'lucide-react';
import { memo, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ControlToggleButton } from './control-toggle-button';
import { ReactionsButton } from './reactions-button';

type TControlsBarProps = {
  channelId: number;
};

const ControlsBar = memo(({ channelId }: TControlsBarProps) => {
  const { t } = useTranslation('sidebar');
  const {
    toggleMic,
    toggleSound,
    toggleWebcam,
    toggleScreenShare,
    isScreenShareSupported
  } = useVoice();
  const ownVoiceState = useOwnVoiceState();
  const channelCan = useChannelCan(channelId);
  const alwaysShowControls = useAlwaysShowVoiceControls();
  const isConnectedToThisChannel = useIsCurrentVoiceChannelSelected();
  const handleLeaveVoice = useLeaveVoice();

  const permissions = useMemo(
    () => ({
      canSpeak: channelCan(ChannelPermission.SPEAK),
      canWebcam: channelCan(ChannelPermission.WEBCAM),
      canShareScreen: channelCan(ChannelPermission.SHARE_SCREEN)
    }),
    [channelCan]
  );

  // the bar stays visible while sharing so the stop button is always one click away
  const barClass =
    alwaysShowControls || ownVoiceState.sharingScreen
      ? 'relative'
      : 'revo-voice-controls-autohide relative transition-opacity duration-100 md:opacity-0 md:group-hover/voice-stage:opacity-100 focus-within:opacity-100';

  if (!isConnectedToThisChannel) return null;

  const micLabel = ownVoiceState.serverMuted
    ? t('common:mutedByModerator')
    : t('muteMic');

  return (
    <div
      className={cn(
        'revo-voice-controls mx-4 mb-4 flex shrink-0 flex-wrap items-center justify-center gap-3 rounded-xl border border-[var(--revo-line-strong)] bg-card p-3',
        'sm:grid sm:grid-cols-[1fr_auto_1fr]',
        barClass
      )}
    >
      <div className="revo-voice-control-group flex items-center gap-2 sm:justify-self-start">
        <ControlToggleButton
          enabled={ownVoiceState.micMuted}
          enabledLabel={ownVoiceState.serverMuted ? micLabel : t('unmuteMic')}
          disabledLabel={micLabel}
          enabledIcon={MicOff}
          disabledIcon={Mic}
          enabledClassName="bg-red-500/20 text-red-500 hover:bg-red-500/30 hover:text-red-500"
          onClick={toggleMic}
          disabled={
            !permissions.canSpeak ||
            ownVoiceState.soundMuted ||
            ownVoiceState.serverMuted
          }
        />

        <ControlToggleButton
          enabled={ownVoiceState.soundMuted}
          enabledLabel={t('undeafen')}
          disabledLabel={t('deafen')}
          enabledIcon={HeadphoneOff}
          disabledIcon={Headphones}
          enabledClassName="bg-red-500/20 text-red-500 hover:bg-red-500/30 hover:text-red-500"
          onClick={toggleSound}
        />
      </div>

      <div className="revo-voice-control-group flex items-center gap-2">
        <ControlToggleButton
          enabled={ownVoiceState.webcamEnabled}
          enabledLabel={t('turnOffCamera')}
          disabledLabel={t('turnOnCamera')}
          enabledIcon={Video}
          disabledIcon={VideoOff}
          enabledClassName="bg-green-500/20 text-green-500 hover:bg-green-500/30 hover:text-green-500"
          onClick={toggleWebcam}
          disabled={!permissions.canWebcam}
        />

        {isScreenShareSupported && (
          <ControlToggleButton
            enabled={ownVoiceState.sharingScreen}
            enabledLabel={t('stopScreenShare')}
            disabledLabel={t('startScreenShare')}
            enabledText={t('stopSharingLong')}
            enabledIcon={ScreenShareOff}
            disabledIcon={MonitorUp}
            enabledClassName="bg-[var(--revo-accent)] text-[var(--revo-on-accent)] hover:bg-[var(--revo-accent-soft)] hover:text-[var(--revo-on-accent)] dark:hover:bg-[var(--revo-accent-soft)]"
            onClick={toggleScreenShare}
            disabled={!permissions.canShareScreen}
          />
        )}

        <Protect permission={Permission.SEND_VOICE_REACTION}>
          <ReactionsButton />
        </Protect>
      </div>

      <div className="flex items-center sm:justify-self-end">
        <Tooltip content={t('disconnectVoice')}>
          <Button
            className={cn(
              'inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-lg border border-[#ef4444] px-3',
              'text-[#ffdad7] transition-colors',
              'bg-[#410004] hover:bg-[#ef4444] hover:text-[var(--revo-bg-deep)]'
            )}
            onClick={handleLeaveVoice}
            aria-label={t('disconnectVoice')}
          >
            <PhoneOff className="size-4" />
            <span className="text-xs font-semibold">{t('leaveCall')}</span>
          </Button>
        </Tooltip>
      </div>
    </div>
  );
});

export { ControlsBar };
