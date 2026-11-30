-- Rollback for 0070_limit_break_system_preset.sql: LIMIT BREAK goes back to the owner-only user preset of 0068.
-- The owner's user_presets row was never removed, so restoring the scope is enough. The app must also restore the private key in
-- src/features/presetCatalog/presetScope.ts, or LIMIT BREAK is shown under SYSTEM while the catalog loads.
UPDATE public.presets
SET scope = 'user'
WHERE engine_id = 'cinema2' AND preset_key = 'drmvyz.cinema2.limit-break';
