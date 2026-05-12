// ============================================================================
// instructions/timeout_cancel.rs
//
// Allows the initiator to cancel the escrow and recover locked SOL once
// the timeout deadline has passed.
//
// Valid from: Initialized (no funds to return) or Funded (refund lamports).
//
// SECURITY CHECKLIST:
// [✓] Only the initiator can cancel                    (has_one constraint)
// [✓] Escrow must be Initialized or Funded             (status guard)
// [✓] Timestamp strictly >= created_at + timeout       (no early cancel)
// [✓] Checked addition for timestamp calculation        (overflow guard)
// [✓] CEI: status = Cancelled BEFORE lamport transfer
// [✓] Checked lamport arithmetic on refund
// ============================================================================

use anchor_lang::prelude::*;

use crate::{
    errors::EscrowError,
    events::EscrowCancelled,
    state::escrow::{Escrow, EscrowStatus, ESCROW_SEED},
};

// ─── Account Validation Struct ────────────────────────────────────────────────

#[derive(Accounts)]
pub struct TimeoutCancel<'info> {
    /// Must match escrow.initiator — only creator can trigger timeout cancel.
    #[account(
        mut,
        constraint = initiator.key() == escrow.initiator @ EscrowError::UnauthorizedInitiator
    )]
    pub initiator: Signer<'info>,

    /// The escrow PDA. Seeds verified.
    #[account(
        mut,
        seeds = [ESCROW_SEED, initiator.key().as_ref(), &escrow.escrow_id.to_le_bytes()],
        bump = escrow.bump,
    )]
    pub escrow: Account<'info, Escrow>,
}

// ─── Instruction Handler ──────────────────────────────────────────────────────

pub fn handler(ctx: Context<TimeoutCancel>) -> Result<()> {
    // ── 1. State guard ────────────────────────────────────────────────────
    //
    // Cancellation is only valid when the escrow has NOT yet been resolved,
    // disputed, completed, or already cancelled.
    let status = &ctx.accounts.escrow.status;
    let is_cancellable = matches!(
        status,
        EscrowStatus::Initialized | EscrowStatus::Funded
    );
    require!(is_cancellable, EscrowError::EscrowNotFunded); // covers both states

    // ── 2. Timestamp check ────────────────────────────────────────────────
    //
    // SECURITY: We use Clock::get() which is the Solana SVM's authoritative
    // clock. Validators can shift the timestamp by at most ~1–2 slots
    // (~800 ms), which is negligible for hour+ timeouts.
    let clock  = Clock::get()?;
    let now    = clock.unix_timestamp;

    let deadline = ctx.accounts.escrow.created_at
        .checked_add(ctx.accounts.escrow.timeout_seconds)
        .ok_or(EscrowError::ArithmeticOverflow)?;

    require!(now >= deadline, EscrowError::TimeoutNotElapsed);

    // ── 3. Determine whether funds need to be refunded ───────────────────
    let was_funded = ctx.accounts.escrow.status == EscrowStatus::Funded;
    let amount     = ctx.accounts.escrow.amount;
    let escrow_id  = ctx.accounts.escrow.escrow_id;

    // ── 4. Effects: mark cancelled BEFORE any transfer (CEI) ─────────────
    ctx.accounts.escrow.status = EscrowStatus::Cancelled;

    // ── 5. Interactions: refund if funded ─────────────────────────────────
    let reason;
    if was_funded {
        reason = "timeout".to_string();

        let escrow_lamports = ctx.accounts.escrow.to_account_info().lamports();
        require!(escrow_lamports >= amount, EscrowError::InsufficientFunds);

        **ctx.accounts.escrow.to_account_info().try_borrow_mut_lamports()? = escrow_lamports
            .checked_sub(amount)
            .ok_or(EscrowError::ArithmeticUnderflow)?;

        let initiator_lamports = ctx.accounts.initiator.to_account_info().lamports();
        **ctx.accounts.initiator.to_account_info().try_borrow_mut_lamports()? = initiator_lamports
            .checked_add(amount)
            .ok_or(EscrowError::ArithmeticOverflow)?;
    } else {
        reason = "pre-fund-cancel".to_string();
        // No lamports to return; escrow only holds rent which stays in account.
    }

    // ── 6. Emit event ─────────────────────────────────────────────────────
    emit!(EscrowCancelled {
        escrow_id,
        reason,
    });

    Ok(())
}
