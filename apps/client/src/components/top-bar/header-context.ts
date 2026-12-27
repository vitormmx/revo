import { createContext } from 'react';
// Only the main conversation receives this target. Voice/thread sidebars keep their own headers.
export const ConversationHeaderTarget = createContext<HTMLDivElement | null>(null);
