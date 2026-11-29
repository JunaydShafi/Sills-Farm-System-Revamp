-- View Banking tables: bank accounts and their transactions.
-- Adds two new tables. Does not change any existing table.
--
-- Run once against sills_farm_dev:
--   npx prisma db execute --file scripts/sql/banking.sql
--
-- Safe to run again: tables and indexes are only created if missing.

BEGIN;

-- Create the tables as the shared team role so every developer can use them.
SET LOCAL ROLE dream_schema_owner;

CREATE TABLE IF NOT EXISTS public.bank_accounts (
    id SERIAL PRIMARY KEY,
    account_number VARCHAR(20) NOT NULL UNIQUE CHECK (length(trim(account_number)) > 0),
    name VARCHAR(100) NOT NULL CHECK (length(trim(name)) > 0),
    description VARCHAR(255),
    ledger_account VARCHAR(100),
    opening_balance NUMERIC(14, 2) NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.bank_transactions (
    id SERIAL PRIMARY KEY,
    bank_account_id INTEGER NOT NULL
        REFERENCES public.bank_accounts(id) ON DELETE RESTRICT ON UPDATE NO ACTION,
    transaction_date DATE NOT NULL,
    reference VARCHAR(30) NOT NULL,
    transaction_type VARCHAR(20) NOT NULL
        CHECK (transaction_type IN ('Deposit', 'Check', 'Transfer', 'Misc')),
    description VARCHAR(255) NOT NULL,
    payee VARCHAR(150),
    deposit_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (deposit_amount >= 0),
    payment_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (payment_amount >= 0),
    transfer_id UUID,
    transfer_account_id INTEGER
        REFERENCES public.bank_accounts(id) ON DELETE RESTRICT ON UPDATE NO ACTION,
    created_by VARCHAR(150) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (bank_account_id, reference),
    -- Every transaction is either money in or money out, never both or neither.
    CHECK ((deposit_amount > 0) <> (payment_amount > 0)),
    -- Checks need a payee; transfers need the other account.
    CHECK (transaction_type <> 'Check' OR payee IS NOT NULL),
    CHECK ((transaction_type = 'Transfer') = (transfer_id IS NOT NULL AND transfer_account_id IS NOT NULL)),
    CHECK (transfer_account_id IS NULL OR transfer_account_id <> bank_account_id)
);

CREATE INDEX IF NOT EXISTS bank_transactions_bank_account_id_transaction_date_idx
ON public.bank_transactions(bank_account_id, transaction_date);

CREATE INDEX IF NOT EXISTS bank_transactions_transfer_id_idx
ON public.bank_transactions(transfer_id);

COMMIT;
