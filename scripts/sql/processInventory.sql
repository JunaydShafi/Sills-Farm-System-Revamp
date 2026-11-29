-- Proc Inventory tables (SFBMSR Proc Inventory).
-- Adds two new tables. Does not change processes, sale_items or any other table.
--
-- Run once against sills_farm_dev:
--   npx prisma db execute --file scripts/sql/processInventory.sql
--
-- Safe to run again: tables and indexes are only created if missing.

BEGIN;

-- Create the tables as the shared team role so every developer can use them.
SET LOCAL ROLE dream_schema_owner;

-- Pounds and status for one processing record.
-- Bagged lbs, adjustments and Bulk Inv lbs are calculated by the app.
CREATE TABLE IF NOT EXISTS public.process_inventory (
    id SERIAL PRIMARY KEY,
    process_id INTEGER NOT NULL UNIQUE
        REFERENCES public.processes(id) ON DELETE RESTRICT ON UPDATE NO ACTION,
    sale_item_id INTEGER
        REFERENCES public.sale_items(id) ON DELETE RESTRICT ON UPDATE NO ACTION,
    m_status VARCHAR(20) NOT NULL DEFAULT 'Clean'
        CHECK (m_status IN ('Clean', 'Rerun', 'Screening')),
    proc_out_lbs INTEGER NOT NULL DEFAULT 0 CHECK (proc_out_lbs >= 0),
    rerun_lbs INTEGER NOT NULL DEFAULT 0 CHECK (rerun_lbs >= 0),
    sold_lbs INTEGER NOT NULL DEFAULT 0 CHECK (sold_lbs >= 0),
    is_closed BOOLEAN NOT NULL DEFAULT FALSE,
    close_error_lbs INTEGER,
    closed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- A closed record always has a close error and close time; an open one never does.
    CHECK (is_closed = (close_error_lbs IS NOT NULL)),
    CHECK (is_closed = (closed_at IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS process_inventory_sale_item_id_idx
ON public.process_inventory(sale_item_id);

-- Each change made with "Adjust Bulk lbs".
CREATE TABLE IF NOT EXISTS public.process_bulk_adjustments (
    id SERIAL PRIMARY KEY,
    process_id INTEGER NOT NULL
        REFERENCES public.processes(id) ON DELETE RESTRICT ON UPDATE NO ACTION,
    adjustment_lbs INTEGER NOT NULL CHECK (adjustment_lbs <> 0),
    reason VARCHAR(255) NOT NULL CHECK (length(trim(reason)) > 0),
    adjusted_by VARCHAR(150) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS process_bulk_adjustments_process_id_idx
ON public.process_bulk_adjustments(process_id);

COMMIT;
