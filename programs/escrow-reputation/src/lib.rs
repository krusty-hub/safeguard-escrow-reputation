// ============================================================================
// lib.rs — Program entry point for the Escrow + Reputation Protocol
//
// Program ID (devnet placeholder):
//   EscRep1111111111111111111111111111111111111
//
// This module wires all instruction contexts and handlers together.
// Every public instruction is listed here; internal logic lives in
// the `instructions/` sub-modules for clean separation.
//
// Architecture summary:
//   • 2 PDA account types: Escrow (per-deal) and Reputation (per-wallet).
//   • State machine in Escrow.status enforces lifecycle rules.
//   • All authority checks are duplicated: Anchor constraints + handler guards.
//   • Events emitted on every state change for off-chain indexers.
//   • All math uses checked arithmetic; no unwrap/expect/todo/panic.
// ============================================================================

use anchor_lang::prelude::*;

pub mod errors;
pub mod events;
pub mod instructions;
pub mod state;

use instructions::{
    approve_completion::{self, ApproveCompletion},
    claim_funds::{self, ClaimFunds},
    fund_escrow::{self, FundEscrow},
    initialize_escrow::{self, InitializeEscrow},
    raise_dispute::{self, RaiseDispute},
    resolve_dispute::{self, ResolveDispute},
    timeout_cancel::{self, TimeoutCancel},
};

declare_id!("EscRep1111111111111111111111111111111111111");

#[program]
pub mod escrow_reputation {
    use super::*;

    // ─── 1. Initialize Escrow ─────────────────────────────────────────────
    //
    // Creates the escrow PDA and records all deal metadata.
    // Does NOT transfer SOL; call fund_escrow next.
    //
    // Args:
    //   escrow_id        — unique u64 chosen by the initiator
    //   amount           — lamports to be locked (> 0)
    //   description      — deal description (≤ 200 chars)
    //   timeout_seconds  — seconds until cancel is permitted [3600, 2592000]
    pub fn initialize_escrow(
        ctx: Context<InitializeEscrow>,
        escrow_id: u64,
        amount: u64,
        description: String,
        timeout_seconds: i64,
    ) -> Result<()> {
        initialize_escrow::handler(ctx, escrow_id, amount, description, timeout_seconds)
    }

    // ─── 2. Fund Escrow ───────────────────────────────────────────────────
    //
    // Initiator deposits exactly escrow.amount lamports into the PDA.
    // Status transitions: Initialized → Funded.
    pub fn fund_escrow(ctx: Context<FundEscrow>) -> Result<()> {
        fund_escrow::handler(ctx)
    }

    // ─── 3. Approve Completion ────────────────────────────────────────────
    //
    // Either party marks their approval. When both have approved, funds are
    // auto-released to the counterparty and reputation updated.
    // Re-approving is a no-op (idempotent).
    pub fn approve_completion(ctx: Context<ApproveCompletion>) -> Result<()> {
        approve_completion::handler(ctx)
    }

    // ─── 4. Raise Dispute ─────────────────────────────────────────────────
    //
    // Either party escalates a Funded escrow to Disputed.
    // Once disputed, only the arbiter can resolve it.
    pub fn raise_dispute(ctx: Context<RaiseDispute>) -> Result<()> {
        raise_dispute::handler(ctx)
    }

    // ─── 5. Resolve Dispute ───────────────────────────────────────────────
    //
    // Arbiter decides the winner. release_to_counterparty = true sends funds
    // to the counterparty; false refunds the initiator.
    //
    // Args:
    //   release_to_counterparty — true = counterparty wins, false = initiator wins
    pub fn resolve_dispute(
        ctx: Context<ResolveDispute>,
        release_to_counterparty: bool,
    ) -> Result<()> {
        resolve_dispute::handler(ctx, release_to_counterparty)
    }

    // ─── 6. Claim Funds ───────────────────────────────────────────────────
    //
    // Explicit fund claim for the counterparty after Completed status.
    // In the normal flow, approve_completion auto-transfers; this covers
    // deferred or manual claim UX patterns.
    pub fn claim_funds(ctx: Context<ClaimFunds>) -> Result<()> {
        claim_funds::handler(ctx)
    }

    // ─── 7. Timeout Cancel ────────────────────────────────────────────────
    //
    // Initiator cancels after the deadline. Refunds SOL if escrow was Funded.
    // Valid from: Initialized or Funded, only after created_at + timeout_seconds.
    pub fn timeout_cancel(ctx: Context<TimeoutCancel>) -> Result<()> {
        timeout_cancel::handler(ctx)
    }
}
