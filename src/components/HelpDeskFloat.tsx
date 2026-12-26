import React, { useMemo, useState } from 'react';
import { Check, Copy, Headset, MessageCircle, Send, X } from 'lucide-react';

const WHATSAPP_NUMBER = '6285221353080';
const WHATSAPP_DISPLAY = '+62 852-2135-3080';
const DEFAULT_MESSAGE =
  'Sampurasun, mohon info lebih lanjut tentang Sahabat Guru SLB. ';
const HELPDESK_IMAGE_URL =
  '/src/assets/images/helpdesk_sahabat_slb_1798206610709.jpg';

export function buildHelpDeskWhatsAppUrl(message: string = DEFAULT_MESSAGE): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export const HelpDeskFloat: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const [imgFailed, setImgFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  const whatsappUrl = useMemo(() => {
    const trimmed = message.trim();
    return buildHelpDeskWhatsAppUrl(trimmed || DEFAULT_MESSAGE);
  }, [message]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.trim() || DEFAULT_MESSAGE);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard errors gracefully
    }
  };

  return (
    <div className="no-print fixed bottom-5 left-5 z-50 flex flex-col items-start gap-3">
      {/* Popover Panel */}
      {open && (
        <div
          role="dialog"
          aria-label="Help Desk Sahabat Guru SLB"
          className="w-[320px] sm:w-[350px] bg-white border border-[#DCE2DE] rounded-2xl shadow-xl overflow-hidden text-[#17211E]"
        >
          {/* Header */}
          <div className="bg-[#102A24] text-white px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full overflow-hidden border-2 border-[#8CD3BE] bg-[#0F6E56] flex items-center justify-center shrink-0">
                {!imgFailed ? (
                  <img
                    src={HELPDESK_IMAGE_URL}
                    alt="Help Desk Sahabat Guru SLB"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Headset className="w-5 h-5 text-white" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-tight truncate">
                  Help Desk Sahabat Guru SLB
                </p>
                <p className="text-[11px] text-[#8CD3BE] mt-0.5 tabular-nums">
                  WhatsApp Admin · {WHATSAPP_DISPLAY}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup Help Desk"
              className="p-1.5 rounded-lg text-[#C6D8D2] hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-4 space-y-3 bg-[#FAFBF9]">
            <div className="bg-white border border-[#E2E8E5] rounded-xl p-3 text-xs text-[#3D4E48] leading-relaxed">
              Butuh aktivasi akun guru, pendampingan penyusunan Perencanaan Pembelajaran, atau informasi Sahabat Guru SLB? Kirim pesan langsung ke Admin kami melalui WhatsApp.
            </div>

            <div>
              <label
                htmlFor="helpdesk-wa-message"
                className="block text-[11px] font-semibold text-[#3D4E48] mb-1"
              >
                Pesan WhatsApp (dapat Anda lengkapi sebelum dikirim):
              </label>
              <textarea
                id="helpdesk-wa-message"
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Lanjutkan pertanyaan Anda di sini..."
                className="w-full px-3 py-2 rounded-xl border border-[#CED7D2] bg-white text-xs text-[#17211E] leading-relaxed focus:outline-none focus:border-[#0F6E56] resize-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0B5542] transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                Kirim via WhatsApp
              </a>
              <button
                type="button"
                onClick={handleCopy}
                title="Salin pesan"
                className="inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl border border-[#CED7D2] bg-white text-[#2F3F39] text-xs font-medium hover:bg-[#F1F5F3] transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#0F6E56]" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Help Desk Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Buka Help Desk Sahabat Guru SLB"
        className="group flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 rounded-full bg-[#0F6E56] hover:bg-[#0B5542] text-white shadow-lg border-2 border-white transition-all cursor-pointer"
      >
        <span className="w-11 h-11 rounded-full overflow-hidden border-2 border-[#8CD3BE] bg-[#102A24] flex items-center justify-center shrink-0">
          {!imgFailed ? (
            <img
              src={HELPDESK_IMAGE_URL}
              alt="Help Desk"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <Headset className="w-5 h-5 text-white" />
          )}
        </span>
        <span className="text-left leading-tight">
          <span className="block text-xs font-semibold tracking-tight">Help Desk</span>
          <span className="flex items-center gap-1 text-[10px] text-[#C8EFE2]">
            <MessageCircle className="w-3 h-3" />
            Hubungi Admin
          </span>
        </span>
      </button>
    </div>
  );
};
