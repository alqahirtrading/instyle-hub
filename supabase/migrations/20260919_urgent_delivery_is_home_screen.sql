-- Home shortcut card for the quick-deal carousel (at most one plan).
ALTER TABLE urgent_delivery
  ADD COLUMN IF NOT EXISTS is_home_screen boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN urgent_delivery.is_home_screen IS
  'When true, this plan appears first in the home quick-deal carousel and navigates to the home tab instead of SearchResults. At most one plan may be true.';

CREATE UNIQUE INDEX IF NOT EXISTS urgent_delivery_one_home_screen_idx
  ON urgent_delivery ((is_home_screen))
  WHERE is_home_screen = true;
