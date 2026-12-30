-- Add indexed HMAC lookup column for fast O(1) recovery verification
ALTER TABLE private.user_recovery
  ADD COLUMN IF NOT EXISTS code_lookup text UNIQUE;
