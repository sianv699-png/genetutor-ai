"use client";

import { useEffect, useRef } from "react";

// Модальное окно на нативном <dialog>: Escape и клик по фону закрывают, фокус остаётся внутри
export default function Dialog({ open, onClose, title, children, wide = false }) {
  const ref = useRef(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`gt-dialog ${wide ? "w-[min(56rem,94vw)]" : ""}`}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
    >
      <div className="flex items-center justify-between gap-4 border-b border-[#dbe5f2] px-6 py-4">
        <h2 className="text-lg font-bold">{title}</h2>
        <button type="button" onClick={onClose} className="btn btn-ghost btn-sm" aria-label="Закрыть">
          ✕
        </button>
      </div>
      <div className="max-h-[calc(90vh-4.5rem)] overflow-y-auto px-6 py-5">{open && children}</div>
    </dialog>
  );
}
