-- Migration: Add seller status tracking to faucet_claims table
-- This allows us to cache seller detection results and avoid checking balances on every request
--
-- SAFE OPERATIONS:
-- - Adds new columns to existing table
-- - Uses IF NOT EXISTS to prevent errors if columns already exist
-- - Sets defaults for existing rows
-- - No data deletion or modification of existing data

-- Add seller status columns
ALTER TABLE faucet_claims
ADD COLUMN IF NOT EXISTS current_balance NUMERIC DEFAULT NULL,
ADD COLUMN IF NOT EXISTS is_seller BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS sold_amount NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_balance_check TIMESTAMPTZ DEFAULT NULL;

-- Add index for seller queries
CREATE INDEX IF NOT EXISTS idx_faucet_claims_is_seller ON faucet_claims(is_seller) WHERE is_seller = TRUE;
CREATE INDEX IF NOT EXISTS idx_faucet_claims_last_balance_check ON faucet_claims(last_balance_check);

-- Update comments
COMMENT ON COLUMN faucet_claims.current_balance IS 'Current FATHOM balance (cached, updated periodically)';
COMMENT ON COLUMN faucet_claims.is_seller IS 'Whether this claimer has sold their tokens (cached, updated periodically)';
COMMENT ON COLUMN faucet_claims.sold_amount IS 'Amount of FATHOM sold (cached, updated periodically)';
COMMENT ON COLUMN faucet_claims.last_balance_check IS 'Timestamp of last balance check';
