'use client';

import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Keep',
  destructive = false,
  loading = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.returnValue = '';
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = '';
    }
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={handleClose}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="sx-dialog w-full"
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
                destructive
                  ? 'border-[#f43f5e]/30 bg-[#f43f5e]/15 text-[#f43f5e]'
                  : 'border-[#c4ff0e]/30 bg-[#c4ff0e]/15 text-[#c4ff0e]'
              }`}
            >
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 id={titleId} className="text-lg font-bold text-[#f4f7fb]">
                {title}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[#9aa7b8]">
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close confirmation dialog"
            className="rounded-lg p-1.5 text-[#9aa7b8] hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            autoFocus={destructive}
            onClick={handleClose}
            disabled={loading}
            className="min-h-[44px] rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-[#f4f7fb] transition hover:bg-white/10 disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            autoFocus={!destructive}
            onClick={onConfirm}
            disabled={loading}
            className={`min-h-[44px] rounded-lg px-5 py-2 text-sm font-semibold transition disabled:opacity-50 ${
              destructive
                ? 'bg-[#f43f5e] text-white hover:bg-[#e11d48]'
                : 'bg-[#c4ff0e] text-[#07090d] hover:bg-[#d2ff47]'
            }`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
