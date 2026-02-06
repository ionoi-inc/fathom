-- Migration: Add eth_amount column to faucet_claims table
-- This column tracks the amount of ETH distributed alongside FATHOM tokens
--
-- SAFE OPERATIONS:
-- - Adds a new column to existing table
-- - Uses IF NOT EXISTS to prevent errors if column already exists
-- - Sets default to 0 for existing rows
-- - No data deletion or modification of existing data

-- Add eth_amount column
ALTER TABLE faucet_claims
ADD COLUMN IF NOT EXISTS eth_amount NUMERIC DEFAULT 0;

-- Update comment to reflect ETH tracking
COMMENT ON COLUMN faucet_claims.eth_amount IS 'Amount of ETH distributed (in ETH, not wei)';

-- Update table comment
COMMENT ON TABLE faucet_claims IS 'Faucet claims tracking for FID-wallet relationship monitoring, including both FATHOM tokens and ETH';

