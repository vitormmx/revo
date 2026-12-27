import { useAudioLevel } from '@/components/channel-view/voice/hooks/use-audio-level';
import { VoiceProviderContext } from '@/components/voice-provider';
import { requestConfirmation } from '@/features/dialogs/actions';
import type { IRootState } from '@/features/store';
import { StreamKind } from '@sharkord/shared';
import { useCallback, useContext, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { useIsOwnUser } from '../users/hooks';
import { leaveVoice } from './actions';
import {
  alwaysShowVoiceControlsSelector,
  hideNonVideoParticipantsSelector,
  hideOwnScreenShareSelector,
  ownVoiceStateSelector,
  pinnedCardSelector,
  showUserBannersInVoiceSelector,
  voiceChannelActiveSinceSelector,
  voiceChannelAudioExternalStreamsSelector,
  voiceChannelExternalStreamsListSelector,
  voiceMoveTargetChannelIdSelector,
  voiceReactionsSelector
} from './selectors';

export const useVoiceChannelExternalStreamsList = (channelId: number) =>
  useSelector((state: IRootState) =>
    voiceChannelExternalStreamsListSelector(state, channelId)
  );

export const useVoiceChannelActiveSince = (channelId: number) =>
  useSelector((state: IRootState) =>
    voiceChannelActiveSinceSelector(state, channelId)
  );

export const useVoiceChannelAudioExternalStreams = (channelId: number) =>
  useSelector((state: IRootState) =>
    voiceChannelAudioExternalStreamsSelector(state, channelId)
  );

export const useVoice = () => {
  const context = useContext(VoiceProviderContext);

  if (!context) {
    throw new Error(
      'useVoice must be used within a MediasoupProvider component'
    );
  }

  return context;
};

export const useOwnVoiceState = () => useSelector(ownVoiceStateSelector);

// leaving the call also ends an active screen share, which people used to hit
// by accident while looking for the stop sharing button, so ask first
export const useLeaveVoice = () => {
  const { t } = useTranslation('sidebar');
  const { sharingScreen } = useOwnVoiceState();

  return useCallback(async () => {
    if (sharingScreen) {
      const confirmed = await requestConfirmation({
        title: t('leaveWhileSharingTitle'),
        message: t('leaveWhileSharingMsg'),
        confirmLabel: t('leaveCall'),
        variant: 'danger'
      });

      if (!confirmed) return;
    }

    leaveVoice({ reason: 'user_disconnect_button' });
  }, [sharingScreen, t]);
};

export const usePinnedCard = () => useSelector(pinnedCardSelector);

export const useVoiceMoveTargetChannelId = () =>
  useSelector(voiceMoveTargetChannelIdSelector);

export const useVoiceReactions = (userId: number) =>
  useSelector((state: IRootState) => voiceReactionsSelector(state, userId));

export const useHideNonVideoParticipants = () =>
  useSelector(hideNonVideoParticipantsSelector);

export const useShowUserBannersInVoice = () =>
  useSelector(showUserBannersInVoiceSelector);

export const useHideOwnScreenShare = () =>
  useSelector(hideOwnScreenShareSelector);

export const useAlwaysShowVoiceControls = () =>
  useSelector(alwaysShowVoiceControlsSelector);

export const useSpeakingState = (userId: number) => {
  const { remoteUserStreams, localAudioStream } = useVoice();
  const isOwnUser = useIsOwnUser(userId);

  const audioStream = useMemo(() => {
    if (isOwnUser) return localAudioStream;

    return remoteUserStreams[userId]?.[StreamKind.AUDIO];
  }, [remoteUserStreams, userId, isOwnUser, localAudioStream]);

  const { micMuted } = useOwnVoiceState();
  const { isSpeaking, speakingEffectClass } = useAudioLevel(audioStream);

  const isOwnUserAndSpeaking = isOwnUser && isSpeaking && !micMuted;
  const isActivelySpeaking = isOwnUserAndSpeaking || (!isOwnUser && isSpeaking);

  return { isActivelySpeaking, speakingEffectClass };
};
