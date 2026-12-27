import { LeftSidebar } from '@/components/left-sidebar';
import { ModViewSheet } from '@/components/mod-view-sheet';
import { Protect } from '@/components/protect';
import { RevoRail } from '@/components/revo-rail';
import { RightSidebar } from '@/components/right-sidebar';
import { ThreadSidebar } from '@/components/thread-sidebar';
import { TopBar } from '@/components/top-bar';
import { ConversationHeaderTarget } from '@/components/top-bar/header-context';
import { MobileVoiceBar } from '@/components/top-bar/mobile-voice-bar';
import { VoiceChatSidebar } from '@/components/voice-chat-sidebar';
import { VoiceProvider } from '@/components/voice-provider';
import { useSelectedDmChannelId, useThreadSidebar } from '@/features/app/hooks';
import { setDmsOpen } from '@/features/server/actions';
import { setSelectedChannelId } from '@/features/server/channels/actions';
import { useDmsOpen, usePublicServerSettings } from '@/features/server/hooks';
import {
  getLocalStorageItemBool,
  LocalStorageKey,
  setLocalStorageItemBool
} from '@/helpers/storage';
import { useSwipeGestures } from '@/hooks/use-swipe-gestures';
import { cn } from '@/lib/utils';
import { Permission, TestId } from '@sharkord/shared';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ContentWrapper } from './content-wrapper';
import { PreventBrowser } from './prevent-browser';

const ServerView = memo(() => {
  const [headerTarget, setHeaderTarget] = useState<HTMLDivElement | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileUsersOpen, setIsMobileUsersOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia('(max-width: 767px)').matches
  );
  const [isMembersOverlay, setIsMembersOverlay] = useState(
    () => window.matchMedia('(max-width: 1279px)').matches
  );
  const [isDesktopRightSidebarOpen, setIsDesktopRightSidebarOpen] = useState(
    getLocalStorageItemBool(LocalStorageKey.RIGHT_SIDEBAR_STATE, true)
  );
  const dmsOpen = useDmsOpen();
  const selectedDmChannelId = useSelectedDmChannelId();
  const publicSettings = usePublicServerSettings();
  const previousServerChannelIdRef = useRef<number | undefined>(undefined);
  const { isOpen: isThreadSidebarOpen } = useThreadSidebar();

  const handleDesktopRightSidebarToggle = useCallback(() => {
    if (window.matchMedia('(max-width: 1279px)').matches) {
      setIsMobileUsersOpen((prev) => !prev);
      setIsMobileMenuOpen(false);
      return;
    }
    setIsDesktopRightSidebarOpen((prev) => {
      setLocalStorageItemBool(LocalStorageKey.RIGHT_SIDEBAR_STATE, !prev);
      return !prev;
    });
  }, []);

  const closeChannels = useCallback(() => {
    setIsMobileMenuOpen(false);
    document.getElementById('revo-channels-trigger')?.focus();
  }, []);

  const toggleChannels = useCallback(() => {
    setIsMobileUsersOpen(false);
    setIsMobileMenuOpen((prev) => !prev);
  }, []);

  useEffect(() => {
    const query = window.matchMedia('(max-width: 767px)');
    const update = () => {
      setIsMobile(query.matches);
      if (!query.matches) setIsMobileMenuOpen(false);
    };
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const query = window.matchMedia('(max-width: 1279px)');
    const update = () => {
      setIsMembersOverlay(query.matches);
      setIsMobileUsersOpen(false);
    };
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!isMobile || !isMobileMenuOpen) return;
    const drawer = document.getElementById('revo-channels-drawer');
    const focusable = () =>
      Array.from(
        drawer?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ) ?? []
      ).filter((element) => element.getClientRects().length > 0);
    focusable()[0]?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      // Portaled dialogs and menus own their keyboard handling while focused.
      if (!drawer?.contains(document.activeElement)) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setIsMobileMenuOpen(false);
        document.getElementById('revo-channels-trigger')?.focus();
      } else if (event.key === 'Tab') {
        const items = focusable();
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [isMobile, isMobileMenuOpen]);

  const handleSwipeRight = useCallback(() => {
    if (isMobileMenuOpen || isMobileUsersOpen) {
      setIsMobileMenuOpen(false);
      setIsMobileUsersOpen(false);
      return;
    }

    setIsMobileMenuOpen(true);
  }, [isMobileMenuOpen, isMobileUsersOpen]);

  const handleSwipeLeft = useCallback(() => {
    if (isMobileMenuOpen || isMobileUsersOpen) {
      setIsMobileMenuOpen(false);
      setIsMobileUsersOpen(false);

      return;
    }

    setIsMobileUsersOpen(true);
  }, [isMobileMenuOpen, isMobileUsersOpen]);

  const swipeHandlers = useSwipeGestures({
    onSwipeRight: handleSwipeRight,
    onSwipeLeft: handleSwipeLeft
  });

  useEffect(() => {
    if (publicSettings?.directMessagesEnabled === false && dmsOpen) {
      setDmsOpen(false);

      if (previousServerChannelIdRef.current) {
        setSelectedChannelId(previousServerChannelIdRef.current);
      }
    }
  }, [publicSettings?.directMessagesEnabled, dmsOpen]);

  return (
    <VoiceProvider>
      <div
        data-testid={TestId.SERVER_VIEW}
        className="revo-shell relative flex h-dvh min-h-0 overflow-hidden bg-background text-foreground dark"
        {...swipeHandlers}
      >
        <PreventBrowser />
        <RevoRail />

        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/50 md:hidden"
            onClick={closeChannels}
          />
        )}
        {isMobileUsersOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/50 xl:hidden"
            onClick={() => setIsMobileUsersOpen(false)}
          />
        )}

        <LeftSidebar
          inert={isMobile && !isMobileMenuOpen}
          className={cn(
            'fixed inset-y-0 left-0 z-40 h-full transition-transform duration-200 ease-out md:relative md:z-0 md:flex',
            isMobileMenuOpen
              ? 'translate-x-0'
              : '-translate-x-full md:translate-x-0'
          )}
        />

        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <TopBar
            headerRef={setHeaderTarget}
            onToggleRightSidebar={handleDesktopRightSidebarToggle}
            onToggleChannels={toggleChannels}
            isOpen={
              isMembersOverlay ? isMobileUsersOpen : isDesktopRightSidebarOpen
            }
            channelsOpen={isMobileMenuOpen}
          />
          <MobileVoiceBar />
          <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
            <ConversationHeaderTarget.Provider value={headerTarget}>
              <ContentWrapper
                isDmMode={dmsOpen}
                selectedDmChannelId={selectedDmChannelId}
              />
            </ConversationHeaderTarget.Provider>
            <VoiceChatSidebar />
            <ThreadSidebar isOpen={isThreadSidebarOpen} />
            <RightSidebar
              className={cn(
                'fixed inset-y-0 right-0 z-40 h-full xl:relative xl:z-0',
                isMobileUsersOpen
                  ? 'translate-x-0'
                  : 'translate-x-full xl:translate-x-0'
              )}
              isOpen={
                isMembersOverlay ? isMobileUsersOpen : isDesktopRightSidebarOpen
              }
            />
          </div>
        </div>
        <Protect permission={Permission.MANAGE_USERS}>
          <ModViewSheet />
        </Protect>
      </div>
    </VoiceProvider>
  );
});

export { ServerView };
