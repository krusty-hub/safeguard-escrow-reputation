export type EscrowReputation = {
  version: '0.1.0';
  name: 'escrow_reputation';
  instructions: [
    {
      name: 'initializeEscrow';
      accounts: [
        { name: 'initiator'; isMut: true; isSigner: true },
        { name: 'counterparty'; isMut: false; isSigner: false },
        { name: 'arbiter'; isMut: false; isSigner: false },
        { name: 'escrow'; isMut: true; isSigner: false },
        { name: 'vault'; isMut: true; isSigner: false },
        { name: 'initiatorReputation'; isMut: true; isSigner: false },
        { name: 'systemProgram'; isMut: false; isSigner: false },
        { name: 'rent'; isMut: false; isSigner: false },
      ];
      args: [
        { name: 'escrowId'; type: 'u64' },
        { name: 'amount'; type: 'u64' },
        { name: 'timeoutSeconds'; type: 'i64' },
        { name: 'description'; type: 'string' },
      ];
    },
    {
      name: 'fundEscrow';
      accounts: [
        { name: 'initiator'; isMut: true; isSigner: true },
        { name: 'escrow'; isMut: true; isSigner: false },
        { name: 'vault'; isMut: true; isSigner: false },
        { name: 'systemProgram'; isMut: false; isSigner: false },
      ];
      args: [];
    },
    {
      name: 'approveCompletion';
      accounts: [
        { name: 'signer'; isMut: true; isSigner: true },
        { name: 'escrow'; isMut: true; isSigner: false },
        { name: 'signerReputation'; isMut: true; isSigner: false },
        { name: 'counterpartyReputation'; isMut: true; isSigner: false },
        { name: 'systemProgram'; isMut: false; isSigner: false },
      ];
      args: [];
    },
    {
      name: 'raiseDispute';
      accounts: [
        { name: 'signer'; isMut: true; isSigner: true },
        { name: 'escrow'; isMut: true; isSigner: false },
      ];
      args: [{ name: 'reason'; type: 'string' }];
    },
    {
      name: 'resolveDispute';
      accounts: [
        { name: 'arbiter'; isMut: true; isSigner: true },
        { name: 'escrow'; isMut: true; isSigner: false },
        { name: 'vault'; isMut: true; isSigner: false },
        { name: 'initiator'; isMut: true; isSigner: false },
        { name: 'counterparty'; isMut: true; isSigner: false },
        { name: 'initiatorReputation'; isMut: true; isSigner: false },
        { name: 'counterpartyReputation'; isMut: true; isSigner: false },
        { name: 'systemProgram'; isMut: false; isSigner: false },
      ];
      args: [
        { name: 'initiatorShare'; type: 'u8' },
        { name: 'counterpartyShare'; type: 'u8' },
      ];
    },
    {
      name: 'timeoutCancel';
      accounts: [
        { name: 'initiator'; isMut: true; isSigner: true },
        { name: 'escrow'; isMut: true; isSigner: false },
        { name: 'vault'; isMut: true; isSigner: false },
        { name: 'systemProgram'; isMut: false; isSigner: false },
      ];
      args: [];
    },
    {
      name: 'claimFunds';
      accounts: [
        { name: 'counterparty'; isMut: true; isSigner: true },
        { name: 'escrow'; isMut: true; isSigner: false },
        { name: 'vault'; isMut: true; isSigner: false },
        { name: 'counterpartyReputation'; isMut: true; isSigner: false },
        { name: 'systemProgram'; isMut: false; isSigner: false },
      ];
      args: [];
    },
    {
      name: 'initializeReputation';
      accounts: [
        { name: 'wallet'; isMut: true; isSigner: true },
        { name: 'reputation'; isMut: true; isSigner: false },
        { name: 'systemProgram'; isMut: false; isSigner: false },
        { name: 'rent'; isMut: false; isSigner: false },
      ];
      args: [];
    },
  ];
  accounts: [
    {
      name: 'Escrow';
      type: {
        kind: 'struct';
        fields: [
          { name: 'escrowId'; type: 'u64' },
          { name: 'initiator'; type: 'publicKey' },
          { name: 'counterparty'; type: 'publicKey' },
          { name: 'arbiter'; type: 'publicKey' },
          { name: 'amount'; type: 'u64' },
          { name: 'timeoutSeconds'; type: 'i64' },
          { name: 'createdAt'; type: 'i64' },
          { name: 'description'; type: 'string' },
          { name: 'status'; type: { defined: 'EscrowStatus' } },
          { name: 'initiatorApproved'; type: 'bool' },
          { name: 'counterpartyApproved'; type: 'bool' },
          { name: 'bump'; type: 'u8' },
          { name: 'vaultBump'; type: 'u8' },
        ];
      };
    },
    {
      name: 'Reputation';
      type: {
        kind: 'struct';
        fields: [
          { name: 'wallet'; type: 'publicKey' },
          { name: 'score'; type: 'u32' },
          { name: 'completedEscrows'; type: 'u32' },
          { name: 'disputedEscrows'; type: 'u32' },
          { name: 'totalVolume'; type: 'u64' },
          { name: 'lastActivity'; type: 'i64' },
          { name: 'bump'; type: 'u8' },
        ];
      };
    },
  ];
  types: [
    {
      name: 'EscrowStatus';
      type: {
        kind: 'enum';
        variants: [
          { name: 'Initialized' },
          { name: 'Funded' },
          { name: 'Completed' },
          { name: 'Disputed' },
          { name: 'Resolved' },
          { name: 'Cancelled' },
        ];
      };
    },
  ];
  errors: [
    { code: 6000; name: 'InvalidAmount'; msg: 'Amount must be greater than zero' },
    { code: 6001; name: 'InvalidTimeout'; msg: 'Timeout must be between 1 hour and 30 days' },
    { code: 6002; name: 'InvalidStatus'; msg: 'Invalid escrow status for this operation' },
    { code: 6003; name: 'Unauthorized'; msg: 'Unauthorized: not a party to this escrow' },
    { code: 6004; name: 'TimeoutNotReached'; msg: 'Timeout period has not been reached yet' },
    { code: 6005; name: 'AlreadyApproved'; msg: 'This party has already approved completion' },
    { code: 6006; name: 'SameParties'; msg: 'Initiator and counterparty must be different' },
    { code: 6007; name: 'DescriptionTooLong'; msg: 'Description exceeds 200 characters' },
  ];
};

export const IDL: EscrowReputation = {
  version: '0.1.0',
  name: 'escrow_reputation',
  instructions: [
    {
      name: 'initializeEscrow',
      accounts: [
        { name: 'initiator', isMut: true, isSigner: true },
        { name: 'counterparty', isMut: false, isSigner: false },
        { name: 'arbiter', isMut: false, isSigner: false },
        { name: 'escrow', isMut: true, isSigner: false },
        { name: 'vault', isMut: true, isSigner: false },
        { name: 'initiatorReputation', isMut: true, isSigner: false },
        { name: 'systemProgram', isMut: false, isSigner: false },
        { name: 'rent', isMut: false, isSigner: false },
      ],
      args: [
        { name: 'escrowId', type: 'u64' },
        { name: 'amount', type: 'u64' },
        { name: 'timeoutSeconds', type: 'i64' },
        { name: 'description', type: 'string' },
      ],
    },
    {
      name: 'fundEscrow',
      accounts: [
        { name: 'initiator', isMut: true, isSigner: true },
        { name: 'escrow', isMut: true, isSigner: false },
        { name: 'vault', isMut: true, isSigner: false },
        { name: 'systemProgram', isMut: false, isSigner: false },
      ],
      args: [],
    },
    {
      name: 'approveCompletion',
      accounts: [
        { name: 'signer', isMut: true, isSigner: true },
        { name: 'escrow', isMut: true, isSigner: false },
        { name: 'signerReputation', isMut: true, isSigner: false },
        { name: 'counterpartyReputation', isMut: true, isSigner: false },
        { name: 'systemProgram', isMut: false, isSigner: false },
      ],
      args: [],
    },
    {
      name: 'raiseDispute',
      accounts: [
        { name: 'signer', isMut: true, isSigner: true },
        { name: 'escrow', isMut: true, isSigner: false },
      ],
      args: [{ name: 'reason', type: 'string' }],
    },
    {
      name: 'resolveDispute',
      accounts: [
        { name: 'arbiter', isMut: true, isSigner: true },
        { name: 'escrow', isMut: true, isSigner: false },
        { name: 'vault', isMut: true, isSigner: false },
        { name: 'initiator', isMut: true, isSigner: false },
        { name: 'counterparty', isMut: true, isSigner: false },
        { name: 'initiatorReputation', isMut: true, isSigner: false },
        { name: 'counterpartyReputation', isMut: true, isSigner: false },
        { name: 'systemProgram', isMut: false, isSigner: false },
      ],
      args: [
        { name: 'initiatorShare', type: 'u8' },
        { name: 'counterpartyShare', type: 'u8' },
      ],
    },
    {
      name: 'timeoutCancel',
      accounts: [
        { name: 'initiator', isMut: true, isSigner: true },
        { name: 'escrow', isMut: true, isSigner: false },
        { name: 'vault', isMut: true, isSigner: false },
        { name: 'systemProgram', isMut: false, isSigner: false },
      ],
      args: [],
    },
    {
      name: 'claimFunds',
      accounts: [
        { name: 'counterparty', isMut: true, isSigner: true },
        { name: 'escrow', isMut: true, isSigner: false },
        { name: 'vault', isMut: true, isSigner: false },
        { name: 'counterpartyReputation', isMut: true, isSigner: false },
        { name: 'systemProgram', isMut: false, isSigner: false },
      ],
      args: [],
    },
    {
      name: 'initializeReputation',
      accounts: [
        { name: 'wallet', isMut: true, isSigner: true },
        { name: 'reputation', isMut: true, isSigner: false },
        { name: 'systemProgram', isMut: false, isSigner: false },
        { name: 'rent', isMut: false, isSigner: false },
      ],
      args: [],
    },
  ],
  accounts: [
    {
      name: 'Escrow',
      type: {
        kind: 'struct',
        fields: [
          { name: 'escrowId', type: 'u64' },
          { name: 'initiator', type: 'publicKey' },
          { name: 'counterparty', type: 'publicKey' },
          { name: 'arbiter', type: 'publicKey' },
          { name: 'amount', type: 'u64' },
          { name: 'timeoutSeconds', type: 'i64' },
          { name: 'createdAt', type: 'i64' },
          { name: 'description', type: 'string' },
          { name: 'status', type: { defined: 'EscrowStatus' } },
          { name: 'initiatorApproved', type: 'bool' },
          { name: 'counterpartyApproved', type: 'bool' },
          { name: 'bump', type: 'u8' },
          { name: 'vaultBump', type: 'u8' },
        ],
      },
    },
    {
      name: 'Reputation',
      type: {
        kind: 'struct',
        fields: [
          { name: 'wallet', type: 'publicKey' },
          { name: 'score', type: 'u32' },
          { name: 'completedEscrows', type: 'u32' },
          { name: 'disputedEscrows', type: 'u32' },
          { name: 'totalVolume', type: 'u64' },
          { name: 'lastActivity', type: 'i64' },
          { name: 'bump', type: 'u8' },
        ],
      },
    },
  ],
  types: [
    {
      name: 'EscrowStatus',
      type: {
        kind: 'enum',
        variants: [
          { name: 'Initialized' },
          { name: 'Funded' },
          { name: 'Completed' },
          { name: 'Disputed' },
          { name: 'Resolved' },
          { name: 'Cancelled' },
        ],
      },
    },
  ],
  errors: [
    { code: 6000, name: 'InvalidAmount', msg: 'Amount must be greater than zero' },
    { code: 6001, name: 'InvalidTimeout', msg: 'Timeout must be between 1 hour and 30 days' },
    { code: 6002, name: 'InvalidStatus', msg: 'Invalid escrow status for this operation' },
    { code: 6003, name: 'Unauthorized', msg: 'Unauthorized: not a party to this escrow' },
    { code: 6004, name: 'TimeoutNotReached', msg: 'Timeout period has not been reached yet' },
    { code: 6005, name: 'AlreadyApproved', msg: 'This party has already approved completion' },
    { code: 6006, name: 'SameParties', msg: 'Initiator and counterparty must be different' },
    { code: 6007, name: 'DescriptionTooLong', msg: 'Description exceeds 200 characters' },
  ],
};
