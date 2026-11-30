CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(30) NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','receptionist','admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rooms (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  room_type VARCHAR(30) NOT NULL CHECK (room_type IN ('suite','deluxe','standard')),
  label VARCHAR(60) NOT NULL,
  size_m2 NUMERIC(6,2) NOT NULL CHECK (size_m2 > 0),
  bed_description VARCHAR(100) NOT NULL,
  capacity SMALLINT NOT NULL CHECK (capacity > 0),
  price_per_night BIGINT NOT NULL CHECK (price_per_night >= 0),
  badge VARCHAR(60) NOT NULL,
  scene VARCHAR(30) NOT NULL,
  description TEXT NOT NULL,
  total_units SMALLINT NOT NULL DEFAULT 1 CHECK (total_units > 0),
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS bookings (
  id BIGSERIAL PRIMARY KEY,
  booking_code VARCHAR(20) NOT NULL UNIQUE,
  customer_id BIGINT NOT NULL REFERENCES users(id),
  room_id BIGINT NOT NULL REFERENCES rooms(id),
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  guest_count SMALLINT NOT NULL CHECK (guest_count > 0),
  total_amount BIGINT NOT NULL CHECK (total_amount >= 0),
  deposit_amount BIGINT NOT NULL CHECK (deposit_amount >= 0),
  status VARCHAR(30) NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','awaiting_payment','confirmed','cancelled','rejected','checked_in','checked_out','expired')),
  customer_note TEXT,
  confirmed_at TIMESTAMPTZ,
  payment_deadline TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  refund_percent SMALLINT CHECK (refund_percent BETWEEN 0 AND 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (check_out > check_in)
);
CREATE INDEX IF NOT EXISTS bookings_dates_status_idx ON bookings(room_id, check_in, check_out, status);
CREATE INDEX IF NOT EXISTS bookings_customer_idx ON bookings(customer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS payments (
  id BIGSERIAL PRIMARY KEY,
  booking_id BIGINT NOT NULL REFERENCES bookings(id),
  amount BIGINT NOT NULL CHECK (amount >= 0),
  provider VARCHAR(50) NOT NULL,
  provider_reference VARCHAR(150) UNIQUE,
  status VARCHAR(20) NOT NULL CHECK (status IN ('created','paid','failed','refunded')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_id BIGINT REFERENCES users(id),
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id BIGINT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
