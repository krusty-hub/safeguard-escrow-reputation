// ============================================================================
// instructions/initialize_escrow.rs
//
// Creates an escrow PDA and records all deal parameters.
// SOL is NOT transferred here — that happens in fund_escrow.
//
// SECURITY CHECKLIST:
// [✓] counterparty ≠ initiator                  (SameParty)
// [✓] arbiter ≠ initiator AND arbiter ≠ cpty    (ArbiterConflict)
// [✓] amount > 0                                (ZeroAmount)
// [✓] timeout in [3600, 2592000]               (InvalidTimeout)
// [✓] description ≤ 200 chars                  (DescriptionTooLong)
// [✓] PDA uniqueness via seeds + escrow_id     (anchor constraint)
// [✓] Reputation account lazily init'd          (init_if_needed)
// ============================================================================

use anchor_lang::prelude::*;

use crate::{
    errors::EscrowError,
    events::EscrowInitialized,
    state::{
        escrow::{Escrow, EscrowStatus, ESCROW_SEED, ESCROW_SPACE, MAX_DESCRIPTION_LEN,
                 MIN_TIMEOUT_SECS, MAX_TIMEOUT_SECS},
        reputation::{Reputation, REPUTATION_INITIAL_SCORE, REPUTATION_SEED, REPUTATION_SPACE},
    },
};

// ─── Account Validation Struct ────────────────────────────────────────────────

#[derive(Accounts)]
#[instruction(escrow_id: u64)]
pub struct InitializeEscrow<'info> {
    /// The wallet initiating the escrow. Must be a signer and will pay
    /// for the escrow PDA rent.
    #[account(mut)]
    pub initiator: Signer<'info>,

    /// The intended counterparty. Checked != initiator via a constraint.
    /// We use UncheckedAccount here to avoid fetching account data for a
    /// pure key-equality check; the constraint enforces this statically.
    ///
    /// CHECK: We only need the public key; the constraint below verifies
    /// it differs from the initiator and arbiter.
    #[account(
        constraint = counterparty.key() != initiator.key() @ EscrowError::SameParty,
        constraint = counterparty.key() != arbiter.key()   @ EscrowError::ArbiterConflict,
    )]
    pub counterparty: UncheckedAccount<'info>,

    /// The arbiter who can resolve disputes. Must differ from both parties.
    ///
    /// CHECK: Only the public key is stored; we validate it != initiator
    /// and != counterparty via constraints above and below.
    #[account(
        constraint = arbiter.key() != initiator.key() @ EscrowError::ArbiterConflict,
    )]
    pub arbiter: UncheckedAccount<'info>,

    /// The escrow PDA. Seeded by [b"escrow", initiator, escrow_id_le_bytes],
    /// which makes each (initiator, escrow_id) pair globally unique.
    /// `init` ensures this account doesn't already exist — preventing
    /// any re-initialization attack.
    #[account(
        init,
        payer = initiator,
        space = ESCROW_SPACE,
        seeds = [ESCROW_SEED, initiator.key().as_ref(), &escrow_id.to_le_bytes()],
        bump,
    )]
    pub escrow: Account<'info, Escrow>,

    /// Initiator's reputation PDA. Created on first interaction.
    /// `init_if_needed` is safe here because the PDA is derived from the
    /// initiator's key — only the initiator can pay to initialise it, and
    /// the program immediately writes a known-good initial state.
    #[account(
        init_if_needed,
        payer = initiator,
        space = REPUTATION_SPACE,
        seeds = [REPUTATION_SEED, initiator.key().as_ref()],
        bump,
    )]
    pub initiator_reputation: Account<'info, Reputation>,

    pub system_program: Program<'info, System>,
}

// ─── Instruction Handler ──────────────────────────────────────────────────────

pub fn handler(
    ctx: Context<InitializeEscrow>,
    escrow_id: u64,
    amount: u64,
    description: String,
    timeout_seconds: i64,
) -> Result<()> {
    // ── 1. Validate parameters ────────────────────────────────────────────
    require!(amount > 0, EscrowError::ZeroAmount);

    require!(
        timeout_seconds >= MIN_TIMEOUT_SECS && timeout_seconds <= MAX_TIMEOUT_SECS,
        EscrowError::InvalidTimeout
    );

    require!(
        description.len() <= MAX_DESCRIPTION_LEN,
        EscrowError::DescriptionTooLong
    );

    // ── 2. Capture clock before any mutations ────────────────────────────
    let clock = Clock::get()?;
    let now = clock.unix_timestamp;

    // ── 3. Initialise escrow account (effects before interactions) ────────
    let escrow = &mut ctx.accounts.escrow;
    escrow.escrow_id             = escrow_id;
    escrow.initiator             = ctx.accounts.initiator.key();
    escrow.counterparty          = ctx.accounts.counterparty.key();
    escrow.arbiter               = ctx.accounts.arbiter.key();
    escrow.amount                = amount;
    escrow.description           = description;
    escrow.status                = EscrowStatus::Initialized;
    escrow.initiator_approved    = false;
    escrow.counterparty_approved = false;
    escrow.created_at            = now;
    escrow.timeout_seconds       = timeout_seconds;
    escrow.bump                  = ctx.bumps.escrow;
    escrow.claimed               = false;

    // ── 4. Lazily initialise reputation if it's a fresh account ──────────
    //
    // SECURITY: We check wallet == Pubkey::default() to detect a newly
    // allocated account (Anchor zero-fills new accounts). If already
    // initialised, we simply increment the initiator counter.
    let rep = &mut ctx.accounts.initiator_reputation;
    if rep.wallet == Pubkey::default() {
        rep.wallet              = ctx.accounts.initiator.key();
        rep.score               = REPUTATION_INITIAL_SCORE;
        rep.total_completed     = 0;
        rep.total_disputed      = 0;
        rep.total_as_initiator  = 0;
        rep.total_as_counterparty = 0;
        rep.bump                = ctx.bumps.initiator_reputation;
    }
    // Increment initiator deal counter (checked to prevent overflow).
    rep.total_as_initiator = rep
        .total_as_initiator
        .checked_add(1)
        .ok_or(EscrowError::ArithmeticOverflow)?;

    // ── 5. Emit event ────────────────────────────────────────────────────
    emit!(EscrowInitialized {
        escrow_id,
        initiator:    ctx.accounts.initiator.key(),
        counterparty: ctx.accounts.counterparty.key(),
        arbiter:      ctx.accounts.arbiter.key(),
        amount,
        timeout:      timeout_seconds,
    });

    Ok(())
}
