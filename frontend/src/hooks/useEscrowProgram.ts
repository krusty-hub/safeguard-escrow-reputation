import { useCallback, useState } from 'react';
import { useConnection, useAnchorWallet } from '@solana/wallet-adapter-react';
import { PublicKey, SystemProgram, SYSVAR_RENT_PUBKEY } from '@solana/web3.js';
import { BN } from '@coral-xyz/anchor';
import { getProvider, getProgram } from '@/lib/anchor';
import { PROGRAM_ID } from '@/lib/constants';
import { getEscrowPDA, getVaultPDA, getReputationPDA, parseAnchorError } from '@/lib/utils';

export type TxResult = { signature: string } | { error: string };

export interface InitializeEscrowArgs {
  escrowId: bigint;
  counterparty: PublicKey;
  arbiter: PublicKey;
  amount: bigint;
  timeoutSeconds: number;
  description: string;
}

export function useEscrowProgram() {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();
  const [loading, setLoading] = useState(false);

  const getProgInstance = useCallback(() => {
    if (!wallet) throw new Error('Wallet not connected');
    const provider = getProvider(wallet, connection);
    return getProgram(provider);
  }, [wallet, connection]);

  const initializeEscrow = useCallback(
    async (args: InitializeEscrowArgs): Promise<TxResult> => {
      setLoading(true);
      try {
        const program = getProgInstance();
        if (!wallet) throw new Error('Wallet not connected');

        const [escrowPDA] = getEscrowPDA(wallet.publicKey, args.escrowId, PROGRAM_ID);
        const [vaultPDA] = getVaultPDA(escrowPDA, PROGRAM_ID);
        const [reputationPDA] = getReputationPDA(wallet.publicKey, PROGRAM_ID);

        // Try to ensure reputation account exists
        try {
          await program.account.reputation.fetch(reputationPDA);
        } catch {
          // Initialize reputation if it doesn't exist — silently continue
        }

        const sig = await program.methods
          .initializeEscrow(
            new BN(args.escrowId.toString()),
            new BN(args.amount.toString()),
            new BN(args.timeoutSeconds),
            args.description
          )
          .accounts({
            initiator: wallet.publicKey,
            counterparty: args.counterparty,
            arbiter: args.arbiter,
            escrow: escrowPDA,
            vault: vaultPDA,
            initiatorReputation: reputationPDA,
            systemProgram: SystemProgram.programId,
            rent: SYSVAR_RENT_PUBKEY,
          })
          .rpc();

        return { signature: sig };
      } catch (err) {
        console.error('initializeEscrow error:', err);
        return { error: parseAnchorError(err) };
      } finally {
        setLoading(false);
      }
    },
    [getProgInstance, wallet]
  );

  const fundEscrow = useCallback(
    async (escrowPDA: PublicKey): Promise<TxResult> => {
      setLoading(true);
      try {
        const program = getProgInstance();
        if (!wallet) throw new Error('Wallet not connected');

        const [vaultPDA] = getVaultPDA(escrowPDA, PROGRAM_ID);

        const sig = await program.methods
          .fundEscrow()
          .accounts({
            initiator: wallet.publicKey,
            escrow: escrowPDA,
            vault: vaultPDA,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        return { signature: sig };
      } catch (err) {
        console.error('fundEscrow error:', err);
        return { error: parseAnchorError(err) };
      } finally {
        setLoading(false);
      }
    },
    [getProgInstance, wallet]
  );

  const approveCompletion = useCallback(
    async (escrowPDA: PublicKey, counterparty: PublicKey): Promise<TxResult> => {
      setLoading(true);
      try {
        const program = getProgInstance();
        if (!wallet) throw new Error('Wallet not connected');

        const [signerReputation] = getReputationPDA(wallet.publicKey, PROGRAM_ID);
        const [counterpartyReputation] = getReputationPDA(counterparty, PROGRAM_ID);

        const sig = await program.methods
          .approveCompletion()
          .accounts({
            signer: wallet.publicKey,
            escrow: escrowPDA,
            signerReputation,
            counterpartyReputation,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        return { signature: sig };
      } catch (err) {
        console.error('approveCompletion error:', err);
        return { error: parseAnchorError(err) };
      } finally {
        setLoading(false);
      }
    },
    [getProgInstance, wallet]
  );

  const raiseDispute = useCallback(
    async (escrowPDA: PublicKey, reason: string): Promise<TxResult> => {
      setLoading(true);
      try {
        const program = getProgInstance();
        if (!wallet) throw new Error('Wallet not connected');

        const sig = await program.methods
          .raiseDispute(reason)
          .accounts({
            signer: wallet.publicKey,
            escrow: escrowPDA,
          })
          .rpc();

        return { signature: sig };
      } catch (err) {
        console.error('raiseDispute error:', err);
        return { error: parseAnchorError(err) };
      } finally {
        setLoading(false);
      }
    },
    [getProgInstance, wallet]
  );

  const resolveDispute = useCallback(
    async (
      escrowPDA: PublicKey,
      initiator: PublicKey,
      counterparty: PublicKey,
      initiatorShare: number,
      counterpartyShare: number
    ): Promise<TxResult> => {
      setLoading(true);
      try {
        const program = getProgInstance();
        if (!wallet) throw new Error('Wallet not connected');

        const [vaultPDA] = getVaultPDA(escrowPDA, PROGRAM_ID);
        const [initiatorReputation] = getReputationPDA(initiator, PROGRAM_ID);
        const [counterpartyReputation] = getReputationPDA(counterparty, PROGRAM_ID);

        const sig = await program.methods
          .resolveDispute(initiatorShare, counterpartyShare)
          .accounts({
            arbiter: wallet.publicKey,
            escrow: escrowPDA,
            vault: vaultPDA,
            initiator,
            counterparty,
            initiatorReputation,
            counterpartyReputation,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        return { signature: sig };
      } catch (err) {
        console.error('resolveDispute error:', err);
        return { error: parseAnchorError(err) };
      } finally {
        setLoading(false);
      }
    },
    [getProgInstance, wallet]
  );

  const timeoutCancel = useCallback(
    async (escrowPDA: PublicKey): Promise<TxResult> => {
      setLoading(true);
      try {
        const program = getProgInstance();
        if (!wallet) throw new Error('Wallet not connected');

        const [vaultPDA] = getVaultPDA(escrowPDA, PROGRAM_ID);

        const sig = await program.methods
          .timeoutCancel()
          .accounts({
            initiator: wallet.publicKey,
            escrow: escrowPDA,
            vault: vaultPDA,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        return { signature: sig };
      } catch (err) {
        console.error('timeoutCancel error:', err);
        return { error: parseAnchorError(err) };
      } finally {
        setLoading(false);
      }
    },
    [getProgInstance, wallet]
  );

  const claimFunds = useCallback(
    async (escrowPDA: PublicKey): Promise<TxResult> => {
      setLoading(true);
      try {
        const program = getProgInstance();
        if (!wallet) throw new Error('Wallet not connected');

        const [vaultPDA] = getVaultPDA(escrowPDA, PROGRAM_ID);
        const [counterpartyReputation] = getReputationPDA(wallet.publicKey, PROGRAM_ID);

        const sig = await program.methods
          .claimFunds()
          .accounts({
            counterparty: wallet.publicKey,
            escrow: escrowPDA,
            vault: vaultPDA,
            counterpartyReputation,
            systemProgram: SystemProgram.programId,
          })
          .rpc();

        return { signature: sig };
      } catch (err) {
        console.error('claimFunds error:', err);
        return { error: parseAnchorError(err) };
      } finally {
        setLoading(false);
      }
    },
    [getProgInstance, wallet]
  );

  const fetchEscrow = useCallback(
    async (escrowPDA: PublicKey) => {
      try {
        const program = getProgInstance();
        return await program.account.escrow.fetch(escrowPDA);
      } catch (err) {
        console.error('fetchEscrow error:', err);
        return null;
      }
    },
    [getProgInstance]
  );

  const fetchAllEscrows = useCallback(async () => {
    try {
      const program = getProgInstance();
      return await program.account.escrow.all();
    } catch (err) {
      console.error('fetchAllEscrows error:', err);
      return [];
    }
  }, [getProgInstance]);

  return {
    loading,
    initializeEscrow,
    fundEscrow,
    approveCompletion,
    raiseDispute,
    resolveDispute,
    timeoutCancel,
    claimFunds,
    fetchEscrow,
    fetchAllEscrows,
  };
}
