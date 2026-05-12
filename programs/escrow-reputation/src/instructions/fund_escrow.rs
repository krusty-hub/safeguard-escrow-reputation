// ============================================================================
// instructions/fund_escrow.rs
//
// Transfers SOL from the initiator into the escrow PDA.
//
// SECURITY CHECKLIST:
// [✓] Only initiator can fund                (has_one constraint)
// [✓] Escrow must be in Initialized state   (status guard before transfer)
// [✓] Double-fund prevention                (status → Funded before return)
// [✓] Checks-effects-interactions:          status updated BEFORE transfer
//     (Solana is synchronous so reentrancy via CPI is the actual risk — we
//      update state first anyway as best practice and for audit clarity)
// [✓] Lamport amount comes from stored escrow.amount (not a caller arg),
//     preventing the initiator from under-funding via a crafted argument.
// ============================================================================

use anchor_lang::{
    prelude::*,
    system_program::{transfer, Transfer},
};

use crate::{
    errors::EscrowError,
    events::EscrowFunded,
    state::escrow::{Escrow, EscrowStatus, ESCROW_SEED},
};

// ─── Account Validation Struct ────────────────────────────────────────────────

#[derive(Accounts)]
pub struct FundEscrow<'info> {
    /// Must be the same wallet that created the escrow.
    /// `has_one = initiator` checks escrow.initiator == this signer's key.
    #[account(mut)]
    pub initiator: Signer<'info>,

    /// The escrow PDA. `has_one` enforces authority, `mut` allows balance
    /// changes (PDA receives lamports). Seeds re-verified by Anchor.
    #[account(
        mut,
        has_one = initiator @ EscrowError::UnauthorizedInitiator,
        seeds = [ESCROW_SEED, initiator.key().as_ref(), &escrow.escrow_id.to_le_bytes()],
        bump = escrow.bump,
    )]
    pub escrow: Account<'info, Escrow>,

    pub system_program: Program<'info, System>,
}

// ─── Instruction Handler ──────────────────────────────────────────────────────

pub fn handler(ctx: Context<FundEscrow>) -> Result<()> {
    // ── 1. State guard — prevent double-funding ───────────────────────────
    //
    // SECURITY: If this check were absent, a second call after funding would
    // attempt to re-transfer escrow.amount lamports, doubling the locked funds
    // while the stored amount stays unchanged — a critical over-deposit bug.
    require!(
        ctx.accounts.escrow.status == EscrowStatus::Initialized,
        EscrowError::EscrowNotInitialized
    );

    // Snapshot amount before any mutation (avoids re-reading mutable ref).
    let amount = ctx.accounts.escrow.amount;

    // ── 2. Effects: update state BEFORE the transfer (CEI pattern) ────────
    ctx.accounts.escrow.status = EscrowStatus::Funded;

    // ── 3. Interactions: transfer SOL from initiator → escrow PDA ─────────
    //
    // We use the System Program's transfer CPI so Anchor handles the lamport
    // math and ownership checks. Direct lamport manipulation via
    // **ctx.accounts.initiator.lamports.borrow_mut() is intentionally
    // avoided to prevent bypassing system-program-enforced constraints.
    let cpi_ctx = CpiContext::new(
        ctx.accounts.system_program.to_account_info(),
        Transfer {
            from: ctx.accounts.initiator.to_account_info(),
            to:   ctx.accounts.escrow.to_account_info(),
        },
    );
    transfer(cpi_ctx, amount)?;

    // ── 4. Emit event ────────────────────────────────────────────────────
    emit!(EscrowFunded {
        escrow_id: ctx.accounts.escrow.escrow_id,
        amount,
    });

    Ok(())
}
