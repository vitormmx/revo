import { PluginIdContext } from '@/features/server/plugins/plugin-id-context';
import { memo, type ReactNode } from 'react';
import { ErrorBoundary } from './error-boundary';

type TPluginComponentFrameProps = {
  pluginId: string;
  slotId: string;
  children: ReactNode;
};

const PluginComponentFrame = memo(
  ({ pluginId, slotId, children }: TPluginComponentFrameProps) => {
    const content = (
      <PluginIdContext.Provider value={pluginId}>
        {children}
      </PluginIdContext.Provider>
    );

    return (
      <ErrorBoundary pluginId={pluginId} slotId={slotId}>
        {content}
      </ErrorBoundary>
    );
  }
);

export { PluginComponentFrame };
