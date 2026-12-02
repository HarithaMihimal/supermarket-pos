BEGIN;

CREATE TABLE promotions (
  promotion_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  branch_id BIGINT NOT NULL REFERENCES branches(branch_id),
  name VARCHAR(120) NOT NULL,
  coupon_code VARCHAR(40),
  discount_type VARCHAR(20) NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value NUMERIC(12,2) NOT NULL CHECK (discount_value > 0),
  minimum_subtotal NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (minimum_subtotal >= 0),
  maximum_discount NUMERIC(12,2) CHECK (maximum_discount > 0),
  usage_limit INTEGER CHECK (usage_limit > 0),
  usage_count INTEGER NOT NULL DEFAULT 0 CHECK (usage_count >= 0),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by BIGINT NOT NULL REFERENCES users(user_id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (ends_at > starts_at),
  CHECK (discount_type <> 'percentage' OR discount_value <= 100)
);

CREATE UNIQUE INDEX idx_promotions_branch_coupon
  ON promotions(branch_id, upper(coupon_code))
  WHERE coupon_code IS NOT NULL;
CREATE INDEX idx_promotions_branch_active_dates
  ON promotions(branch_id, active, starts_at, ends_at);

ALTER TABLE sales
  ADD COLUMN IF NOT EXISTS promotion_id BIGINT REFERENCES promotions(promotion_id),
  ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0
    CHECK (discount_amount >= 0),
  ADD COLUMN IF NOT EXISTS loyalty_discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0
    CHECK (loyalty_discount_amount >= 0);

ALTER TABLE sale_items
  ADD COLUMN IF NOT EXISTS line_discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0
    CHECK (line_discount_amount >= 0);

ALTER TABLE returns
  DROP CONSTRAINT IF EXISTS returns_refund_amount_check,
  ADD CONSTRAINT returns_refund_amount_check CHECK (refund_amount >= 0);

ALTER TABLE return_items
  DROP CONSTRAINT IF EXISTS return_items_refund_amount_check,
  ADD CONSTRAINT return_items_refund_amount_check CHECK (refund_amount >= 0);

COMMIT;
