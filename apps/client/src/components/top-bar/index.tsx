import {
  useCurrentVoiceChannelId,
  useIsCurrentVoiceChannelSelected
} from '@/features/server/channels/hooks';
import {
  useDmsOpen,
  usePublicServerSettings,
  useServerName
} from '@/features/server/hooks';
import { PluginSlot } from '@sharkord/shared';
import { Button, Tooltip } from '@sharkord/ui';
import { Menu, Users } from 'lucide-react';
import { memo, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { PluginSlotRenderer } from '../plugin-slot-renderer';
import { ServerSearch } from './server-search';
import { VoiceButtons } from './voice-buttons';

type TTopBarProps = {
  onToggleRightSidebar: () => void;
  onToggleChannels: () => void;
  headerRef: Ref<HTMLDivElement>;
  isOpen: boolean;
  channelsOpen: boolean;
};

const TopBar = memo(
  ({
    onToggleRightSidebar,
    onToggleChannels,
    headerRef,
    isOpen,
    channelsOpen
  }: TTopBarProps) => {
    const { t } = useTranslation('topbar');
    const isCurrentVoiceChannelSelected = useIsCurrentVoiceChannelSelected();
    const currentVoiceChannelId = useCurrentVoiceChannelId();
    const settings = usePublicServerSettings();
    const serverName = useServerName();
    const dmsOpen = useDmsOpen();

    return (
      <header className="revo-topbar flex h-14 w-full shrink-0 items-center gap-2 border-b border-border bg-card px-3 md:gap-3 md:px-4">
        <Button
          id="revo-channels-trigger"
          variant="ghost"
          size="icon"
          className="size-11 shrink-0 md:hidden"
          onClick={onToggleChannels}
          aria-label="Canais"
          aria-controls="revo-channels-drawer"
          aria-expanded={channelsOpen}
        >
          <Menu className="size-5" />
        </Button>
        <div
          ref={headerRef}
          className="revo-header-target flex min-w-0 flex-1 items-center"
        >
          <span className="revo-header-fallback truncate text-base font-semibold">
            {dmsOpen ? 'Mensagens diretas' : serverName}
          </span>
        </div>
        <div className="revo-header-tools flex shrink-0 items-center gap-2">
          {settings?.enableSearch && <ServerSearch />}
          <div className="revo-topbar-plugins flex items-center gap-1">
            <PluginSlotRenderer slotId={PluginSlot.TOPBAR_RIGHT} />
          </div>
          {isCurrentVoiceChannelSelected && currentVoiceChannelId && (
            <VoiceButtons currentVoiceChannelId={currentVoiceChannelId} />
          )}
          <Tooltip
            content={
              isOpen ? t('closeMembersSidebar') : t('openMembersSidebar')
            }
          >
            <Button
              variant="ghost"
              size="icon"
              onClick={onToggleRightSidebar}
              aria-label={
                isOpen ? t('closeMembersSidebar') : t('openMembersSidebar')
              }
              aria-pressed={isOpen}
              className="revo-members-toggle size-9 shrink-0 aria-pressed:bg-muted"
            >
              <Users className="size-4" />
            </Button>
          </Tooltip>
        </div>
      </header>
    );
  }
);

export { TopBar };
