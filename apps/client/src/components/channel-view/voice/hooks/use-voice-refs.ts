import { useDevices } from '@/components/devices-provider/hooks/use-devices';
import { useVolumeControl } from '@/components/voice-provider/volume-control-context';
import { useIsOwnUser } from '@/features/server/users/hooks';
import { useVoice } from '@/features/server/voice/hooks';
import { applyAudioOutputDevice } from '@/helpers/audio-output';
import { StreamKind } from '@sharkord/shared';
import { useEffect, useMemo } from 'react';

type TBoostPipeline = {
  ctx: AudioContext;
  source: MediaStreamAudioSourceNode;
  gain: GainNode;
  dest: MediaStreamAudioDestinationNode;
  sourceStream: MediaStream;
  keepAliveEl: HTMLAudioElement;
};

const boostPipelines = new WeakMap<HTMLAudioElement, TBoostPipeline>();

const destroyBoostPipeline = (
  audioEl: HTMLAudioElement,
  pipeline: TBoostPipeline
) => {
  try {
    pipeline.keepAliveEl.pause();
    pipeline.keepAliveEl.srcObject = null;
    pipeline.source.disconnect();
    pipeline.gain.disconnect();
    pipeline.ctx.close().catch(() => {});
  } catch {
    // ignore cleanup errors
  }
  boostPipelines.delete(audioEl);
};

const applyBoostedAudio = (
  audioEl: HTMLAudioElement,
  stream: MediaStream,
  volumePercent: number,
  muted: boolean,
  playbackId?: string
) => {
  const safeVol = Number.isFinite(volumePercent)
    ? Math.max(0, Math.min(300, volumePercent))
    : 100;

  if (safeVol <= 100) {
    const existing = boostPipelines.get(audioEl);
    if (existing) {
      destroyBoostPipeline(audioEl, existing);
    }

    if (audioEl.srcObject !== stream) {
      audioEl.srcObject = stream;
      audioEl.play().catch(() => {});
    }
    audioEl.volume = safeVol / 100;
  } else {
    let pipeline = boostPipelines.get(audioEl);
    if (!pipeline || pipeline.sourceStream !== stream) {
      if (pipeline) {
        destroyBoostPipeline(audioEl, pipeline);
      }
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        const ctx = new AudioCtx();
        // Chromium/WebView2 bug: remote WebRTC MediaStreams stop pumping audio
        // into MediaStreamAudioSourceNode unless an <audio muted> element holds
        // and plays the original stream.
        const keepAliveEl = document.createElement('audio');
        keepAliveEl.muted = true;
        keepAliveEl.srcObject = stream;
        keepAliveEl.play().catch(() => {});

        const source = ctx.createMediaStreamSource(stream);
        const gain = ctx.createGain();
        const dest = ctx.createMediaStreamDestination();
        source.connect(gain);
        gain.connect(dest);
        pipeline = {
          ctx,
          source,
          gain,
          dest,
          sourceStream: stream,
          keepAliveEl
        };
        boostPipelines.set(audioEl, pipeline);
      } catch {
        // Fallback if AudioContext fails
        if (audioEl.srcObject !== stream) {
          audioEl.srcObject = stream;
          audioEl.play().catch(() => {});
        }
        audioEl.volume = 1;
      }
    }

    if (pipeline) {
      if (pipeline.ctx.state === 'suspended') {
        pipeline.ctx.resume().catch(() => {});
      }
      pipeline.gain.gain.value = safeVol / 100;
      if (audioEl.srcObject !== pipeline.dest.stream) {
        audioEl.srcObject = pipeline.dest.stream;
        audioEl.play().catch(() => {});
      }
      audioEl.volume = 1;
    }
  }

  audioEl.muted = muted;
  applyAudioOutputDevice(audioEl, playbackId);
};

const useVoiceRefs = (
  remoteId: number,
  externalStream?: { pluginId: string; streamKey: string }
) => {
  const isExternalStream = !!externalStream;
  const {
    remoteUserStreams,
    externalStreams,
    localVideoStream,
    localScreenShareStream,
    ownVoiceState,
    getOrCreateRefs
  } = useVoice();
  // an external stream has no owner, and its id is not from the user id space
  const isOwnUser = useIsOwnUser(isExternalStream ? null : remoteId);
  const {
    getVolume,
    getUserVolumeKey,
    getUserScreenVolumeKey,
    getExternalVolumeKey
  } = useVolumeControl();
  const { devices } = useDevices();

  const {
    videoRef,
    audioRef,
    screenShareRef,
    screenShareAudioRef,
    externalAudioRef,
    externalVideoRef
  } = getOrCreateRefs(remoteId, isExternalStream);

  const videoStream = useMemo(() => {
    if (isOwnUser) return localVideoStream;

    return remoteUserStreams[remoteId]?.[StreamKind.VIDEO];
  }, [remoteUserStreams, remoteId, isOwnUser, localVideoStream]);

  const audioStream = useMemo(() => {
    if (isOwnUser) return undefined;

    return remoteUserStreams[remoteId]?.[StreamKind.AUDIO];
  }, [remoteUserStreams, remoteId, isOwnUser]);

  const screenShareStream = useMemo(() => {
    if (isOwnUser) return localScreenShareStream;

    return remoteUserStreams[remoteId]?.[StreamKind.SCREEN];
  }, [remoteUserStreams, remoteId, isOwnUser, localScreenShareStream]);

  const screenShareAudioStream = useMemo(() => {
    if (isOwnUser) return undefined;

    return remoteUserStreams[remoteId]?.[StreamKind.SCREEN_AUDIO];
  }, [remoteUserStreams, remoteId, isOwnUser]);

  const externalAudioStream = useMemo(
    () => externalStreams[remoteId]?.audioStream,
    [externalStreams, remoteId]
  );

  const externalVideoStream = useMemo(
    () => externalStreams[remoteId]?.videoStream,
    [externalStreams, remoteId]
  );

  const userVolumeKey = getUserVolumeKey(remoteId);
  const userVolume = getVolume(userVolumeKey);

  const userScreenVolumeKey = getUserScreenVolumeKey(remoteId);
  const userScreenVolume = getVolume(userScreenVolumeKey);

  const externalVolumeKey = externalStream
    ? getExternalVolumeKey(externalStream.pluginId, externalStream.streamKey)
    : null;

  const externalVolume = externalVolumeKey ? getVolume(externalVolumeKey) : 100;

  useEffect(() => {
    if (!videoStream || !videoRef.current) return;

    videoRef.current.srcObject = videoStream;
  }, [videoStream, videoRef]);

  useEffect(() => {
    if (!audioStream || !audioRef.current) return;

    applyBoostedAudio(
      audioRef.current,
      audioStream,
      userVolume,
      ownVoiceState.soundMuted,
      devices.playbackId
    );
  }, [
    audioStream,
    audioRef,
    userVolume,
    devices.playbackId,
    ownVoiceState.soundMuted
  ]);

  useEffect(() => {
    if (!screenShareAudioStream || !screenShareAudioRef.current) return;

    applyBoostedAudio(
      screenShareAudioRef.current,
      screenShareAudioStream,
      userScreenVolume,
      ownVoiceState.soundMuted,
      devices.playbackId
    );
  }, [
    screenShareAudioStream,
    screenShareAudioRef,
    userScreenVolume,
    devices.playbackId,
    ownVoiceState.soundMuted
  ]);

  useEffect(() => {
    if (!screenShareStream || !screenShareRef.current) return;

    if (screenShareRef.current.srcObject !== screenShareStream) {
      screenShareRef.current.srcObject = screenShareStream;
    }
  }, [screenShareStream, screenShareRef]);

  useEffect(() => {
    if (!externalAudioStream || !externalAudioRef.current) return;

    applyBoostedAudio(
      externalAudioRef.current,
      externalAudioStream,
      externalVolume,
      ownVoiceState.soundMuted,
      devices.playbackId
    );
  }, [
    externalAudioStream,
    externalAudioRef,
    externalVolume,
    devices.playbackId,
    ownVoiceState.soundMuted
  ]);

  useEffect(() => {
    if (!externalVideoStream || !externalVideoRef.current) return;

    if (externalVideoRef.current.srcObject !== externalVideoStream) {
      externalVideoRef.current.srcObject = externalVideoStream;
    }
  }, [externalVideoStream, externalVideoRef]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = ownVoiceState.soundMuted;
    }

    if (screenShareAudioRef.current) {
      screenShareAudioRef.current.muted = ownVoiceState.soundMuted;
    }

    if (externalAudioRef.current) {
      externalAudioRef.current.muted = ownVoiceState.soundMuted;
    }
  }, [
    ownVoiceState.soundMuted,
    audioRef,
    screenShareAudioRef,
    externalAudioRef,
    audioStream,
    screenShareAudioStream,
    externalAudioStream
  ]);

  return {
    videoRef,
    audioRef,
    screenShareRef,
    screenShareAudioRef,
    externalAudioRef,
    externalVideoRef,
    hasAudioStream: !!audioStream,
    hasVideoStream: !!videoStream,
    hasScreenShareStream: !!screenShareStream,
    hasScreenShareAudioStream: !!screenShareAudioStream,
    hasExternalAudioStream: !!externalAudioStream,
    hasExternalVideoStream: !!externalVideoStream
  };
};

export { useVoiceRefs };
