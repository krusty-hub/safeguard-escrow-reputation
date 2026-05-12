// ============================================================================
// state/escrow.rs — Escrow account definition
//
// PDA derivation:  seeds = [b"escrow", initiator.key().as_ref(),
//                           escrow_id.to_le_bytes().as_ref()]
//
// This derivation ties each escrow to its creator + a monotonically-chosen ID,
// making PDAs globally unique without a registry. The escrow_id lives inside
// the account as well so every reader can reconstruct and verify the seeds.
//
// Space calculation (SPACE constant below) is computed conservatively:
//   8  (discriminator)
//   8  (escrow_id u64)
//   32 (initiator Pubkey)
//   32 (counterparty Pubkey)
//   32 (arbiter Pubkey)
//   8  (amount u64)
//   4  (description prefix) + 200 (max bytes)
//   1  (EscrowStatus enum variant)
//   1  (initiator_approved bool)
//   1  (counterparty_approved bool)
//   8  (created_at i64)
//   8  (timeout_seconds i64)
//   1  (bump u8)
//   1  (claimed bool)
// = 346 bytes total; we round up to 400 for safety.
// ============================================================================

use anchor_lang::prelude::*;

/// Maximum description length in bytes.
pub const MAX_DESCRIPTION_LEN: usize = 200;

/// Minimum timeout: 1 hour in seconds.
pub const MIN_TIMEOUT_SECS: i64 = 3_600;

/// Maximum timeout: 30 days in seconds.
pub const MAX_TIMEOUT_SECS: i64 = 2_592_000;

/// On-chain space reserved for the Escrow account.
pub const ESCROW_SPACE: usize = 400;

/// PDA seed prefix.
pub const ESCROW_SEED: &[u8] = b"escrow";

/// All possible lifecycle states of an escrow deal.
///
/// State transitions (one-way, enforced by instruction guards):
///   Initialized ──fund──► Funded ──both_approve──► Completed ──claim──► (funds sent)
///                          │                           │
///                          ├──raise_dispute──► Disputed ──resolve──► Resolved
///                          │
///                          └──timeout──► Cancelled
///   Initialized ──timeout──► Cancelled
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, Debug)]
pub enum EscrowStatus {
    /// Escrow created; SOL not yet deposited.
    Initialized,
    /// SOL has been deposited by the initiator.
    Funded,
    /// Both parties approved; funds sent to counterparty.
    Completed,
    /// A dispute was raised; awaiting arbiter resolution.
    Disputed,
    /// Arbiter has resolved the dispute; funds distributed.
    Resolved,
    /// Cancelled due to timeout or pre-funding cancellation.
    Cancelled,
}

/// The main escrow deal account.
///
/// SECURITY NOTES:
/// • `status` acts as the primary reentrancy guard — all instructions check
///   this first before any transfer, and update it as part of
///   checks-effects-interactions.
/// • `claimed` provides a secondary guard specifically for the claim path,
///   preventing a hypothetical race where two claim txns land in the same
///   slot against a Completed escrow (belt-and-suspenders defence).
/// • `bump` is stored to avoid recomputing it in every instruction (saves CUs).
#[account]
pub struct Escrow {
    /// Unique identifier chosen by the initiator; part of the PDA seeds.
    pub escrow_id: u64,

    /// Wallet that created and funded the escrow.
    pub initiator: Pubkey,

    /// Wallet that receives funds on successful completion.
    pub counterparty: Pubkey,

    /// Neutral dispute resolver; cannot be either party.
    pub arbiter: Pubkey,

    /// Amount locked, in lamports.
    pub amount: u64,

    /// Human-readable deal description (max 200 chars / bytes).
    pub description: String,

    /// Current lifecycle state of the escrow.
    pub status: EscrowStatus,

    /// Whether the initiator has approved completion.
    pub initiator_approved: bool,

    /// Whether the counterparty has approved completion.
    pub counterparty_approved: bool,

    /// Unix timestamp of account creation (from Clock).
    pub created_at: i64,

    /// Seconds from creation after which the initiator may cancel.
    pub timeout_seconds: i64,

    /// PDA bump seed; stored to avoid recomputation.
    pub bump: u8,

    /// Guard against double-claim after Completed status.
    /// True once funds have been transferred to the counterparty.
    pub claimed: bool,
}
