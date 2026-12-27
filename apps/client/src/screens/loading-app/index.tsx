import { FuriaTribute } from '@/components/furia-tribute';
import { RevoBrand } from '@/components/revo-brand';
import { loadApp } from '@/features/app/actions';
import { useStrictEffect } from '@/hooks/use-strict-effect';
import { Spinner } from '@sharkord/ui';
import { memo } from 'react';

type TLoadingApp = {
  text: string;
};

const LoadingApp = memo(({ text = 'Loading' }: TLoadingApp) => {
  useStrictEffect(() => {
    loadApp();
  }, []);

  return (
    <div className="relative flex h-full flex-col items-center justify-center gap-3 p-6">
      <FuriaTribute variant="splash" />
      <div className="relative z-10 flex flex-col items-center gap-3">
        <RevoBrand />
        <Spinner size="lg" />
        <span className="text-base text-muted-foreground">{text}</span>
      </div>
    </div>
  );
});

export { LoadingApp };
