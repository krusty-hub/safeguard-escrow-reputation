import { useState, useEffect, useCallback } from 'react';
import { PublicKey } from '@solana/web3.js';
import { useConnection, useAnchorWallet } from '@solana/wallet-adapter-react';
import { getProvider, getProgram } from '@/lib/anchor';
import { PROGRAM_ID } from '@/lib/constants';
import type { EscrowStatus } from '@/lib/constants';

export interface EscrowAccount {
  publicKey: string;
  escrowId: string;
  initiator: string;
  counterparty: string;
  arbiter: string;
  amount: bigint;
  timeoutSeconds: number;
  createdAt: number;
  description: string;
  status: EscrowStatus;
  initiatorApproved: boolean;
  counterpartyApproved: boolean;
  bump: number;
  vaultBump: number;
}

// Mock escrows for demo when not connected
export const MOCK_ESCROWS: EscrowAccount[] = [
  {
    publicKey: 'mock_escrow_1',
    escrowId: '1001',
    initiator: 'AbCdEfGhIjKlMnOpQrStUvWxYz1234567890ABC',
    counterparty: 'XyZaBcDeFgHiJkLmNoPqRsTuVwXyZaBcDeFgHi',
    arbiter: 'ArbiterPubKey111111111111111111111111111',
    amount: BigInt(2_500_000_000),
    timeoutSeconds: 86400 * 3,
    createdAt: Math.floor(Date.now() / 1000) - 86400,
    description: 'Smart contract audit for DeFi protocol — Phase 1',
    status: 'funded',
    initiatorApproved: false,
    counterpartyApproved: false,
    bump: 255,
    vaultBump: 254,
  },
  {
    publicKey: 'mock_escrow_2',
    escrowId: '1002',
    initiator: 'BbCdEfGhIjKlMnOpQrStUvWxYz1234567890ABD',
    counterparty: 'AbCdEfGhIjKlMnOpQrStUvWxYz1234567890ABC',
    arbiter: 'ArbiterPubKey111111111111111111111111111',
    amount: BigInt(5_000_000_000),
    timeoutSeconds: 86400 * 7,
    createdAt: Math.floor(Date.now() / 1000) - 86400 * 2,
    description: 'NFT collection art commission — 10 unique pieces',
    status: 'disputed',
    initiatorApproved: true,
    counterpartyApproved: false,
    bump: 255,
    vaultBump: 253,
  },
  {
    publicKey: 'mock_escrow_3',
    escrowId: '1003',
    initiator: 'CcDdEeFfGgHhIiJjKkLlMmNnOoPpQqRrSsTtUu',
    counterparty: 'DdEeFfGgHhIiJjKkLlMmNnOoPpQqRrSsTtUuVv',
    arbiter: 'ArbiterPubKey111111111111111111111111111',
    amount: BigInt(1_000_000_000),
    timeoutSeconds: 86400,
    createdAt: Math.floor(Date.now() / 1000) - 86400 * 5,
    description: 'Website redesign and development',
    status: 'completed',
    initiatorApproved: true,
    counterpartyApproved: true,
    bump: 255,
    vaultBump: 252,
  },
  {
    publicKey: 'mock_escrow_4',
    escrowId: '1004',
    initiator: 'EeFfGgHhIiJjKkLlMmNnOoPpQqRrSsTtUuVvWw',
    counterparty: 'FfGgHhIiJjKkLlMmNnOoPpQqRrSsTtUuVvWwXx',
    arbiter: 'ArbiterPubKey222222222222222222222222222',
    amount: BigInt(750_000_000),
    timeoutSeconds: 86400 * 14,
    createdAt: Math.floor(Date.now() / 1000) - 3600 * 2,
    description: 'Solana program development — Token staking module',
    status: 'initialized',
    initiatorApproved: false,
    counterpartyApproved: false,
    bump: 255,
    vaultBump: 251,
  },
];

function parseStatus(rawStatus: Record<string, unknown>): EscrowStatus {
  if (rawStatus.initialized !== undefined) return 'initialized';
  if (rawStatus.funded !== undefined) return 'funded';
  if (rawStatus.completed !== undefined) return 'completed';
  if (rawStatus.disputed !== undefined) return 'disputed';
  if (rawStatus.resolved !== undefined) return 'resolved';
  if (rawStatus.cancelled !== undefined) return 'cancelled';
  return 'initialized';
}

export function useEscrows(walletAddress?: string) {
  const { connection } = useConnection();
  const anchorWallet = useAnchorWallet();
  const [escrows, setEscrows] = useState<EscrowAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchEscrows = useCallback(async () => {
    setLoading(true);
    setError(null);

    if (!anchorWallet) {
      // Return mock data for demo
      if (walletAddress) {
        setEscrows(MOCK_ESCROWS.filter(
          (e) => e.initiator === walletAddress || e.counterparty === walletAddress
        ));
      } else {
        setEscrows(MOCK_ESCROWS);
      }
      setLoading(false);
      return;
    }

    try {
      const provider = getProvider(anchorWallet, connection);
      const program = getProgram(provider);
      const allEscrows = await program.account.escrow.all();

      const parsed: EscrowAccount[] = allEscrows.map((e) => {
        const acc = e.account as Record<string, unknown>;
        return {
          publicKey: e.publicKey.toBase58(),
          escrowId: (acc.escrowId as { toString(): string }).toString(),
          initiator: (acc.initiator as PublicKey).toBase58(),
          counterparty: (acc.counterparty as PublicKey).toBase58(),
          arbiter: (acc.arbiter as PublicKey).toBase58(),
          amount: BigInt((acc.amount as { toString(): string }).toString()),
          timeoutSeconds: acc.timeoutSeconds as number,
          createdAt: acc.createdAt as number,
          description: acc.description as string,
          status: parseStatus(acc.status as Record<string, unknown>),
          initiatorApproved: acc.initiatorApproved as boolean,
          counterpartyApproved: acc.counterpartyApproved as boolean,
          bump: acc.bump as number,
          vaultBump: acc.vaultBump as number,
        };
      });

      const filtered = walletAddress
        ? parsed.filter(
            (e) => e.initiator === walletAddress || e.counterparty === walletAddress
          )
        : parsed;

      setEscrows(filtered);
    } catch (err) {
      console.error('fetchEscrows error:', err);
      setError('Failed to fetch escrows');
      setEscrows(MOCK_ESCROWS);
    } finally {
      setLoading(false);
    }
  }, [connection, anchorWallet, walletAddress]);

  useEffect(() => {
    fetchEscrows();
  }, [fetchEscrows]);

  const stats = {
    total: escrows.length,
    active: escrows.filter((e) => e.status === 'funded' || e.status === 'initialized').length,
    completed: escrows.filter((e) => e.status === 'completed').length,
    disputed: escrows.filter((e) => e.status === 'disputed').length,
    totalVolume: escrows.reduce((sum, e) => sum + e.amount, 0n),
  };

  return { escrows, loading, error, stats, refetch: fetchEscrows };
}
