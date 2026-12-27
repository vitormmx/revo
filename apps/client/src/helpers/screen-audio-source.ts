type TAppAudioBridge = {
  getAudioSource?: () => Promise<string>;
  setAudioSource?: (id: string) => Promise<void>;
  captureAppAudio?: (pid: number, video: MediaStreamTrack) => Promise<MediaStreamTrack>;
};
const bridge = () => (window as Window & { __revoDesktop?: TAppAudioBridge }).__revoDesktop;
let requested: string | undefined;
let pending: Promise<void> = Promise.resolve();

export function selectScreenAudio(id: string) {
  requested = id;
  pending = bridge()?.setAudioSource?.(id) ?? Promise.resolve();
  return pending;
}
export async function getScreenAudioSource() {
  try {
    await pending;
    if (requested !== undefined) return requested;
    const desktop = bridge();
    if (!desktop) return /REVO-Desktop\//i.test(navigator.userAgent) ? 'unavailable' : 'system';
    return await desktop.getAudioSource?.() ?? 'unavailable';
  } catch {
    return 'unavailable';
  }
}
export async function captureSelectedApp(source: string, video: MediaStreamTrack) {
  const desktop = bridge();
  if (!desktop?.captureAppAudio || !/^pid:\d+$/.test(source)) throw Error('Captura indisponível');
  return desktop.captureAppAudio(Number(source.slice(4)), video);
}
