// ============================================================================
// instructions/approve_completion.rs
//
// Either party can call this to signal approval of the deal.
// When BOTH have approved, funds are automatically released to the
// counterparty and reputation is updated.
//
// SECURITY CHECKLIST:
// [✓] Only initiator or counterparty can approve      (role check)
// [✓] Escrow must be Funded                           (status guard)
// [✓] Idempotent: re-approving by same party is no-op (checked flag)
// [✓] Completion path: CEI — state updated before transfer
// [✓] Reputation accounts validated via PDA seeds      (Anchor constraint)
// [✓] Checked arithmetic on lamport transfers          (checked_sub)
// ============================================================================

use anchor_lang::prelude::*;

use crate::{
    errors::EscrowError,
    events::{EscrowApproved, EscrowCompleted},
    state::{
        escrow::{Escrow, EscrowStatus, ESCROW_SEED},
        reputation::{Reputation, REPUTATION_SEED, REPUTATION_INITIAL_SCORE, REPUTATION_SPACE},
    },
};

// ─── Account Validation Struct ────────────────────────────────────────────────

#[derive(Accounts)]
pub struct ApproveCompletion<'info> {
    /// The approving party — must be the initiator or counterparty.
    pub approver: Signer<'info>,

    /// Counterparty's wallet — needed for fund transfer and reputation.
    ///
    /// CHECK: We validate counterparty.key() == escrow.counterparty in the
    /// instruction handler. The `has_one` macro only works for the signer;
    /// here counterparty may or may not be the signer depending on who calls.
    #[account(mut)]
    pub counterparty: UncheckedAccount<'info>,

    /// The escrow PDA. Seeds include escrow_id so we can verify derivation.
    #[account(
        mut,
        seeds = [ESCROW_SEED, escrow.initiator.as_ref(), &escrow.escrow_id.to_le_bytes()],
        bump = escrow.bump,
    )]
    pub escrow: Account<'info, Escrow>,

    /// Initiator's reputation PDA.
    #[account(
        init_if_needed,
        payer = approver,
        space = REPUTATION_SPACE,
        seeds = [REPUTATION_SEED, escrow.initiator.as_ref()],
        bump,
    )]
    pub initiator_reputation: Account<'info, Reputation>,

    /// Counterparty's reputation PDA.
    #[account(
        init_if_needed,
        payer = approver,
        space = REPUTATION_SPACE,
        seeds = [REPUTATION_SEED, escrow.counterparty.as_ref()],
        bump,
    )]
    pub counterparty_reputation: Account<'info, Reputation>,

    pub system_program: Program<'info, System>,
}

// ─── Instruction Handler ──────────────────────────────────────────────────────

pub fn handler(ctx: Context<ApproveCompletion>) -> Result<()> {
    // ── 1. State guard ────────────────────────────────────────────────────
    require!(
        ctx.accounts.escrow.status == EscrowStatus::Funded,
        EscrowError::EscrowNotFunded
    );

    // Validate that the counterparty account passed matches the escrow record.
    require!(
        ctx.accounts.counterparty.key() == ctx.accounts.escrow.counterparty,
        EscrowError::UnauthorizedCounterparty
    );

    let approver_key = ctx.accounts.approver.key();
    let escrow       = &mut ctx.accounts.escrow;

    // ── 2. Determine caller role and record approval (idempotent) ─────────
    if approver_key == escrow.initiator {
        // Idempotent: if already approved, skip silently rather than error.
        // This prevents a failed retry (due to network) from looking like an attack.
        if !escrow.initiator_approved {
            escrow.initiator_approved = true;
            emit!(EscrowApproved {
                escrow_id: escrow.escrow_id,
                approver: approver_key,
            });
        }
    } else if approver_key == escrow.counterparty {
        if !escrow.counterparty_approved {
            escrow.counterparty_approved = true;
            emit!(EscrowApproved {
                escrow_id: escrow.escrow_id,
                approver: approver_key,
            });
        }
    } else {
        // Caller is neither party — reject.
        return Err(EscrowError::UnauthorizedParticipant.into());
    }

    // ── 3. Check if both parties have now approved ────────────────────────
    if escrow.initiator_approved && escrow.counterparty_approved {
        let amount    = escrow.amount;
        let escrow_id = escrow.escrow_id;

        // EFFECTS: Mark completed and claimed BEFORE lamport transfer (CEI).
        escrow.status  = EscrowStatus::Completed;
        escrow.claimed = true;

        // INTERACTIONS: Transfer lamports from escrow PDA → counterparty.
        //
        // SECURITY: We use direct lamport manipulation here because the
        // escrow is a PDA owned by this program. System-program transfer
        // requires a signer; PDAs sign via seeds. Anchor's AccountInfo
        // lamport methods are safe in a single-threaded SVM context.
        //
        // We checked amount == escrow.amount which was validated > 0 at init.
        // We use checked_sub to ensure we never underflow the PDA balance.
        let escrow_lamports = ctx.accounts.escrow.to_account_info().lamports();
        require!(escrow_lamports >= amount, EscrowError::InsufficientFunds);

        **ctx.accounts.escrow.to_account_info().try_borrow_mut_lamports()? = escrow_lamports
            .checked_sub(amount)
            .ok_or(EscrowError::ArithmeticUnderflow)?;

        let counterparty_lamports = ctx.accounts.counterparty.to_account_info().lamports();
        **ctx.accounts.counterparty.to_account_info().try_borrow_mut_lamports()? = counterparty_lamports
            .checked_add(amount)
            .ok_or(EscrowError::ArithmeticOverflow)?;

        // ── 4. Update reputation scores ───────────────────────────────────
        //
        // Lazily bootstrap reputation accounts if needed.
        let initiator_rep = &mut ctx.accounts.initiator_reputation;
        if initiator_rep.wallet == Pubkey::default() {
            initiator_rep.wallet = escrow.initiator;
            initiator_rep.score  = REPUTATION_INITIAL_SCORE;
            initiator_rep.bump   = ctx.bumps.initiator_reputation;
        }
        initiator_rep.apply_completion_bonus()?;
        initiator_rep.total_completed = initiator_rep
            .total_completed
            .checked_add(1)
            .ok_or(EscrowError::ArithmeticOverflow)?;

        let counterparty_rep = &mut ctx.accounts.counterparty_reputation;
        if counterparty_rep.wallet == Pubkey::default() {
            counterparty_rep.wallet = escrow.counterparty;
            counterparty_rep.score  = REPUTATION_INITIAL_SCORE;
            counterparty_rep.bump   = ctx.bumps.counterparty_reputation;
        }
        counterparty_rep.apply_completion_bonus()?;
        counterparty_rep.total_completed = counterparty_rep
            .total_completed
            .checked_add(1)
            .ok_or(EscrowError::ArithmeticOverflow)?;
        counterparty_rep.total_as_counterparty = counterparty_rep
            .total_as_counterparty
            .checked_add(1)
            .ok_or(EscrowError::ArithmeticOverflow)?;

        // ── 5. Emit completion event ──────────────────────────────────────
        emit!(EscrowCompleted {
            escrow_id,
            counterparty: ctx.accounts.counterparty.key(),
            amount,
        });
    }

    Ok(())
}
