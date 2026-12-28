import {type ReactNode, useState} from 'react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

type ConfirmDialogProps = {
  trigger: ReactNode;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  disabled?: boolean;
  requireText?: string | undefined;
  requireLabel?: string | undefined;
  onConfirm: () => void;
};

/** Styled Radix confirmation modal replacing native window.confirm() prompts. */
export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  disabled = false,
  requireText,
  requireLabel,
  onConfirm,
}: ConfirmDialogProps) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const locked = Boolean(requireText) && typed.trim() !== requireText?.trim();

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setTyped('');
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild disabled={disabled}>
        {trigger}
      </DialogTrigger>
      <DialogContent className="verse-dialog">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {requireText && (
          <label className="confirm-type-guard">
            <span>{requireLabel ?? `Type "${requireText}" to confirm`}</span>
            <input
              type="text"
              value={typed}
              onChange={e => setTyped(e.target.value)}
              placeholder={requireText}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
        )}
        <div className="hero-actions confirm-dialog-actions">
          <DialogClose asChild>
            <button type="button" className="button secondary small">
              {cancelLabel}
            </button>
          </DialogClose>
          <button
            type="button"
            disabled={locked}
            className={`button small ${danger ? 'confirm-danger' : ''}`}
            onClick={() => {
              if (locked) return;
              handleOpenChange(false);
              onConfirm();
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
