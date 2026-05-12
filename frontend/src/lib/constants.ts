import { PublicKey, clusterApiUrl } from '@solana/web3.js';

export const PROGRAM_ID = new PublicKey(
  process.env.NEXT_PUBLIC_PROGRAM_ID || 'EscRep111111111111111111111111111111111111111'
);

export const NETWORK = (process.env.NEXT_PUBLIC_SOLANA_NETWORK || 'devnet') as
  | 'devnet'
  | 'mainnet-beta'
  | 'testnet';

export const RPC_URL =
  process.env.NEXT_PUBLIC_SOLANA_RPC_URL || clusterApiUrl('devnet');

export const SOL_PRICE_USD = Number(process.env.NEXT_PUBLIC_SOL_PRICE_USD || 150);

export const LAMPORTS_PER_SOL = 1_000_000_000;

export const ESCROW_SEED = 'escrow';
export const REPUTATION_SEED = 'reputation';
export const VAULT_SEED = 'vault';

export const TIMEOUT_OPTIONS = [
  { label: '1 Hour', seconds: 3600 },
  { label: '6 Hours', seconds: 21600 },
  { label: '12 Hours', seconds: 43200 },
  { label: '1 Day', seconds: 86400 },
  { label: '3 Days', seconds: 259200 },
  { label: '7 Days', seconds: 604800 },
  { label: '14 Days', seconds: 1209600 },
  { label: '30 Days', seconds: 2592000 },
];

export const REPUTATION_TIERS = [
  { min: 0, max: 199, label: 'Newcomer', color: '#6B7280', icon: '◆' },
  { min: 200, max: 399, label: 'Trusted', color: '#3B82F6', icon: '◆◆' },
  { min: 400, max: 699, label: 'Reliable', color: '#00FF88', icon: '◆◆◆' },
  { min: 700, max: 999, label: 'Elite', color: '#FFB800', icon: '◆◆◆◆' },
  { min: 1000, max: 1000, label: 'Diamond', color: '#00D4FF', icon: '◆◆◆◆◆' },
] as const;

export const ESCROW_STATUS = {
  INITIALIZED: 'initialized',
  FUNDED: 'funded',
  COMPLETED: 'completed',
  DISPUTED: 'disputed',
  RESOLVED: 'resolved',
  CANCELLED: 'cancelled',
} as const;

export type EscrowStatus = (typeof ESCROW_STATUS)[keyof typeof ESCROW_STATUS];

export const SOLSCAN_BASE =
  NETWORK === 'mainnet-beta'
    ? 'https://solscan.io'
    : `https://solscan.io`;

export function getSolscanTxUrl(sig: string) {
  return `${SOLSCAN_BASE}/tx/${sig}?cluster=${NETWORK}`;
}

export function getSolscanAccountUrl(addr: string) {
  return `${SOLSCAN_BASE}/account/${addr}?cluster=${NETWORK}`;
}
