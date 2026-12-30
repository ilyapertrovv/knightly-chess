export const endings = [
  [
    'Queen mate',
    '7k/8/8/4K3/8/2Q5/8/8 w - - 0 1',
    'Win',
    'Use the queen to shrink the box. Bring your king closer before delivering mate.',
  ],
  [
    'Rook mate',
    '8/8/2k5/8/8/6K1/8/r7 b - - 0 1',
    'Win',
    'Cut off a rank or file with the rook. Use your king to force the enemy king back.',
  ],
  [
    'Key squares',
    '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
    'Win',
    'Lead with the king. Control the squares ahead of the pawn before advancing.',
  ],
  [
    'Rook pawn defense',
    '8/8/8/8/8/pk6/8/1K6 w - - 0 1',
    'Draw',
    'Occupy the promotion corner and keep the attacking king from pushing you out.',
  ],
  [
    'Pawn race',
    '8/8/7P/8/8/p7/8/2k3K1 b - - 0 1',
    'Win',
    'Count both races. Promote first and use checks to stop the other pawn.',
  ],
  [
    'Two bishops',
    '7k/8/8/4K3/8/2BB4/8/8 w - - 0 1',
    'Win',
    'Keep the bishops together. Build a diagonal barrier and march your king forward.',
  ],
  [
    'Wrong bishop',
    '6k1/4K3/7P/8/8/8/8/1B6 b - - 0 1',
    'Draw',
    'The bishop cannot control h8. Get into the corner and stay close.',
  ],
  [
    'Ladder mate',
    '8/8/6k1/8/8/2K5/8/rr6 b - - 0 1',
    'Win',
    'Alternate checks with the two rooks. Move a threatened rook to the far side.',
  ],
] as const
