import { AnchorProvider, Program, setProvider } from '@coral-xyz/anchor';
import { Connection, PublicKey } from '@solana/web3.js';
import { AnchorWallet } from '@solana/wallet-adapter-react';
import { IDL, EscrowReputation } from './idl';
import { PROGRAM_ID, RPC_URL } from './constants';

export function getConnection(): Connection {
  return new Connection(RPC_URL, 'confirmed');
}

export function getProvider(
  wallet: AnchorWallet,
  connection: Connection
): AnchorProvider {
  const provider = new AnchorProvider(connection, wallet, {
    commitment: 'confirmed',
    preflightCommitment: 'confirmed',
  });
  setProvider(provider);
  return provider;
}

export function getProgram(provider: AnchorProvider): Program<EscrowReputation> {
  return new Program<EscrowReputation>(IDL, PROGRAM_ID, provider);
}

export function getReadonlyProvider(connection: Connection): AnchorProvider {
  // Dummy wallet for read-only operations
  const dummyWallet = {
    publicKey: PublicKey.default,
    signTransaction: async (tx: unknown) => tx,
    signAllTransactions: async (txs: unknown[]) => txs,
  } as AnchorWallet;
  return new AnchorProvider(connection, dummyWallet, { commitment: 'confirmed' });
}
