-- Listing banner image for the Urgent Delivery SearchResults screen
-- (separate from the square home card `image` field).
ALTER TABLE urgent_delivery
  ADD COLUMN IF NOT EXISTS banner TEXT;

COMMENT ON COLUMN urgent_delivery.banner IS 'Wide promo image shown at the top of the Urgent Delivery listing screen';
