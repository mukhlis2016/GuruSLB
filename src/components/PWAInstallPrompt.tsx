import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  MonitorSmartphone,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react';
import { DeviceCategory, usePWAInstall } from '../hooks/usePWAInstall';

interface InstallGuideModalProps {
  open: boolean;
  onClose: () => void;
  deviceCategory: DeviceCategory;
  deviceLabel: string;
  isIOS: boolean;
  isInstallable: boolean;
  installing: boolean;
  onTriggerNativeInstall: () => Promise<boolean>;
}

const InstallGuideModal: React.FC<InstallGuideModalProps> = ({
  open,
  onClose,
  deviceCategory,
  deviceLabel,
  isIOS,
  isInstallable,
  installing,
  onTriggerNativeInstall,
}) => {
  if (!open) return null;

  const isTabletOrPid = deviceCategory === 'tablet_pid';

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Panduan Install Aplikasi Sahabat Guru SLB"
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-[#DCE2DE] shadow-xl overflow-hidden text-[#17211E]">
        {/* Header */}
        <div className="bg-[#102A24] text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="Ikon Sahabat Guru SLB"
              className="w-10 h-10 rounded-xl border border-white/20 shrink-0"
            />
            <div className="min-w-0">
              <h3 className="text-sm font-semibold leading-tight">
                Install Sahabat Guru SLB
              </h3>
              <p className="text-[11px] text-[#8CD3BE] mt-0.5">
                Panduan pemasangan untuk {deviceLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan install"
            className="p-1.5 rounded-lg text-[#C6D8D2] hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {isInstallable && (
            <div className="rounded-xl bg-[#EEF6F3] border border-[#CFE4DC] p-3.5 space-y-2.5">
              <p className="text-xs text-[#1B4237] leading-relaxed">
                Perangkat ini mendukung pemasangan langsung 1 klik. Aplikasi akan muncul di layar utama seperti aplikasi native.
              </p>
              <button
                type="button"
                disabled={installing}
                onClick={async () => {
                  const ok = await onTriggerNativeInstall();
                  if (ok) onClose();
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F6E56] text-white text-xs sm:text-sm font-semibold hover:bg-[#0B5542] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                {installing ? 'Membuka Dialog Install...' : 'Install Aplikasi Sekarang'}
              </button>
            </div>
          )}

          {isIOS ? (
            <div className="space-y-3">
              <p className="text-xs text-[#4B5B55] leading-relaxed">
                Untuk memasang <strong>Sahabat Guru SLB</strong> di {deviceLabel} (Safari), ikuti 3 langkah berikut:
              </p>
              <ol className="space-y-2.5 text-xs text-[#17211E]">
                <li className="flex items-start gap-2.5 bg-[#F7F9F8] border border-[#E3E9E6] rounded-xl p-3">
                  <span className="w-6 h-6 rounded-md bg-[#0F6E56] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div className="leading-relaxed">
                    Ketuk ikon <strong className="inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 text-[#0F6E56]" /> Bagikan (Share)</strong> di bilah browser Safari.
                  </div>
                </li>
                <li className="flex items-start gap-2.5 bg-[#F7F9F8] border border-[#E3E9E6] rounded-xl p-3">
                  <span className="w-6 h-6 rounded-md bg-[#0F6E56] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <div className="leading-relaxed">
                    Gulir ke bawah lalu pilih <strong className="inline-flex items-center gap-1"><PlusSquare className="w-3.5 h-3.5 text-[#0F6E56]" /> Tambah ke Layar Utama</strong> (Add to Home Screen).
                  </div>
                </li>
                <li className="flex items-start gap-2.5 bg-[#F7F9F8] border border-[#E3E9E6] rounded-xl p-3">
                  <span className="w-6 h-6 rounded-md bg-[#0F6E56] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <div className="leading-relaxed">
                    Ketuk <strong>Tambah (Add)</strong> di pojok kanan atas. Ikon <strong>SahabatSLB</strong> siap dibuka layar penuh.
                  </div>
                </li>
              </ol>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-[#4B5B55] leading-relaxed">
                {isTabletOrPid
                  ? 'Untuk memasang Sahabat Guru SLB di Tablet atau PID (Papan Interaktif Digital) menggunakan Chrome / Edge:'
                  : 'Jika jendela install otomatis belum muncul di browser Anda, ikuti langkah berikut:'}
              </p>
              <ol className="space-y-2.5 text-xs text-[#17211E]">
                <li className="flex items-start gap-2.5 bg-[#F7F9F8] border border-[#E3E9E6] rounded-xl p-3">
                  <span className="w-6 h-6 rounded-md bg-[#0F6E56] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div className="leading-relaxed">
                    Buka alamat aplikasi ini di browser <strong>Google Chrome</strong> atau <strong>Microsoft Edge</strong> (bukan di dalam preview/webview).
                  </div>
                </li>
                <li className="flex items-start gap-2.5 bg-[#F7F9F8] border border-[#E3E9E6] rounded-xl p-3">
                  <span className="w-6 h-6 rounded-md bg-[#0F6E56] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <div className="leading-relaxed">
                    Ketuk ikon menu <strong className="inline-flex items-center gap-0.5"><MoreVertical className="w-3.5 h-3.5 text-[#0F6E56]" /> (titik tiga)</strong> di pojok kanan atas browser, atau ikon install di bilah alamat.
                  </div>
                </li>
                <li className="flex items-start gap-2.5 bg-[#F7F9F8] border border-[#E3E9E6] rounded-xl p-3">
                  <span className="w-6 h-6 rounded-md bg-[#0F6E56] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <div className="leading-relaxed">
                    Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>, lalu ketuk <strong>Instal</strong>.
                  </div>
                </li>
              </ol>
            </div>
          )}

          <div className="flex items-center gap-2 text-[11px] text-[#5C6D67] pt-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#0F6E56] shrink-0" />
            <span>Setelah terpasang dan dibuka dari ikon aplikasi, pesan install tidak akan muncul lagi.</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-[#F1F5F3] text-[#2F3E39] text-xs font-semibold hover:bg-[#E4ECE8] transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};

/**
 * Compact header install button. Automatically hidden once the app is installed.
 */
export const PWAInstallButton: React.FC = () => {
  const {
    isInstalled,
    isInstallable,
    isIOS,
    deviceCategory,
    deviceLabel,
    installing,
    install,
  } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={installing}
        title="Install Sahabat Guru SLB di perangkat ini"
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#EEF6F3] border border-[#BFDCD2] text-xs font-semibold text-[#0F6E56] hover:bg-[#0F6E56] hover:text-white transition-colors cursor-pointer shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden md:inline">Install Aplikasi</span>
        <span className="md:hidden">Install</span>
      </button>

      <InstallGuideModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        deviceCategory={deviceCategory}
        deviceLabel={deviceLabel}
        isIOS={isIOS}
        isInstallable={isInstallable}
        installing={installing}
        onTriggerNativeInstall={install}
      />
    </>
  );
};

interface PWAInstallBannerProps {
  className?: string;
}

/**
 * Prominent top install banner especially highlighted for HP, Tablet, and PID
 * (Papan Interaktif Digital). Automatically suppressed when already installed.
 */
export const PWAInstallBanner: React.FC<PWAInstallBannerProps> = ({ className = '' }) => {
  const {
    isInstalled,
    isInstallable,
    isIOS,
    isTouchPriorityDevice,
    deviceCategory,
    deviceLabel,
    installing,
    bannerDismissed,
    install,
    dismissBanner,
  } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Strictly hide if already installed or dismissed for this session
  if (isInstalled || bannerDismissed) {
    return null;
  }

  // Always show on HP, Tablet, PID, and iOS; on desktop show when browser supports direct install
  if (!isTouchPriorityDevice && !isInstallable) {
    return null;
  }

  const DeviceIcon =
    deviceCategory === 'hp' || deviceCategory === 'ios_iphone'
      ? Smartphone
      : deviceCategory === 'tablet_pid' || deviceCategory === 'ios_ipad'
        ? Tablet
        : MonitorSmartphone;

  const headline = isTouchPriorityDevice
    ? `Install Sahabat Guru SLB di ${deviceLabel}`
    : 'Install Sahabat Guru SLB di Perangkat Anda';

  const subtitle = isInstallable
    ? 'Pasang aplikasi agar dapat dibuka layar penuh langsung dari layar utama HP, Tablet, atau PID tanpa bilah browser.'
    : isIOS
      ? 'Tambahkan ke Layar Utama Safari agar aplikasi terbuka layar penuh dan lebih cepat diakses saat mengajar.'
      : 'Pasang aplikasi ke layar utama HP, Tablet, atau PID (Papan Interaktif Digital) untuk tampilan layar penuh yang lebih nyaman.';

  const handleAction = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <div
        role="region"
        aria-label="Pesan Install Aplikasi"
        className={`no-print bg-[#EEF6F3] border-b border-[#CFE4DC] text-[#17211E] ${className}`}
      >
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0F6E56] text-white flex items-center justify-center shrink-0">
              <DeviceIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-[#102A24] leading-snug">
                {headline}
              </p>
              <p className="text-[11px] sm:text-xs text-[#3C564E] leading-snug mt-0.5">
                {subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <button
              type="button"
              onClick={handleAction}
              disabled={installing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0B5542] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {installing
                ? 'Memproses...'
                : isInstallable
                  ? 'Install Sekarang'
                  : 'Cara Install'}
            </button>
            <button
              type="button"
              onClick={dismissBanner}
              aria-label="Tutup pesan install"
              title="Nanti saja"
              className="p-1.5 rounded-lg text-[#4B665D] hover:bg-[#DCECE6] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <InstallGuideModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        deviceCategory={deviceCategory}
        deviceLabel={deviceLabel}
        isIOS={isIOS}
        isInstallable={isInstallable}
        installing={installing}
        onTriggerNativeInstall={install}
      />
    </>
  );
};
