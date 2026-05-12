import { Html, Head, Main, NextScript } from 'next/document';

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        {/* Google Fonts */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />

        {/* Meta */}
        <meta name="description" content="Trustless escrow and reputation protocol built on Solana. Secure, transparent, and decentralized." />
        <meta name="theme-color" content="#0A0E1A" />

        {/* Favicon — inline SVG vault icon */}
        <link
          rel="icon"
          type="image/svg+xml"
          href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%230A0E1A'/%3E%3Crect x='4' y='6' width='24' height='20' rx='3' fill='none' stroke='%2300D4FF' stroke-width='2'/%3E%3Ccircle cx='16' cy='16' r='4' fill='none' stroke='%2300D4FF' stroke-width='2'/%3E%3Ccircle cx='16' cy='16' r='1.5' fill='%2300D4FF'/%3E%3Cline x1='16' y1='12' x2='16' y2='9' stroke='%2300D4FF' stroke-width='1.5'/%3E%3C/svg%3E"
        />

        {/* OG Tags */}
        <meta property="og:title" content="SecureEscrow — Trustless Escrow on Solana" />
        <meta property="og:description" content="Secure, transparent escrow with on-chain reputation. Built on Solana." />
        <meta property="og:type" content="website" />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
