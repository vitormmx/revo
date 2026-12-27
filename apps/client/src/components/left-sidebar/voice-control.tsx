import { useVoiceStats } from '@/components/voice-provider/stats-context';
import {
  useChannelById,
  useCurrentVoiceChannelId
} from '@/features/server/channels/hooks';
import { useChannelCan } from '@/features/server/hooks';
import { useLeaveVoice, useVoice } from '@/features/server/voice/hooks';
import { cn } from '@/lib/utils';
import { ChannelPermission, PluginSlot } from '@sharkord/shared';
import { Button, Tooltip } from '@sharkord/ui';
import {
  AlertTriangle,
  Loader2,
  MonitorUp,
  PhoneOff,
  ScreenShareOff,
  Video,
  VideoOff,
  Wifi,
  WifiOff
} from 'lucide-react';
import { memo, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalAudioStreams } from '../channel-view/voice/external-audio-streams';
import { VoiceAudioStreams } from '../channel-view/voice/voice-audio-streams';
import { PluginSlotRenderer } from '../plugin-slot-renderer';
import { StatsPopover } from './stats-popover';

const VoiceControl = memo(() => {
  const { t } = useTranslation('sidebar');
  const voiceChannelId = useCurrentVoiceChannelId();
  const channelCan = useChannelCan(voiceChannelId);
  const channel = useChannelById(voiceChannelId ?? 0);
  const {
    ownVoiceState,
    toggleWebcam,
    toggleScreenShare,
    connectionStatus,
    isScreenShareSupported
  } = useVoice();
  const handleLeaveVoice = useLeaveVoice();
  const stats = useVoiceStats();
  const rtt = Math.round(stats?.producer?.rtt || stats?.consumer?.rtt || 0);

  const connectionInfo = useMemo(() => {
    switch (connectionStatus) {
      case 'connecting':
        return {
          icon: <Loader2 className="h-4 w-4 animate-spin" />,
          text: t('voiceConnecting'),
          color: 'text-yellow-500'
        };
      case 'connected':
        return {
          icon: <Wifi className="h-4 w-4 text-green-600" />,
          text: t('voiceConnected'),
          color: 'text-green-600'
        };
      case 'failed':
        return {
          icon: <AlertTriangle className="h-4 w-4 text-red-500" />,
          text: t('voiceFailed'),
          color: 'text-red-500'
        };
      case 'disconnected':
      default:
        return {
          icon: <WifiOff className="h-4 w-4 text-red-500" />,
          text: t('voiceDisconnected'),
          color: 'text-red-500'
        };
    }
  }, [connectionStatus, t]);

  const pluginSlotProps = useMemo(
    () => (voiceChannelId ? { channelId: voiceChannelId } : undefined),
    [voiceChannelId]
  );

  if (!voiceChannelId) {
    return null;
  }

  const { webcamEnabled, sharingScreen } = ownVoiceState;
  const cameraTitle = webcamEnabled ? t('turnOffCamera') : t('turnOnCamera');
  const screenTitle = sharingScreen
    ? t('stopScreenShare')
    : t('startScreenShare');

  return (
    <>
      <VoiceAudioStreams channelId={voiceChannelId} />
      <ExternalAudioStreams channelId={voiceChannelId} />
      <div className="revo-voice-dock border-t border-border">
        <StatsPopover>
          <div className="flex items-center px-3 py-1.5 gap-2 bg-secondary/50 cursor-pointer hover:bg-secondary/60 transition-colors">
            {connectionInfo.icon}
            <div className="flex min-w-0 flex-col">
              <span
                className={cn('text-xs font-semibold', connectionInfo.color)}
              >
                {connectionInfo.text}
              </span>
              <span className="min-w-0 truncate text-[11px] text-muted-foreground">
                {channel?.name}
              </span>
            </div>
            {rtt > 0 && (
              <span
                className={cn(
                  'ml-auto text-[11px] font-mono',
                  rtt < 80
                    ? 'text-green-400'
                    : rtt < 150
                      ? 'text-yellow-400'
                      : 'text-red-400'
                )}
              >
                {rtt} ms
              </span>
            )}
          </div>
        </StatsPopover>

        {sharingScreen && (
          <div
            className="revo-sharing-banner mx-3 mb-2flex items-center gap-2 rounded-md border border-[var(--revo-accent)]/50 bg-[var(--revo-accent)]/10 px-2 py-1.5"
            role="status"
          >
            <span className="size-2 shrink-0 rounded-full bg-[#ef4444] motion-safe:animate-pulse" />
            <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">
              {t('youAreSharing')}
            </span>
          </div>
        )}

        <div className="flex items-center gap-1 px-2 py-2">
          <Tooltip content={cameraTitle}>
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                'h-9 min-w-0 flex-1 gap-1 px-1.5 text-xs transition-colors duration-100 has-[>svg]:px-1.5',
                webcamEnabled
                  ? 'bg-green-500/15 text-green-400 hover:bg-green-500/25 hover:text-green-300 dark:hover:bg-green-500/25'
                  : 'bg-secondary text-muted-foreground hover:bg-secondary/80 hover:text-foreground'
              )}
              onClick={toggleWebcam}
              aria-label={cameraTitle}
              aria-pressed={webcamEnabled}
              disabled={!channelCan(ChannelPermission.WEBCAM)}
            >
              {webcamEnabled ? (
                <Video className="size-4 shrink-0" />
              ) : (
                <VideoOff className="size-4 shrink-0" />
              )}
              <span className="truncate">{t('cameraShort')}</span>
            </Button>
          </Tooltip>

          {isScreenShareSupported && (
            <Tooltip content={screenTitle}>
              <Button
                variant="ghost"
                size="sm"
                className={cn(
                  'h-9 min-w-0 flex-1 gap-1 px-1.5 text-xs transition-colors duration-100 has-[>svg]:px-1.5',
                  sharingScreen
                    ? 'bg-[var(--revo-accent)] text-[var(--revo-on-accent)] hover:bg-[var(--revo-accent-soft)] hover:text-[var(--revo-on-accent)] dark:hover:bg-[var(--revo-accent-soft)]'
                    : 'bg-secondary text-muted-foreground hover:bg-secondary/80 hover:text-foreground'
                )}
                onClick={toggleScreenShare}
                aria-label={screenTitle}
                aria-pressed={sharingScreen}
                disabled={!channelCan(ChannelPermission.SHARE_SCREEN)}
              >
                {sharingScreen ? (
                  <ScreenShareOff className="size-4 shrink-0" />
                ) : (
                  <MonitorUp className="size-4 shrink-0" />
                )}
                <span className="truncate">
                  {sharingScreen ? t('stopSharingShort') : t('screenShort')}
                </span>
              </Button>
            </Tooltip>
          )}

          <PluginSlotRenderer
            slotId={PluginSlot.VOICE_CONTROLS}
            props={pluginSlotProps}
          />

          <Tooltip content={t('disconnectVoice')}>
            <Button
              variant="ghost"
              size="icon"
              className="ml-1.5 size-9 shrink-0 border border-red-500/40 text-red-400 hover:bg-red-500/20 hover:text-red-300"
              onClick={handleLeaveVoice}
              aria-label={t('disconnectVoice')}
            >
              <PhoneOff className="size-4" />
            </Button>
          </Tooltip>
        </div>
      </div>
    </>
  );
});

export { VoiceControl };
