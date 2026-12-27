import { RoleBadge } from '@/components/role-badge';
import { UserAvatar } from '@/components/user-avatar';
import { useStreamVolumeControl } from '@/components/voice-provider/hooks/use-stream-volume-control';
import { setModViewOpen, setSelectedDmChannelId } from '@/features/app/actions';
import { setDmsOpen } from '@/features/server/actions';
import {
  moveUserToVoiceChannel,
  setServerNickname
} from '@/features/server/revo-admin-sync';
import { useCan, useUserRoles } from '@/features/server/hooks';
import { useChannels } from '@/features/server/channels/hooks';
import {
  useIsOwnUser,
  useUserById,
  useUserRoleColor
} from '@/features/server/users/hooks';
import { getTRPCClient } from '@/lib/trpc';
import { ChannelType, getTrpcError, Permission } from '@sharkord/shared';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
  Slider
} from '@sharkord/ui';
import {
  ArrowRightLeft,
  Copy,
  MessageSquare,
  Pencil,
  Shield,
  Volume2,
  VolumeX
} from 'lucide-react';
import { memo, useCallback, useMemo, type ReactNode } from 'react';
import { toast } from 'sonner';

type TUserContextMenuProps = {
  children: ReactNode;
  userId: number;
};

const UserContextMenu = memo(({ children, userId }: TUserContextMenuProps) => {
  const user = useUserById(userId);
  const roleColor = useUserRoleColor(userId);
  const roles = useUserRoles(userId);
  const isOwnUser = useIsOwnUser(userId);
  const can = useCan();
  const { volume, isMuted, setVolume, toggleMute } = useStreamVolumeControl({
    type: 'user',
    userId
  });

  const canModerate =
    can(Permission.MANAGE_USERS) || can(Permission.MANAGE_ROLES);
  const channels = useChannels();
  const voiceChannels = useMemo(
    () => channels.filter((c) => c.type === ChannelType.VOICE),
    [channels]
  );

  const handleRenameUser = useCallback(async () => {
    const current = user?.name || '';
    const next = window.prompt(
      `Novo apelido visual para ${current} (deixe vazio para restaurar o nome original):`,
      current
    );
    if (next === null) return;
    try {
      await setServerNickname(userId, next.trim());
      toast.success(
        next.trim()
          ? `Apelido alterado para "${next.trim()}"`
          : 'Apelido removido (nome original restaurado)'
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Erro ao alterar apelido'
      );
    }
  }, [user?.name, userId]);

  const handleMoveUser = useCallback(
    async (channelId: number, channelName: string) => {
      try {
        await moveUserToVoiceChannel(userId, channelId, channelName);
        toast.success(
          `Movendo ${user?.name || 'usuário'} para ${channelName}...`
        );
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : 'Erro ao mover usuário'
        );
      }
    },
    [user?.name, userId]
  );

  const handleOpenDm = useCallback(async () => {
    const trpc = getTRPCClient();
    try {
      const result = await trpc.dms.open.mutate({ userId });
      setDmsOpen(true);
      setSelectedDmChannelId(result.channelId);
    } catch (error) {
      toast.error(getTrpcError(error, 'Não foi possível abrir a DM'));
    }
  }, [userId]);

  const handleOpenModView = useCallback(() => {
    setModViewOpen(true, userId);
  }, [userId]);

  const handleCopyId = useCallback(() => {
    navigator.clipboard.writeText(String(userId));
    toast.success('ID do usuário copiado!');
  }, [userId]);

  if (!user) return <>{children}</>;

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="w-64">
        <div className="px-2.5 py-2 space-y-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <UserAvatar
              userId={userId}
              className="h-6 w-6 shrink-0"
              showUserPopover={false}
              showStatusBadge={false}
            />
            <span
              className="text-sm font-medium truncate"
              style={roleColor ? { color: roleColor } : undefined}
            >
              {user.name}
            </span>
          </div>
          {roles.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {roles.map((role) => (
                <RoleBadge key={role.id} role={role} />
              ))}
            </div>
          )}
        </div>

        <ContextMenuSeparator />

        {!isOwnUser && (
          <>
            <ContextMenuItem onClick={handleOpenDm}>
              <MessageSquare className="mr-2 size-4" />
              <span>Enviar Mensagem (DM)</span>
            </ContextMenuItem>

            <ContextMenuSeparator />

            <div
              className="px-2.5 py-2 space-y-2"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Volume do Usuário</span>
                <span>{isMuted ? 'Mutado' : `${volume}%`}</span>
              </div>
              <Slider
                value={[volume]}
                onValueChange={([val]) => setVolume(val ?? 0)}
                min={0}
                max={200}
                step={1}
              />
            </div>

            <ContextMenuItem onClick={toggleMute}>
              {isMuted || volume === 0 ? (
                <>
                  <Volume2 className="mr-2 size-4" />
                  <span>Desmutar Usuário</span>
                </>
              ) : (
                <>
                  <VolumeX className="mr-2 size-4" />
                  <span>Mutar Usuário</span>
                </>
              )}
            </ContextMenuItem>
          </>
        )}

        {canModerate && (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem onClick={handleRenameUser}>
              <Pencil className="mr-2 size-4" />
              <span>Alterar Apelido</span>
            </ContextMenuItem>
            {voiceChannels.length > 0 && (
              <ContextMenuSub>
                <ContextMenuSubTrigger>
                  <ArrowRightLeft className="mr-2 size-4" />
                  <span>Mover para sala</span>
                </ContextMenuSubTrigger>
                <ContextMenuSubContent className="w-48">
                  {voiceChannels.map((ch) => (
                    <ContextMenuItem
                      key={ch.id}
                      onClick={() => handleMoveUser(ch.id, ch.name)}
                    >
                      <Volume2 className="mr-2 size-3.5 text-muted-foreground" />
                      <span className="truncate">{ch.name}</span>
                    </ContextMenuItem>
                  ))}
                </ContextMenuSubContent>
              </ContextMenuSub>
            )}
            <ContextMenuItem onClick={handleOpenModView}>
              <Shield className="mr-2 size-4" />
              <span>Cargos e Moderação</span>
            </ContextMenuItem>
          </>
        )}

        <ContextMenuSeparator />

        <ContextMenuItem onClick={handleCopyId}>
          <Copy className="mr-2 size-4" />
          <span>Copiar ID</span>
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
});

export { UserContextMenu };
