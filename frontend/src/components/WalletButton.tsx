import { useWallet } from '@solana/wallet-adapter-react';
import { useWalletModal } from '@solana/wallet-adapter-react-ui';
import { useState, useRef, useEffect } from 'react';
import { Wallet, ChevronDown, Copy, LogOut, ExternalLink, Check } from 'lucide-react';
import { truncateAddress, copyToClipboard } from '@/lib/utils';
import { getSolscanAccountUrl } from '@/lib/constants';

export default function WalletButton() {
  const { wallet, publicKey, disconnect, connecting } = useWallet();
  const { setVisible } = useWalletModal();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleCopy = async () => {
    if (!publicKey) return;
    const ok = await copyToClipboard(publicKey.toBase58());
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!publicKey) {
    return (
      <button
        onClick={() => setVisible(true)}
        disabled={connecting}
        className="flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm transition-all duration-200 disabled:opacity-60"
        style={{
          background: 'linear-gradient(135deg, #00D4FF, #0099CC)',
          color: '#0A0E1A',
          fontFamily: 'Space Grotesk, sans-serif',
        }}
      >
        <Wallet size={15} />
        {connecting ? 'Connecting…' : 'Connect Wallet'}
      </button>
    );
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200"
        style={{
          background: 'rgba(0,212,255,0.08)',
          border: '1px solid rgba(0,212,255,0.25)',
          color: '#E2E8F0',
          fontFamily: 'Space Grotesk, sans-serif',
        }}
      >
        {/* Wallet icon / avatar */}
        <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-mono font-bold"
          style={{ background: 'linear-gradient(135deg, #00D4FF, #0066CC)', color: '#0A0E1A' }}>
          {publicKey.toBase58().slice(0, 2)}
        </div>
        <span className="font-mono text-xs">{truncateAddress(publicKey.toBase58(), 4)}</span>
        <ChevronDown size={13} className={`transition-transform ${open ? 'rotate-180' : ''}`} style={{ color: '#00D4FF' }} />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 rounded-xl overflow-hidden z-50 animate-fade-in"
          style={{
            background: '#0F1526',
            border: '1px solid rgba(0,212,255,0.2)',
            boxShadow: '0 20px 40px rgba(0,0,0,0.5), 0 0 20px rgba(0,212,255,0.05)',
          }}>
          {/* Address header */}
          <div className="px-4 py-3" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            <div className="text-xs text-[#718096] mb-1 font-display">Connected Wallet</div>
            <div className="font-mono text-xs text-[#00D4FF] break-all leading-relaxed">
              {publicKey.toBase58()}
            </div>
          </div>

          {/* Actions */}
          <div className="py-2">
            <button
              onClick={handleCopy}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-white/5"
              style={{ color: '#CBD5E0', fontFamily: 'Space Grotesk, sans-serif' }}
            >
              {copied ? <Check size={14} className="text-[#00FF88]" /> : <Copy size={14} />}
              {copied ? 'Copied!' : 'Copy Address'}
            </button>

            <a
              href={getSolscanAccountUrl(publicKey.toBase58())}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-white/5"
              style={{ color: '#CBD5E0', fontFamily: 'Space Grotesk, sans-serif', textDecoration: 'none' }}
            >
              <ExternalLink size={14} />
              View on Solscan
            </a>

            <hr style={{ borderColor: 'rgba(255,255,255,0.06)', margin: '4px 0' }} />

            <button
              onClick={() => { disconnect(); setOpen(false); }}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-red-500/10"
              style={{ color: '#FC8181', fontFamily: 'Space Grotesk, sans-serif' }}
            >
              <LogOut size={14} />
              Disconnect
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
