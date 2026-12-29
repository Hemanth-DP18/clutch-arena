-- Phase 1: player session expiry. Existing sessions are invalidated on rollout.
ALTER TABLE ca_players
  ADD COLUMN IF NOT EXISTS token_expires_at timestamptz;

UPDATE ca_players
SET token_expires_at = now()
WHERE token_expires_at IS NULL;
