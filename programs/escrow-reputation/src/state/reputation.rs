// ============================================================================
// state/reputation.rs — On-chain reputation account per wallet
//
// PDA derivation: seeds = [b"reputation", wallet.as_ref()]
//
// One reputation account exists per wallet, lazily initialised on first
// interaction. Using a PDA per-wallet (rather than a global mapping) gives
// us O(1) lookups and natural account ownership by the program.
//
// Scoring model (detailed in README):
//   • Starts at 100 (neutral / no history).
//   • Hard ceiling: 1000 — prevents runaway scores via Sybil farming.
//   • Floor: 0 — reputation cannot go negative.
//   • +10 for successfully completing an escrow (both parties).
//   • +5  for winning a dispute.
//   • -10 for losing a dispute.
//   • Counters track raw activity so UIs can show nuanced history.
// ============================================================================

use anchor_lang::prelude::*;

/// Starting reputation score for a new wallet.
pub const REPUTATION_INITIAL_SCORE: u64 = 100;

/// Maximum reputation score — hard ceiling to prevent exploitation.
pub const REPUTATION_MAX_SCORE: u64 = 1_000;

/// Points awarded to both parties on escrow completion.
pub const REPUTATION_COMPLETION_BONUS: u64 = 10;

/// Points awarded to the dispute winner.
pub const REPUTATION_WIN_BONUS: u64 = 5;

/// Points deducted from the dispute loser.
pub const REPUTATION_LOSS_PENALTY: u64 = 10;

/// PDA seed prefix.
pub const REPUTATION_SEED: &[u8] = b"reputation";

/// On-chain space for a Reputation account:
///   8  (discriminator)
///   32 (wallet Pubkey)
///   8  (score u64)
///   8  (total_completed u64)
///   8  (total_disputed u64)
///   8  (total_as_initiator u64)
///   8  (total_as_counterparty u64)
///   1  (bump u8)
/// = 81 bytes; padded to 128 for future-proofing.
pub const REPUTATION_SPACE: usize = 128;

/// Per-wallet on-chain reputation account.
///
/// SECURITY NOTES:
/// • Only the escrow program writes to this account (owned by program_id).
/// • All score mutations use checked arithmetic to prevent overflow/underflow.
/// • The wallet field is set on init and never mutated; any derivation that
///   doesn't match produces an InvalidSeeds error automatically via Anchor.
#[account]
pub struct Reputation {
    /// The wallet this reputation belongs to.
    pub wallet: Pubkey,

    /// Current aggregate score. Starts at REPUTATION_INITIAL_SCORE.
    /// Capped at REPUTATION_MAX_SCORE. Floor is 0.
    pub score: u64,

    /// Total number of escrows completed (as either party).
    pub total_completed: u64,

    /// Total number of disputes this wallet has been involved in.
    pub total_disputed: u64,

    /// Number of escrows where this wallet was the initiator.
    pub total_as_initiator: u64,

    /// Number of escrows where this wallet was the counterparty.
    pub total_as_counterparty: u64,

    /// PDA bump; stored to avoid recomputation.
    pub bump: u8,
}

impl Reputation {
    /// Apply a completion bonus, capping at REPUTATION_MAX_SCORE.
    ///
    /// Returns the new score value.
    pub fn apply_completion_bonus(&mut self) -> Result<u64> {
        // Use saturating_add then cap — simpler and just as safe as checked here
        // because we clamp explicitly to the max ceiling.
        let new_score = self
            .score
            .checked_add(REPUTATION_COMPLETION_BONUS)
            .ok_or(anchor_lang::error::Error::from(
                crate::errors::EscrowError::ArithmeticOverflow,
            ))?;
        self.score = new_score.min(REPUTATION_MAX_SCORE);
        Ok(self.score)
    }

    /// Apply a dispute win bonus, capping at REPUTATION_MAX_SCORE.
    pub fn apply_win_bonus(&mut self) -> Result<u64> {
        let new_score = self
            .score
            .checked_add(REPUTATION_WIN_BONUS)
            .ok_or(anchor_lang::error::Error::from(
                crate::errors::EscrowError::ArithmeticOverflow,
            ))?;
        self.score = new_score.min(REPUTATION_MAX_SCORE);
        Ok(self.score)
    }

    /// Apply a dispute loss penalty, flooring at 0.
    pub fn apply_loss_penalty(&mut self) -> u64 {
        // Saturating sub: if score < penalty, result is 0. No underflow possible.
        self.score = self.score.saturating_sub(REPUTATION_LOSS_PENALTY);
        self.score
    }
}
