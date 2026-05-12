import { useState, useEffect, useCallback } from 'react';
import { PublicKey } from '@solana/web3.js';
import { useConnection, useAnchorWallet } from '@solana/wallet-adapter-react';
import { getProvider, getProgram } from '@/lib/anchor';
import { PROGRAM_ID } from '@/lib/constants';
import { getReputationPDA } from '@/lib/utils';

export interface ReputationData {
  wallet: PublicKey;
  score: number;
  completedEscrows: number;
  disputedEscrows: number;
  totalVolume: bigint;
  lastActivity: number;
  bump: number;
}

export function useReputation(walletAddress?: string) {
  const { connection } = useConnection();
  const anchorWallet = useAnchorWallet();
  const [reputation, setReputation] = useState<ReputationData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchReputation = useCallback(
    async (address: string) => {
      setLoading(true);
      setError(null);
      try {
        let pubkey: PublicKey;
        try {
          pubkey = new PublicKey(address);
        } catch {
          setError('Invalid wallet address');
          return;
        }

        const dummyWallet = anchorWallet || {
          publicKey: pubkey,
          signTransaction: async (tx: unknown) => tx as never,
          signAllTransactions: async (txs: unknown[]) => txs as never,
        };

        const provider = getProvider(dummyWallet as never, connection);
        const program = getProgram(provider);
        const [repPDA] = getReputationPDA(pubkey, PROGRAM_ID);

        try {
          const rep = await program.account.reputation.fetch(repPDA);
          setReputation({
            wallet: rep.wallet as PublicKey,
            score: rep.score as number,
            completedEscrows: rep.completedEscrows as number,
            disputedEscrows: rep.disputedEscrows as number,
            totalVolume: BigInt((rep.totalVolume as { toString(): string }).toString()),
            lastActivity: rep.lastActivity as number,
            bump: rep.bump as number,
          });
        } catch {
          // Reputation account doesn't exist yet → score 0
          setReputation({
            wallet: pubkey,
            score: 0,
            completedEscrows: 0,
            disputedEscrows: 0,
            totalVolume: 0n,
            lastActivity: 0,
            bump: 0,
          });
        }
      } catch (err) {
        console.error('fetchReputation error:', err);
        setError('Failed to fetch reputation');
      } finally {
        setLoading(false);
      }
    },
    [connection, anchorWallet]
  );

  useEffect(() => {
    if (walletAddress) {
      fetchReputation(walletAddress);
    }
  }, [walletAddress, fetchReputation]);

  return { reputation, loading, error, refetch: () => walletAddress && fetchReputation(walletAddress) };
}
