-- Flat-price theatre packages that still show a film picker, and a per-extra-guest surcharge for them.
ALTER TABLE "Package"
  ADD COLUMN "requiresTitle" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "baseGuests" INTEGER,
  ADD COLUMN "extraGuestPrice" INTEGER;
