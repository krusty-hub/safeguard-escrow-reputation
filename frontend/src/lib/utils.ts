import { PublicKey } from '@solana/web3.js';
import { LAMPORTS_PER_SOL, SOL_PRICE_USD, REPUTATION_TIERS, ESCROW_SEED, REPUTATION_SEED, VAULT_SEED } from './constants';
import type { EscrowStatus } from './constants';

// ─── SOL / lamports formatting ──────────────────────────────────────────────

export function formatSOL(lamports: number | bigint): string {
  const sol = Number(lamports) / LAMPORTS_PER_SOL;
  if (sol === 0) return '0 SOL';
  if (sol < 0.001) return `${sol.toFixed(6)} SOL`;
  if (sol < 1) return `${sol.toFixed(4)} SOL`;
  return `${sol.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })} SOL`;
}

export function formatSOLtoUSD(lamports: number | bigint): string {
  const sol = Number(lamports) / LAMPORTS_PER_SOL;
  const usd = sol * SOL_PRICE_USD;
  return `$${usd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function solToLamports(sol: number): number {
  return Math.round(sol * LAMPORTS_PER_SOL);
}

export function lamportsToSol(lamports: number | bigint): number {
  return Number(lamports) / LAMPORTS_PER_SOL;
}

// ─── Address formatting ──────────────────────────────────────────────────────

export function truncateAddress(addr: string, chars = 4): string {
  if (!addr || addr.length < chars * 2 + 3) return addr;
  return `${addr.slice(0, chars)}...${addr.slice(-chars)}`;
}

export function isValidSolanaAddress(addr: string): boolean {
  try {
    new PublicKey(addr);
    return true;
  } catch {
    return false;
  }
}

// ─── PDA derivation ──────────────────────────────────────────────────────────

export function getEscrowPDA(
  initiator: PublicKey,
  escrowId: bigint | number,
  programId: PublicKey
): [PublicKey, number] {
  const escrowIdBuffer = Buffer.alloc(8);
  escrowIdBuffer.writeBigUInt64LE(BigInt(escrowId));
  return PublicKey.findProgramAddressSync(
    [Buffer.from(ESCROW_SEED), initiator.toBuffer(), escrowIdBuffer],
    programId
  );
}

export function getVaultPDA(
  escrow: PublicKey,
  programId: PublicKey
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from(VAULT_SEED), escrow.toBuffer()],
    programId
  );
}

export function getReputationPDA(
  wallet: PublicKey,
  programId: PublicKey
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from(REPUTATION_SEED), wallet.toBuffer()],
    programId
  );
}

// ─── Time formatting ──────────────────────────────────────────────────────────

export function getTimeRemaining(createdAt: number, timeoutSeconds: number): string {
  const expiresAt = createdAt + timeoutSeconds;
  const now = Math.floor(Date.now() / 1000);
  const remaining = expiresAt - now;

  if (remaining <= 0) return 'Expired';

  const days = Math.floor(remaining / 86400);
  const hours = Math.floor((remaining % 86400) / 3600);
  const minutes = Math.floor((remaining % 3600) / 60);
  const seconds = remaining % 60;

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

export function isExpired(createdAt: number, timeoutSeconds: number): boolean {
  const expiresAt = createdAt + timeoutSeconds;
  return Math.floor(Date.now() / 1000) > expiresAt;
}

export function formatTimestamp(unixSeconds: number): string {
  const date = new Date(unixSeconds * 1000);
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeTime(unixSeconds: number): string {
  const now = Math.floor(Date.now() / 1000);
  const diff = now - unixSeconds;

  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return formatTimestamp(unixSeconds);
}

export function formatTimeout(seconds: number): string {
  if (seconds < 3600) return `${Math.floor(seconds / 60)} minutes`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} days`;
  return `${Math.floor(seconds / 604800)} weeks`;
}

// ─── Status helpers ──────────────────────────────────────────────────────────

export function getStatusColor(status: EscrowStatus): string {
  const map: Record<EscrowStatus, string> = {
    initialized: '#6B7280',
    funded: '#00D4FF',
    completed: '#00FF88',
    disputed: '#FFB800',
    resolved: '#A855F7',
    cancelled: '#FF4D4D',
  };
  return map[status] ?? '#6B7280';
}

export function getStatusLabel(status: EscrowStatus): string {
  const map: Record<EscrowStatus, string> = {
    initialized: 'Initialized',
    funded: 'Funded',
    completed: 'Completed',
    disputed: 'Disputed',
    resolved: 'Resolved',
    cancelled: 'Cancelled',
  };
  return map[status] ?? status;
}

// ─── Reputation helpers ───────────────────────────────────────────────────────

export function getReputationTier(score: number): {
  label: string;
  color: string;
  icon: string;
  min: number;
  max: number;
} {
  for (const tier of [...REPUTATION_TIERS].reverse()) {
    if (score >= tier.min) return tier;
  }
  return REPUTATION_TIERS[0];
}

export function getReputationProgress(score: number): number {
  const tier = getReputationTier(score);
  if (tier.max === tier.min) return 100;
  return Math.min(100, ((score - tier.min) / (tier.max - tier.min)) * 100);
}

// ─── Number generation ────────────────────────────────────────────────────────

export function generateEscrowId(): bigint {
  return BigInt(Math.floor(Math.random() * Number.MAX_SAFE_INTEGER));
}

// ─── Copy to clipboard ────────────────────────────────────────────────────────

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// ─── Error parsing ─────────────────────────────────────────────────────────────

export function parseAnchorError(err: unknown): string {
  if (!err) return 'Unknown error';
  if (typeof err === 'string') return err;

  const anyErr = err as Record<string, unknown>;

  // Anchor error with code
  if (anyErr.error && typeof anyErr.error === 'object') {
    const anchorErr = anyErr.error as Record<string, unknown>;
    if (anchorErr.errorMessage) return String(anchorErr.errorMessage);
  }

  // Wallet adapter errors
  if (anyErr.message) {
    const msg = String(anyErr.message);
    if (msg.includes('User rejected')) return 'Transaction rejected by user';
    if (msg.includes('insufficient funds')) return 'Insufficient SOL balance';
    if (msg.includes('blockhash')) return 'Transaction expired — please retry';
    return msg;
  }

  return 'Transaction failed';
}
