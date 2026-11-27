-- "Me too 🫣" — the reaction a confession card ("Finally Saying It") offers.
--
-- Same table, same toggle function; only the whitelist grows. lib/reactions.ts
-- is the source this list is checked against (REACTIONS plus ME_TOO).

ALTER TABLE card_reactions DROP CONSTRAINT IF EXISTS card_reactions_emoji_check;
ALTER TABLE card_reactions ADD CONSTRAINT card_reactions_emoji_check
  CHECK (emoji IN ('❤️', '🥹', '😂', '🔥', '🥺', '🙏', '🫣'));
