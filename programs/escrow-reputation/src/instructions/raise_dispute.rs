// ============================================================================
// instructions/raise_dispute.rs
//
// Either party can escalate a funded escrow to Disputed status, handing
// control to the designated arbiter.
//
// SECURITY CHECKLIST:
// [✓] Only Funded escrows can be disputed            (status guard)
// [✓] Caller must be initiator or counterparty       (role check)
// [✓] Atomic state transition prevents race          (status updated first)
// [✓] Reputation counters incremented for both       (both parties tracked)
// ============================================================================

use anchor_lang::prelude::*;

use crate::{
    errors::EscrowError,
    events::DisputeRaised,
    state::{
        escrow::{Escrow, EscrowStatus, ESCROW_SEED},
        reputation::{Reputation, REPUTATION_SEED, REPUTATION_INITIAL_SCORE, REPUTATION_SPACE},
    },
};

// ─── Account Validation Struct ────────────────────────────────────────────────

#[derive(Accounts)]
pub struct RaiseDispute<'info> {
    /// Must be either the initiator or the counterparty.
    pub caller: Signer<'info>,

    #[account(
        mut,
        seeds = [ESCROW_SEED, escrow.initiator.as_ref(), &escrow.escrow_id.to_le_bytes()],
        bump = escrow.bump,
    )]
    pub escrow: Account<'info, Escrow>,

    /// Initiator reputation — updated to record the dispute.
    #[account(
        init_if_needed,
        payer = caller,
        space = REPUTATION_SPACE,
        seeds = [REPUTATION_SEED, escrow.initiator.as_ref()],
        bump,
    )]
    pub initiator_reputation: Account<'info, Reputation>,

    /// Counterparty reputation — updated to record the dispute.
    #[account(
        init_if_needed,
        payer = caller,
        space = REPUTATION_SPACE,
        seeds = [REPUTATION_SEED, escrow.counterparty.as_ref()],
        bump,
    )]
    pub counterparty_reputation: Account<'info, Reputation>,

    pub system_program: Program<'info, System>,
}

// ─── Instruction Handler ──────────────────────────────────────────────────────

pub fn handler(ctx: Context<RaiseDispute>) -> Result<()> {
    // ── 1. State guard ────────────────────────────────────────────────────
    require!(
        ctx.accounts.escrow.status == EscrowStatus::Funded,
        EscrowError::EscrowNotFunded
    );

    let caller_key = ctx.accounts.caller.key();
    let escrow     = &mut ctx.accounts.escrow;

    // ── 2. Role check ─────────────────────────────────────────────────────
    require!(
        caller_key == escrow.initiator || caller_key == escrow.counterparty,
        EscrowError::UnauthorizedParticipant
    );

    // ── 3. Effects: atomically transition to Disputed ─────────────────────
    escrow.status = EscrowStatus::Disputed;

    // ── 4. Update dispute counters for both reputation accounts ───────────
    let initiator_key    = escrow.initiator;
    let counterparty_key = escrow.counterparty;
    let escrow_id        = escrow.escrow_id;

    let initiator_rep = &mut ctx.accounts.initiator_reputation;
    if initiator_rep.wallet == Pubkey::default() {
        initiator_rep.wallet = initiator_key;
        initiator_rep.score  = REPUTATION_INITIAL_SCORE;
        initiator_rep.bump   = ctx.bumps.initiator_reputation;
    }
    initiator_rep.total_disputed = initiator_rep
        .total_disputed
        .checked_add(1)
        .ok_or(EscrowError::ArithmeticOverflow)?;

    let counterparty_rep = &mut ctx.accounts.counterparty_reputation;
    if counterparty_rep.wallet == Pubkey::default() {
        counterparty_rep.wallet = counterparty_key;
        counterparty_rep.score  = REPUTATION_INITIAL_SCORE;
        counterparty_rep.bump   = ctx.bumps.counterparty_reputation;
    }
    counterparty_rep.total_disputed = counterparty_rep
        .total_disputed
        .checked_add(1)
        .ok_or(EscrowError::ArithmeticOverflow)?;

    // ── 5. Emit event ────────────────────────────────────────────────────
    emit!(DisputeRaised {
        escrow_id,
        raised_by: caller_key,
    });

    Ok(())
}
