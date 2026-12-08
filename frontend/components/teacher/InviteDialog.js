"use client";

import { useEffect, useState } from "react";
import Dialog from "./Dialog";

// Приглашение в класс: QR-код, ссылка и код. QR рисуется в браузере, без внешних сервисов.
export default function InviteDialog({ open, onClose, cls }) {
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState("");
  const link = typeof window !== "undefined" && cls ? `${window.location.origin}/join/${cls.code}` : "";
  // localhost доступен только на этом компьютере: телефон по такому QR не откроет сайт
  const isLocal = typeof window !== "undefined" && /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname);

  useEffect(() => {
    if (!open || !link) return;
    let cancelled = false;
    // библиотека QR грузится только при открытии окна
    import("qrcode").then(({ default: QRCode }) =>
      QRCode.toDataURL(link, { width: 560, margin: 1, color: { dark: "#14233b", light: "#ffffff" } }).then(
        (url) => !cancelled && setQr(url)
      )
    );
    return () => {
      cancelled = true;
    };
  }, [open, link]);

  async function copy(text, what) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(""), 1500);
    } catch {
      /* буфер обмена недоступен — ссылка и код видны на экране */
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={`Пригласить в «${cls?.name || ""}»`}>
      <div className="grid items-center gap-6 sm:grid-cols-[auto_1fr]">
        <div className="mx-auto grid h-64 w-64 place-items-center rounded-2xl border border-[#dbe5f2] bg-white p-3">
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt={`QR-код для вступления в класс, код ${cls?.code}`} className="h-full w-full" />
          ) : (
            <span className="spinner" role="status" aria-label="Создаю QR-код" />
          )}
        </div>
        <div className="min-w-0">
          <p className="muted text-sm">Код класса</p>
          <p className="mono mt-1 text-5xl font-bold tracking-[0.18em] text-[#1d6ad2]">{cls?.code}</p>
          <ol className="muted mt-4 flex flex-col gap-1 text-sm leading-6">
            <li>1. Ученик наводит камеру телефона на QR-код.</li>
            <li>2. Входит или регистрируется — и сразу оказывается в классе.</li>
            <li>3. Без телефона: «Профиль» → «Мой класс» → ввести код.</li>
          </ol>
        </div>
      </div>
      {isLocal && (
        <p className="mt-5 rounded-2xl border-l-4 border-[#e0a526] bg-[#fff7e6] p-3 text-sm leading-6">
          Сайт открыт по адресу localhost — с телефона такая ссылка не откроется. Для QR откройте сайт по адресу
          компьютера в сети (например, http://192.168.1.5:3000) или после публикации сайта.
        </p>
      )}
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <input className="input mono flex-1 text-sm" value={link} readOnly aria-label="Ссылка-приглашение" onFocus={(e) => e.target.select()} />
        <button type="button" onClick={() => copy(link, "link")} className="btn btn-primary">
          {copied === "link" ? "Скопировано" : "Скопировать ссылку"}
        </button>
      </div>
      <button type="button" onClick={() => copy(cls?.code || "", "code")} className="link mt-3 text-sm">
        {copied === "code" ? "Код скопирован" : "Скопировать только код"}
      </button>
    </Dialog>
  );
}
