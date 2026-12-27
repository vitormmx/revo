import { cn } from '@/lib/utils';
import { Button, Tooltip } from '@sharkord/ui';
import { memo } from 'react';

type TIconComponent = React.ComponentType<{
  size?: number;
  className?: string;
}>;

type TControlToggleButtonProps = {
  enabled: boolean;
  enabledLabel: string;
  disabledLabel: string;
  enabledIcon: TIconComponent;
  disabledIcon: TIconComponent;

  enabledClassName: string;
  disabledClassName?: string;

  onClick: () => void;
  disabled?: boolean;
  enabledText?: string;
};

const ControlToggleButton = memo(
  ({
    enabled,
    enabledLabel,
    disabledLabel,
    enabledIcon: EnabledIcon,
    disabledIcon: DisabledIcon,
    enabledClassName,
    disabledClassName,
    onClick,
    disabled,
    enabledText
  }: TControlToggleButtonProps) => {
    const label = enabled ? enabledLabel : disabledLabel;
    const showText = enabled && Boolean(enabledText);

    return (
      <Tooltip content={label}>
        <Button
          variant="ghost"
          size={showText ? 'default' : 'icon'}
          className={cn(
            'rounded-lg h-11 bg-muted transition-colors duration-100',
            showText ? 'gap-2 px-4 text-sm font-semibold' : 'w-11',
            enabled
              ? enabledClassName
              : (disabledClassName ?? 'hover:bg-muted/60'),
            disabled && 'opacity-60 hover:bg-transparent'
          )}
          onClick={onClick}
          disabled={disabled}
          aria-label={label}
          aria-pressed={enabled}
        >
          {enabled ? (
            <EnabledIcon className="size-4" />
          ) : (
            <DisabledIcon className="size-4" />
          )}
          {showText && <span>{enabledText}</span>}
        </Button>
      </Tooltip>
    );
  }
);

ControlToggleButton.displayName = 'ControlToggleButton';

export { ControlToggleButton };
export type { TControlToggleButtonProps };
