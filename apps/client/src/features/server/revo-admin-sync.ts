import { store } from '@/features/store';
import { toast } from 'sonner';
import { serverSliceActions } from './slice';

let started = false;
let sse: EventSource | null = null;

export const initRevoAdminSync = () => {
  if (started || typeof window === 'undefined') return;
  started = true;

  // Initial fetch so nicknames appear immediately even before SSE connects
  fetch('/api/watch-party/admin/nicknames')
    .then((r) => (r.ok ? r.json() : null))
    .then((json) => {
      if (json?.ok && json.nicknames) {
        store.dispatch(serverSliceActions.setNicknames(json.nicknames));
      }
    })
    .catch(() => {});

  const connect = () => {
    try {
      sse = new EventSource('/api/watch-party/admin/events');

      sse.addEventListener('nicknames', (ev) => {
        try {
          const map = JSON.parse((ev as MessageEvent).data) as Record<
            string,
            string
          >;
          store.dispatch(serverSliceActions.setNicknames(map));
        } catch {
          // ignore malformed payload
        }
      });

      sse.addEventListener('voice-move', (ev) => {
        try {
          const data = JSON.parse((ev as MessageEvent).data) as {
            targetUserId: number;
            channelId: number;
            channelName?: string;
          };
          const state = store.getState().server;
          if (
            data.targetUserId &&
            state.ownUserId === data.targetUserId &&
            data.channelId &&
            state.currentVoiceChannelId !== data.channelId
          ) {
            store.dispatch(
              serverSliceActions.setVoiceMoveTargetChannelId(data.channelId)
            );
            toast.info(
              data.channelName
                ? `Você foi movido para ${data.channelName}`
                : 'Você foi movido para outra sala de voz'
            );
          }
        } catch {
          // ignore
        }
      });

      sse.onerror = () => {
        // EventSource auto-reconnects; no manual loop needed
      };
    } catch {
      // ignore
    }
  };

  connect();
};

export const setServerNickname = async (userId: number, nickname: string) => {
  const res = await fetch('/api/watch-party/admin/nicknames', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, nickname })
  });
  const json = await res.json();
  if (!res.ok || !json.ok) {
    throw new Error(json.error || 'Erro ao alterar apelido');
  }
  if (json.nicknames) {
    store.dispatch(serverSliceActions.setNicknames(json.nicknames));
  }
  return json.nicknames as Record<string, string>;
};

export const moveUserToVoiceChannel = async (
  targetUserId: number,
  channelId: number,
  channelName?: string
) => {
  const res = await fetch('/api/watch-party/admin/voice-move', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ targetUserId, channelId, channelName })
  });
  const json = await res.json();
  if (!res.ok || !json.ok) {
    throw new Error(json.error || 'Erro ao mover usuário');
  }
};
