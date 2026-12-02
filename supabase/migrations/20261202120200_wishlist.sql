-- =============================================================================
-- EverAfter · 03 · Wishlist categories and items
-- =============================================================================

create table public.wishlist_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 60),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger wishlist_categories_set_updated_at
  before update on public.wishlist_categories
  for each row execute function private.set_updated_at();

-- Reference data used in every environment (the homepage categories from the brief).
insert into public.wishlist_categories (slug, name, sort_order) values
  ('honeymoon-travel', 'Honeymoon & Travel', 10),
  ('first-home', 'First Home', 20),
  ('experiences', 'Experiences', 30),
  ('home-essentials', 'Home Essentials', 40),
  ('gadgets-lifestyle', 'Gadgets & Lifestyle', 50),
  ('special-dreams', 'Special Dreams', 60);

create table public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  category_id uuid references public.wishlist_categories (id) on delete set null,
  item_type text not null check (item_type in ('cash', 'physical')),
  title text not null check (char_length(trim(title)) between 1 and 100),
  description text check (description is null or char_length(description) <= 1000),
  -- Storage object path, site-relative path, or https URL
  image_url text check (image_url is null or (char_length(image_url) <= 2048 and image_url ~ '^(https://|/|weddings/)')),
  target_amount bigint check (target_amount is null or target_amount > 0),
  product_price bigint check (product_price is null or product_price > 0),
  external_url text check (external_url is null or (char_length(external_url) <= 2048 and external_url ~* '^https://')),
  suggested_amounts bigint[] not null default '{10100,50100,100100,200100,500100}'
    check (cardinality(suggested_amounts) <= 8 and 0 < all (suggested_amounts)),
  allow_contributions boolean not null default true,
  allow_overfunding boolean not null default false,
  allow_reservation boolean not null default false,
  is_public boolean not null default true,
  status text not null default 'active' check (status in ('active', 'inactive', 'completed', 'archived')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Cash dreams have a target and nothing to buy; physical gifts have a price.
  constraint wishlist_items_type_fields check (
    (item_type = 'cash' and target_amount is not null and product_price is null
      and external_url is null and not allow_reservation)
    or (item_type = 'physical' and product_price is not null)
  )
);

create index wishlist_items_wedding_order_idx on public.wishlist_items (wedding_id, sort_order);
create index wishlist_items_wedding_status_idx on public.wishlist_items (wedding_id, status);
create index wishlist_items_category_idx on public.wishlist_items (category_id);

create trigger wishlist_items_set_updated_at
  before update on public.wishlist_items
  for each row execute function private.set_updated_at();
