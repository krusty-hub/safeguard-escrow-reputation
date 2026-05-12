// ============================================================================
// events.rs — Anchor event structs for every escrow state transition
//
// Security/audit design: Events are emitted AFTER state is committed, which
// means observers always see consistent on-chain state. Events include all
// fields needed for off-chain indexers to reconstruct the full lifecycle
// without re-querying account data.
//
// All events are indexed by escrow_id so that off-chain listeners can
// efficiently filter by deal without scanning all program logs.
// ============================================================================

use anchor_lang::prelude::*;

/// Emitted when an escrow account is first created (status: Initialized).
/// Counterparty and arbiter keys are included so front-ends can notify
/// involved parties without a separate account fetch.
#[event]
pub struct EscrowInitialized {
    /// Unique escrow identifier chosen by the initiator.
    pub escrow_id: u64,
    /// Wallet that created the escrow.
    pub initiator: Pubkey,
    /// Wallet that will receive funds on completion.
    pub counterparty: Pubkey,
    /// Neutral third-party dispute resolver.
    pub arbiter: Pubkey,
    /// Amount in lamports that will be held in escrow.
    pub amount: u64,
    /// Unix timestamp after which the initiator may cancel.
    pub timeout: i64,
}

/// Emitted when the initiator deposits SOL (status: Funded).
#[event]
pub struct EscrowFunded {
    pub escrow_id: u64,
    /// Amount deposited, in lamports (mirrors escrow.amount for indexers).
    pub amount: u64,
}

/// Emitted each time a participant marks their approval, before both sides
/// have approved. One party's approval is not completion.
#[event]
pub struct EscrowApproved {
    pub escrow_id: u64,
    /// Which party just approved (initiator or counterparty pubkey).
    pub approver: Pubkey,
}

/// Emitted when BOTH parties have approved and funds are released.
/// This is the happy-path terminal event.
#[event]
pub struct EscrowCompleted {
    pub escrow_id: u64,
    /// Recipient of the released funds.
    pub counterparty: Pubkey,
    /// Lamports released.
    pub amount: u64,
}

/// Emitted when a participant raises a dispute (status: Disputed).
#[event]
pub struct DisputeRaised {
    pub escrow_id: u64,
    /// Which party raised the dispute.
    pub raised_by: Pubkey,
}

/// Emitted when the arbiter resolves a dispute (status: Resolved).
#[event]
pub struct DisputeResolved {
    pub escrow_id: u64,
    /// Public key of the party that won the dispute.
    pub winner: Pubkey,
    /// Amount transferred to the winner.
    pub amount: u64,
}

/// Emitted when an escrow is cancelled, either via timeout or before funding.
#[event]
pub struct EscrowCancelled {
    pub escrow_id: u64,
    /// Human-readable reason: "timeout" or "pre-fund-cancel".
    pub reason: String,
}

/// Emitted when the counterparty explicitly claims funds after escrow
/// reaches Completed status. Note: with the approve_completion auto-transfer
/// path, claims are routed during approval. This event covers that flow too.
#[event]
pub struct FundsClaimed {
    pub escrow_id: u64,
    /// Wallet that received the funds.
    pub claimant: Pubkey,
    /// Lamports received.
    pub amount: u64,
}
