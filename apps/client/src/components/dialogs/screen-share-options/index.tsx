import { ScreenShareSettings } from '@/components/screen-share-settings';
import { selectScreenAudio } from '@/helpers/screen-audio-source';
import type { TDeviceSettings } from '@/types';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AutoFocus,
  DetailsSection
} from '@sharkord/ui';
import { AppWindow, Monitor, VolumeX } from 'lucide-react';
import { memo, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { TDialogBaseProps } from '../types';

type TAudioSource = { id: string; name: string; title: string };
type TDesktopWindow = Window & {
  __revoDesktop?: { listAudioSources?: () => Promise<TAudioSource[]> };
};
type TScreenShareOptionsDialogProps = TDialogBaseProps & {
  settings: TDeviceSettings;
  onConfirm: (settings: TDeviceSettings) => void;
  onCancel: () => void;
};

const ScreenShareOptionsDialog = memo(
  ({
    isOpen,
    settings,
    onConfirm,
    onCancel
  }: TScreenShareOptionsDialogProps) => {
    const { t } = useTranslation('dialogs');
    const [values, setValues] = useState(settings);
    const [mode, setMode] = useState<'system' | 'application' | 'none'>(
      'system'
    );
    const [sources, setSources] = useState<TAudioSource[]>([]);
    const [selected, setSelected] = useState('');
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
      if (!isOpen) return;
      setValues({ ...settings, shareSystemAudio: true });
      setMode('system');
      setSelected('');
      setLoading(true);
      const desktop = (window as TDesktopWindow).__revoDesktop;
      void (desktop?.listAudioSources?.() ?? Promise.resolve([]))
        .then((items) =>
          setSources(items.filter((item) => item.id.startsWith('pid:')))
        )
        .catch(() => setSources([]))
        .finally(() => setLoading(false));
    }, [isOpen, settings]);

    const handleChange = useCallback(
      <K extends keyof TDeviceSettings>(key: K, value: TDeviceSettings[K]) => {
        setValues((previous) => ({ ...previous, [key]: value }));
      },
      []
    );

    const handleConfirm = async () => {
      if (mode === 'application' && !selected) {
        toast.error('Selecione o aplicativo que deseja transmitir.');
        return;
      }
      setSubmitting(true);
      try {
        await selectScreenAudio(mode === 'application' ? selected : mode);
        onConfirm({ ...values, shareSystemAudio: mode !== 'none' });
      } catch {
        toast.error('Não foi possível selecionar o áudio. Tente novamente.');
      } finally {
        setSubmitting(false);
      }
    };

    const choiceClass = (active: boolean) =>
      `flex items-center gap-3 rounded-lg border p-3 text-left text-sm transition-colors ${
        active
          ? 'border-[var(--revo-accent-soft)] bg-[var(--revo-accent)]/15 text-white'
          : 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
      }`;

    return (
      <AlertDialog open={isOpen}>
        <AlertDialogContent className="max-h-[90vh] overflow-y-auto border-white/10 bg-[var(--revo-surface)] sm:max-w-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Compartilhar tela</AlertDialogTitle>
            <AlertDialogDescription>
              Escolha o que seus amigos vão ouvir durante a transmissão.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              className={choiceClass(mode === 'system')}
              onClick={() => setMode('system')}
            >
              <Monitor className="size-5 shrink-0" />
              <span>
                <strong className="block">Tela</strong>
                <span className="text-xs text-zinc-400">Áudio do sistema</span>
              </span>
            </button>
            <button
              type="button"
              className={choiceClass(mode === 'application')}
              onClick={() => setMode('application')}
            >
              <AppWindow className="size-5 shrink-0" />
              <span>
                <strong className="block">Aplicativo</strong>
                <span className="text-xs text-zinc-400">Som do aplicativo</span>
              </span>
            </button>
            <button
              type="button"
              className={choiceClass(mode === 'none')}
              onClick={() => setMode('none')}
            >
              <VolumeX className="size-5 shrink-0" />
              <span>
                <strong className="block">Sem áudio</strong>
                <span className="text-xs text-zinc-400">Somente vídeo</span>
              </span>
            </button>
          </div>
          {mode === 'application' && (
            <div className="space-y-2">
              <p className="text-sm text-zinc-300">
                Selecione um aplicativo aberto. Na próxima janela, escolha a
                mesma janela para o vídeo.
              </p>
              <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-white/10 p-2">
                {sources.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelected(item.id)}
                    className={`w-full rounded-md px-3 py-2 text-left text-sm ${selected === item.id ? 'bg-[var(--revo-accent)]/25 text-white' : 'text-zinc-300 hover:bg-white/10'}`}
                  >
                    <span className="block truncate font-medium">
                      {item.title}
                    </span>
                    <span className="block truncate text-xs text-zinc-400">
                      {item.name}
                    </span>
                  </button>
                ))}
                {sources.length === 0 && (
                  <p className="p-2 text-sm text-zinc-400">
                    {loading
                      ? 'Procurando aplicativos…'
                      : 'Nenhum aplicativo disponível. Abra o aplicativo e tente novamente.'}
                  </p>
                )}
              </div>
            </div>
          )}
          <DetailsSection title={t('additionalScreenShareSettings')}>
            <ScreenShareSettings values={values} onChange={handleChange} />
          </DetailsSection>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel onClick={onCancel}>
              {t('cancel')}
            </AlertDialogCancel>
            <AutoFocus>
              <AlertDialogAction
                disabled={submitting || (mode === 'application' && !selected)}
                onClick={(event) => {
                  event.preventDefault();
                  void handleConfirm();
                }}
              >
                {t('screenShareConfirm')}
              </AlertDialogAction>
            </AutoFocus>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );
  }
);
export { ScreenShareOptionsDialog };
