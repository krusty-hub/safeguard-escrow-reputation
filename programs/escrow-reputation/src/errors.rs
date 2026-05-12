// ============================================================================
// errors.rs — Custom error enum for the Escrow + Reputation protocol
//
// Security design principle: Every authority check, state guard, and
// validation that fails must emit a named error — never a panic or unwrap.
// This makes audit trails precise and prevents any ambiguous failure modes.
// ============================================================================

use anchor_lang::prelude::*;

#[error_code]
pub enum EscrowError {
    // ─── Identity / Role errors ────────────────────────────────────────────
    /// Initiator and counterparty must be different wallets.
    #[msg("Initiator and counterparty cannot be the same wallet")]
    SameParty,

    /// Arbiter must be distinct from both the initiator and counterparty
    /// to prevent collusion in dispute resolution.
    #[msg("Arbiter must be different from both initiator and counterparty")]
    ArbiterConflict,

    /// The signing account does not match the escrow's initiator field.
    #[msg("Only the escrow initiator can perform this action")]
    UnauthorizedInitiator,

    /// The signing account does not match the escrow's counterparty field.
    #[msg("Only the counterparty can perform this action")]
    UnauthorizedCounterparty,

    /// Caller must be either the initiator or the counterparty.
    #[msg("Caller must be an escrow participant (initiator or counterparty)")]
    UnauthorizedParticipant,

    /// Caller must be the designated arbiter for this escrow.
    #[msg("Only the designated arbiter can resolve this dispute")]
    UnauthorizedArbiter,

    // ─── State machine errors ──────────────────────────────────────────────
    /// An instruction was called when the escrow is in the wrong state.
    /// For example, trying to fund an already-funded escrow.
    #[msg("Escrow is not in the Initialized state")]
    EscrowNotInitialized,

    /// Operation requires escrow to be in the Funded state.
    #[msg("Escrow is not in the Funded state")]
    EscrowNotFunded,

    /// Operation requires escrow to be in the Disputed state.
    #[msg("Escrow is not in the Disputed state")]
    EscrowNotDisputed,

    /// Funds have already been claimed; prevents double-claim attacks.
    #[msg("Funds have already been claimed from this escrow")]
    AlreadyClaimed,

    /// The escrow must be in Completed status for fund claiming.
    #[msg("Escrow is not in the Completed state")]
    EscrowNotCompleted,

    // ─── Parameter validation errors ──────────────────────────────────────
    /// Escrow amount must be greater than zero.
    #[msg("Escrow amount must be greater than zero lamports")]
    ZeroAmount,

    /// Timeout must be between 1 hour and 30 days (inclusive).
    #[msg("Timeout must be between 3600 seconds (1 hour) and 2592000 seconds (30 days)")]
    InvalidTimeout,

    /// Description string exceeds the 200-character maximum.
    #[msg("Description must be 200 characters or fewer")]
    DescriptionTooLong,

    // ─── Financial / arithmetic errors ────────────────────────────────────
    /// Checked arithmetic overflowed. Should never occur in practice given
    /// u64 bounds, but we surface it explicitly rather than panicking.
    #[msg("Arithmetic overflow detected in a financial calculation")]
    ArithmeticOverflow,

    /// Checked arithmetic underflowed (result would be negative).
    #[msg("Arithmetic underflow detected in a financial calculation")]
    ArithmeticUnderflow,

    /// Insufficient lamport balance to fund the escrow.
    #[msg("Initiator has insufficient lamports to fund the escrow")]
    InsufficientFunds,

    // ─── Timing errors ────────────────────────────────────────────────────
    /// Timeout has not yet elapsed; cancellation not yet permitted.
    #[msg("Escrow timeout has not elapsed yet; cancellation not permitted")]
    TimeoutNotElapsed,

    // ─── Winner validation (dispute resolution) ───────────────────────────
    /// The supplied winner account is not one of the two escrow parties.
    #[msg("Winner must be either the initiator or the counterparty")]
    InvalidWinner,

    // ─── Reputation errors ────────────────────────────────────────────────
    /// Reputation score would exceed the hard cap of 1000.
    #[msg("Reputation score cannot exceed the maximum of 1000")]
    ReputationCapExceeded,
}
