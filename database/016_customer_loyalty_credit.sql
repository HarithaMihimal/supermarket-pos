BEGIN;

CREATE TABLE IF NOT EXISTS customers (
  customer_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  branch_id BIGINT NOT NULL REFERENCES branches(branch_id),
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(30),
  email VARCHAR(255),
  loyalty_points INTEGER NOT NULL DEFAULT 0 CHECK (loyalty_points >= 0),
  credit_limit NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (credit_limit >= 0),
  account_balance NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (account_balance >= 0),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_branch_phone
  ON customers(branch_id, phone)
  WHERE phone IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_branch_email
  ON customers(branch_id, lower(email))
  WHERE email IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_customers_branch_name
  ON customers(branch_id, full_name);

ALTER TABLE sales
  ADD COLUMN IF NOT EXISTS customer_id BIGINT REFERENCES customers(customer_id),
  ADD COLUMN IF NOT EXISTS loyalty_points_redeemed INTEGER NOT NULL DEFAULT 0 CHECK (loyalty_points_redeemed >= 0),
  ADD COLUMN IF NOT EXISTS loyalty_points_earned INTEGER NOT NULL DEFAULT 0 CHECK (loyalty_points_earned >= 0);

ALTER TABLE payments
  DROP CONSTRAINT IF EXISTS payments_amount_check,
  DROP CONSTRAINT IF EXISTS payments_payment_method_check;

ALTER TABLE payments
  ADD CONSTRAINT payments_amount_check CHECK (amount >= 0),
  ADD CONSTRAINT payments_payment_method_check
    CHECK (payment_method IN ('cash', 'card', 'bank_transfer', 'store_credit'));

CREATE TABLE IF NOT EXISTS customer_transactions (
  transaction_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id BIGINT NOT NULL REFERENCES customers(customer_id),
  branch_id BIGINT NOT NULL REFERENCES branches(branch_id),
  sale_id BIGINT REFERENCES sales(sale_id),
  transaction_type VARCHAR(30) NOT NULL
    CHECK (transaction_type IN ('sale', 'payment', 'loyalty_earn', 'loyalty_redeem', 'adjustment')),
  amount_delta NUMERIC(12,2) NOT NULL DEFAULT 0,
  points_delta INTEGER NOT NULL DEFAULT 0,
  note VARCHAR(500),
  created_by BIGINT REFERENCES users(user_id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_transactions_customer_date
  ON customer_transactions(customer_id, created_at DESC);

ALTER TABLE returns
  DROP CONSTRAINT IF EXISTS returns_refund_method_check,
  ADD CONSTRAINT returns_refund_method_check
    CHECK (refund_method IN ('cash', 'card', 'bank_transfer', 'store_credit'));

COMMIT;
