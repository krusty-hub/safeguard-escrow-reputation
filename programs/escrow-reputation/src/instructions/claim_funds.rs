// ============================================================================
// instructions/claim_funds.rs
//
// Explicit claim instruction for the counterparty after both parties have
// approved and the escrow status is Completed.
//
// NOTE: In the primary happy path, approve_completion auto-transfers funds
// when the second approval lands. This instruction handles the edge case
// where the auto-transfer in approve_completion could not be completed
// (e.g., account not passed), or where front-ends want a separate "claim"
// UX step for the counterparty.
//
// SECURITY CHECKLIST:
// [✓] Only the counterparty can claim                   (has_one constraint)
// [✓] Escrow must be Completed                          (status guard)
// [✓] Double-claim prevention via claimed flag          (second guard)
// [✓] CEI: claimed = true BEFORE lamport transfer
// [✓] Checked lamport arithmetic
// ============================================================================

use anchor_lang::prelude::*;

use crate::{
    errors::EscrowError,
    events::FundsClaimed,
    state::escrow::{Escrow, EscrowStatus, ESCROW_SEED},
};

// ─── Account Validation Struct ────────────────────────────────────────────────

#[derive(Accounts)]
pub struct ClaimFunds<'info> {
    /// Must match escrow.counterparty — only the recipient can claim.
    #[account(
        mut,
        constraint = counterparty.key() == escrow.counterparty @ EscrowError::UnauthorizedCounterparty
    )]
    pub counterparty: Signer<'info>,

    /// The escrow PDA. Seeds verified; must be Completed and unclaimed.
    #[account(
        mut,
        seeds = [ESCROW_SEED, escrow.initiator.as_ref(), &escrow.escrow_id.to_le_bytes()],
        bump = escrow.bump,
    )]
    pub escrow: Account<'info, Escrow>,
}

// ─── Instruction Handler ──────────────────────────────────────────────────────

pub fn handler(ctx: Context<ClaimFunds>) -> Result<()> {
    // ── 1. State guards ───────────────────────────────────────────────────
    require!(
        ctx.accounts.escrow.status == EscrowStatus::Completed,
        EscrowError::EscrowNotCompleted
    );

    // Belt-and-suspenders: even if status is Completed, reject if already claimed.
    // This prevents any hypothetical race within the same slot.
    require!(
        !ctx.accounts.escrow.claimed,
        EscrowError::AlreadyClaimed
    );

    let amount    = ctx.accounts.escrow.amount;
    let escrow_id = ctx.accounts.escrow.escrow_id;

    // ── 2. Effects: mark claimed BEFORE transfer (CEI) ───────────────────
    ctx.accounts.escrow.claimed = true;

    // ── 3. Interactions: transfer lamports from escrow → counterparty ─────
    let escrow_lamports = ctx.accounts.escrow.to_account_info().lamports();
    require!(escrow_lamports >= amount, EscrowError::InsufficientFunds);

    **ctx.accounts.escrow.to_account_info().try_borrow_mut_lamports()? = escrow_lamports
        .checked_sub(amount)
        .ok_or(EscrowError::ArithmeticUnderflow)?;

    let counterparty_lamports = ctx.accounts.counterparty.to_account_info().lamports();
    **ctx.accounts.counterparty.to_account_info().try_borrow_mut_lamports()? = counterparty_lamports
        .checked_add(amount)
        .ok_or(EscrowError::ArithmeticOverflow)?;

    // ── 4. Emit event ─────────────────────────────────────────────────────
    emit!(FundsClaimed {
        escrow_id,
        claimant: ctx.accounts.counterparty.key(),
        amount,
    });

    Ok(())
}
