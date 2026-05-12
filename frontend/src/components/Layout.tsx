import React from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Shield, LayoutDashboard, Plus, Activity, ExternalLink } from 'lucide-react';
import WalletButton from './WalletButton';

interface LayoutProps {
  children: React.ReactNode;
  title?: string;
  description?: string;
}

const NAV_LINKS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/escrow/new', label: 'New Escrow', icon: Plus },
];

export default function Layout({ children, title = 'SecureEscrow', description }: LayoutProps) {
  const router = useRouter();

  return (
    <>
      <Head>
        <title>{title === 'SecureEscrow' ? title : `${title} — SecureEscrow`}</title>
        {description && <meta name="description" content={description} />}
      </Head>

      <div className="min-h-screen flex flex-col">
        {/* Header */}
        <header className="sticky top-0 z-50" style={{
          background: 'rgba(10, 14, 26, 0.92)',
          backdropFilter: 'blur(20px)',
          borderBottom: '1px solid rgba(0,212,255,0.1)',
        }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16">
              {/* Logo */}
              <Link href="/" className="flex items-center gap-3 group">
                <div className="relative">
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center transition-all duration-300 group-hover:scale-105"
                    style={{
                      background: 'linear-gradient(135deg, rgba(0,212,255,0.2), rgba(0,212,255,0.05))',
                      border: '1px solid rgba(0,212,255,0.4)',
                    }}>
                    <Shield size={18} className="text-[#00D4FF]" />
                  </div>
                  <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                    style={{ boxShadow: '0 0 16px rgba(0,212,255,0.4)' }} />
                </div>
                <div>
                  <div className="font-display font-bold text-white text-[15px] leading-tight tracking-tight">
                    SecureEscrow
                  </div>
                  <div className="font-mono text-[10px] text-[#00D4FF] opacity-70 leading-tight">
                    DEVNET
                  </div>
                </div>
              </Link>

              {/* Nav */}
              <nav className="hidden md:flex items-center gap-1">
                {NAV_LINKS.map(({ href, label, icon: Icon }) => {
                  const active = router.pathname === href;
                  return (
                    <Link
                      key={href}
                      href={href}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200"
                      style={{
                        color: active ? '#00D4FF' : 'rgba(255,255,255,0.6)',
                        background: active ? 'rgba(0,212,255,0.08)' : 'transparent',
                        border: active ? '1px solid rgba(0,212,255,0.2)' : '1px solid transparent',
                      }}
                    >
                      <Icon size={15} />
                      {label}
                    </Link>
                  );
                })}
              </nav>

              {/* Right side */}
              <div className="flex items-center gap-3">
                {/* Network badge */}
                <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full"
                  style={{
                    background: 'rgba(0,255,136,0.08)',
                    border: '1px solid rgba(0,255,136,0.2)',
                  }}>
                  <div className="w-1.5 h-1.5 rounded-full bg-[#00FF88] animate-pulse-glow" />
                  <span className="font-mono text-xs text-[#00FF88]">Devnet</span>
                </div>

                <WalletButton />
              </div>
            </div>
          </div>

          {/* Mobile nav */}
          <div className="md:hidden flex items-center gap-1 px-4 pb-3">
            {NAV_LINKS.map(({ href, label, icon: Icon }) => {
              const active = router.pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all"
                  style={{
                    color: active ? '#00D4FF' : 'rgba(255,255,255,0.5)',
                    background: active ? 'rgba(0,212,255,0.08)' : 'transparent',
                  }}
                >
                  <Icon size={14} />
                  {label}
                </Link>
              );
            })}
          </div>
        </header>

        {/* Main content */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </main>

        {/* Footer */}
        <footer className="mt-auto py-6 px-4"
          style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Shield size={14} className="text-[#00D4FF] opacity-60" />
              <span className="font-mono text-xs text-[#718096]">
                SecureEscrow Protocol v0.1.0 — Solana Devnet
              </span>
            </div>
            <div className="flex items-center gap-4">
              <a
                href="https://solscan.io/?cluster=devnet"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 font-mono text-xs text-[#718096] hover:text-[#00D4FF] transition-colors"
              >
                <Activity size={12} />
                Solscan
                <ExternalLink size={10} />
              </a>
              <a
                href="https://docs.solana.com"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 font-mono text-xs text-[#718096] hover:text-[#00D4FF] transition-colors"
              >
                Docs
                <ExternalLink size={10} />
              </a>
            </div>
          </div>
        </footer>
      </div>

      {/* CreateOS Badge */}
      <style>{`
        #createos-badge {
          position: fixed;
          bottom: 12px;
          right: 12px;
          z-index: 9999;
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 6px 10px;
          background: rgba(255,255,255,0.92);
          backdrop-filter: blur(8px);
          border: 1px solid rgba(0,0,0,0.08);
          border-radius: 999px;
          box-shadow: 0 1px 4px rgba(0,0,0,0.10);
          font-size: 11px;
          font-weight: 500;
          color: #374151;
          text-decoration: none;
          font-family: system-ui, sans-serif;
        }
        #createos-badge:hover { box-shadow: 0 2px 8px rgba(0,0,0,0.15); }
        #createos-badge img { width: 14px; height: 14px; }
      `}</style>
      <a id="createos-badge" href="https://createos.sh/app" target="_blank" rel="noopener noreferrer">
        <img src="https://nodeops.network/SymbolBlack.svg" alt="" />
        Built with CreateOS
      </a>
    </>
  );
}
