import { setDmsOpen } from '@/features/server/actions';
import { setSelectedChannelId } from '@/features/server/channels/actions';
import {
  useChannelById,
  useCurrentVoiceChannelId,
  useIsCurrentVoiceChannelSelected
} from '@/features/server/channels/hooks';
import { useChannelCan, useDmsOpen } from '@/features/server/hooks';
import { useThreadsOpen } from '@/features/server/threads/hooks';
import { useLeaveVoice, useVoice } from '@/features/server/voice/hooks';
import { cn } from '@/lib/utils';
import { ChannelPermission } from '@sharkord/shared';
import { Button } from '@sharkord/ui';
import {
  HeadphoneOff,
  Headphones,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  ScreenShareOff
} from 'lucide-react';
import { memo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';

const STATUS_KEYS = {
  connected: 'voiceConnected',
  connecting: 'voiceConnecting',
  failed: 'voiceFailed',
  disconnected: 'voiceDisconnected'
} as const;

const MobileVoiceBar = memo(() => {
  const { t } = useTranslation('sidebar');
  const channelId = useCurrentVoiceChannelId();
  const channel = useChannelById(channelId ?? 0);
  const channelCan = useChannelCan(channelId);
  const {
    ownVoiceState,
    toggleMic,
    toggleSound,
    toggleScreenShare,
    isScreenShareSupported,
    connectionStatus
  } = useVoice();
  const handleLeaveVoice = useLeaveVoice();
  const isCurrentVoiceChannelSelected = useIsCurrentVoiceChannelSelected();
  const dmsOpen = useDmsOpen();
  const threadsOpen = useThreadsOpen();

  const handleOpenCall = useCallback(() => {
    if (!channelId) return;

    setDmsOpen(false);
    setSelectedChannelId(channelId);
  }, [channelId]);

  // the call stage already has the full controls bar, no need to stack a second one
  const isViewingCall =
    isCurrentVoiceChannelSelected && !dmsOpen && !threadsOpen;

  if (!channelId || isViewingCall) return null;

  const { micMuted, soundMuted, serverMuted, sharingScreen } = ownVoiceState;
  let micTitle = micMuted ? t('unmuteMic') : t('muteMic');

  if (serverMuted) {
    micTitle = t('common:mutedByModerator');
  }

  const soundTitle = soundMuted ? t('undeafen') : t('deafen');
  const screenTitle = sharingScreen
    ? t('stopScreenShare')
    : t('startScreenShare');
  const status = sharingScreen
    ? t('youAreSharing')
    : t(STATUS_KEYS[connectionStatus] ?? 'voiceDisconnected');

  return (
    <div className="flex min-h-12 shrink-0 items-center gap-1 border-b border-border bg-card px-2 md:hidden">
      <button
        type="button"
        className="min-w-0 flex-1 rounded-md px-2 text-left focus-visible:outline-2"
        onClick={handleOpenCall}
      >
        <span className="block truncate text-sm font-semibold">
          {channel?.name ?? status}
        </span>
        <span
          className={cn(
            'block truncate text-xs',
            sharingScreen
              ? 'text-[var(--revo-accent-soft)]'
              : 'text-muted-foreground'
          )}
        >
          {status}
        </span>
      </button>
      <Button
        variant="ghost"
        size="icon"
        className={cn('size-11 shrink-0', micMuted && 'text-red-400')}
        onClick={toggleMic}
        aria-label={micTitle}
        aria-pressed={micMuted}
        title={micTitle}
        disabled={
          !channelCan(ChannelPermission.SPEAK) || soundMuted || serverMuted
        }
      >
        {micMuted ? <MicOff className="size-4" /> : <Mic className="size-4" />}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className={cn('size-11 shrink-0', soundMuted && 'text-red-400')}
        onClick={toggleSound}
        aria-label={soundTitle}
        aria-pressed={soundMuted}
        title={soundTitle}
      >
        {soundMuted ? (
          <HeadphoneOff className="size-4" />
        ) : (
          <Headphones className="size-4" />
        )}
      </Button>
      {isScreenShareSupported && (
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            'size-11 shrink-0',
            sharingScreen &&
              'bg-[var(--revo-accent)] text-[var(--revo-on-accent)] hover:bg-[var(--revo-accent-soft)] hover:text-[var(--revo-on-accent)] dark:hover:bg-[var(--revo-accent-soft)]'
          )}
          onClick={toggleScreenShare}
          aria-label={screenTitle}
          aria-pressed={sharingScreen}
          title={screenTitle}
          disabled={!channelCan(ChannelPermission.SHARE_SCREEN)}
        >
          {sharingScreen ? (
            <ScreenShareOff className="size-4" />
          ) : (
            <MonitorUp className="size-4" />
          )}
        </Button>
      )}
      <div className="mx-1 h-6 border-r border-border" />
      <Button
        variant="ghost"
        size="icon"
        className="size-11 shrink-0 text-red-400"
        onClick={handleLeaveVoice}
        aria-label={t('disconnectVoice')}
        title={t('disconnectVoice')}
      >
        <PhoneOff className="size-4" />
      </Button>
    </div>
  );
});

export { MobileVoiceBar };
