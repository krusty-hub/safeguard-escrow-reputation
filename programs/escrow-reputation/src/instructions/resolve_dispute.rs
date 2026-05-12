// ============================================================================
// instructions/resolve_dispute.rs
//
// The arbiter decides which party wins the dispute and triggers fund transfer.
//
// SECURITY CHECKLIST:
// [✓] Only Disputed escrows can be resolved          (status guard)
// [✓] Only the designated arbiter can call this      (has_one + role check)
// [✓] Winner must be initiator or counterparty       (explicit key check)
// [✓] Reputation: winner +5, loser -10 (floor 0)    (saturating_sub)
// [✓] CEI: status = Resolved before lamport transfer
// [✓] Checked arithmetic on all lamport math
// ============================================================================

use anchor_lang::prelude::*;

use crate::{
    errors::EscrowError,
    events::DisputeResolved,
    state::{
        escrow::{Escrow, EscrowStatus, ESCROW_SEED},
        reputation::{Reputation, REPUTATION_SEED, REPUTATION_INITIAL_SCORE, REPUTATION_SPACE},
    },
};

// ─── Account Validation Struct ────────────────────────────────────────────────

#[derive(Accounts)]
pub struct ResolveDispute<'info> {
    /// Must be the escrow's designated arbiter.
    #[account(
        constraint = arbiter.key() == escrow.arbiter @ EscrowError::UnauthorizedArbiter
    )]
    pub arbiter: Signer<'info>,

    /// The escrow PDA in Disputed state.
    #[account(
        mut,
        seeds = [ESCROW_SEED, escrow.initiator.as_ref(), &escrow.escrow_id.to_le_bytes()],
        bump = escrow.bump,
    )]
    pub escrow: Account<'info, Escrow>,

    /// The winner's account — receives lamports.
    /// Must be either the initiator or the counterparty (validated in handler).
    ///
    /// CHECK: key is compared against escrow.initiator / escrow.counterparty
    /// inside the handler. We cannot use `has_one` for a conditional field.
    #[account(mut)]
    pub winner: UncheckedAccount<'info>,

    /// The loser's account — reputation penalised.
    ///
    /// CHECK: validated as the non-winner party in handler.
    #[account(mut)]
    pub loser: UncheckedAccount<'info>,

    /// Winner's reputation PDA.
    #[account(
        init_if_needed,
        payer = arbiter,
        space = REPUTATION_SPACE,
        seeds = [REPUTATION_SEED, winner.key().as_ref()],
        bump,
    )]
    pub winner_reputation: Account<'info, Reputation>,

    /// Loser's reputation PDA.
    #[account(
        init_if_needed,
        payer = arbiter,
        space = REPUTATION_SPACE,
        seeds = [REPUTATION_SEED, loser.key().as_ref()],
        bump,
    )]
    pub loser_reputation: Account<'info, Reputation>,

    pub system_program: Program<'info, System>,
}

// ─── Instruction Handler ──────────────────────────────────────────────────────

pub fn handler(ctx: Context<ResolveDispute>, release_to_counterparty: bool) -> Result<()> {
    // ── 1. State guard ────────────────────────────────────────────────────
    require!(
        ctx.accounts.escrow.status == EscrowStatus::Disputed,
        EscrowError::EscrowNotDisputed
    );

    let escrow       = &mut ctx.accounts.escrow;
    let initiator    = escrow.initiator;
    let counterparty = escrow.counterparty;
    let amount       = escrow.amount;
    let escrow_id    = escrow.escrow_id;

    // ── 2. Validate winner and loser accounts ─────────────────────────────
    //
    // SECURITY: We derive expected winner/loser purely from the escrow's
    // stored keys — the arbiter cannot supply arbitrary winner accounts.
    let (expected_winner, expected_loser) = if release_to_counterparty {
        (counterparty, initiator)
    } else {
        (initiator, counterparty)
    };

    require!(
        ctx.accounts.winner.key() == expected_winner,
        EscrowError::InvalidWinner
    );
    require!(
        ctx.accounts.loser.key() == expected_loser,
        EscrowError::InvalidWinner
    );

    // ── 3. Effects: mark Resolved BEFORE lamport transfer (CEI) ──────────
    escrow.status  = EscrowStatus::Resolved;
    escrow.claimed = true;

    // ── 4. Interactions: transfer lamports from escrow → winner ───────────
    let escrow_lamports = ctx.accounts.escrow.to_account_info().lamports();
    require!(escrow_lamports >= amount, EscrowError::InsufficientFunds);

    **ctx.accounts.escrow.to_account_info().try_borrow_mut_lamports()? = escrow_lamports
        .checked_sub(amount)
        .ok_or(EscrowError::ArithmeticUnderflow)?;

    let winner_lamports = ctx.accounts.winner.to_account_info().lamports();
    **ctx.accounts.winner.to_account_info().try_borrow_mut_lamports()? = winner_lamports
        .checked_add(amount)
        .ok_or(EscrowError::ArithmeticOverflow)?;

    // ── 5. Update reputation ──────────────────────────────────────────────
    let winner_rep = &mut ctx.accounts.winner_reputation;
    if winner_rep.wallet == Pubkey::default() {
        winner_rep.wallet = expected_winner;
        winner_rep.score  = REPUTATION_INITIAL_SCORE;
        winner_rep.bump   = ctx.bumps.winner_reputation;
    }
    winner_rep.apply_win_bonus()?;

    let loser_rep = &mut ctx.accounts.loser_reputation;
    if loser_rep.wallet == Pubkey::default() {
        loser_rep.wallet = expected_loser;
        loser_rep.score  = REPUTATION_INITIAL_SCORE;
        loser_rep.bump   = ctx.bumps.loser_reputation;
    }
    // saturating_sub handles the floor-at-0 case automatically.
    loser_rep.apply_loss_penalty();

    // ── 6. Emit event ─────────────────────────────────────────────────────
    emit!(DisputeResolved {
        escrow_id,
        winner: expected_winner,
        amount,
    });

    Ok(())
}
