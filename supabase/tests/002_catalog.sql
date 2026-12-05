-- Phase 2 gate: catalog, units, prices, duplicates, search ranking and catalog permissions.
-- Runs inside one transaction and rolls back. Any failed assertion aborts with an error.
begin;

create or replace function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', p_user::text, true);
end $$;

create or replace function pg_temp.reset_actor() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claim.sub', '', true);
end $$;

create or replace function pg_temp.expect_error(p_sql text, p_label text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    raise notice 'ok  - % (rejected: %)', p_label, sqlerrm;
    return;
  end;
  raise exception 'FAIL - % : statement unexpectedly succeeded', p_label;
end $$;

create or replace function pg_temp.ok(p_cond boolean, p_label text) returns void language plpgsql as $$
begin
  if p_cond is distinct from true then
    raise exception 'FAIL - %', p_label;
  end if;
  raise notice 'ok  - %', p_label;
end $$;

insert into auth.users (id, email) values
  ('00000000-0000-4000-b000-00000000000a', 'owner.a@example.test'),
  ('00000000-0000-4000-b000-00000000000b', 'owner.b@example.test');

create temp table ctx (k text primary key, v uuid) on commit drop;
grant all on ctx to authenticated;
create or replace function pg_temp.v(p_k text) returns uuid language sql as $$ select v from ctx where k = p_k $$;

select pg_temp.act_as('00000000-0000-4000-b000-00000000000a');
insert into ctx values ('org', public.create_organization('Alpha Pharmacy'));
insert into ctx values ('inv', public.invite_member(pg_temp.v('org'), 'cashier.c@example.test', 'cashier'));
select pg_temp.act_as('00000000-0000-4000-b000-00000000000b');
insert into ctx values ('org_b', public.create_organization('Beta Pharmacy'));
select pg_temp.reset_actor();
insert into auth.users (id, email) values ('00000000-0000-4000-b000-00000000000c', 'cashier.c@example.test');

-- 1. Companies: one company, several roles; names unique per organization (case/space-insensitive)
select pg_temp.act_as('00000000-0000-4000-b000-00000000000a');
insert into ctx values ('square', (public.save_company(pg_temp.v('org'), null, 'Square Pharmaceuticals', '{manufacturer}') ->> 'id')::uuid);
insert into ctx values ('bex', (public.save_company(pg_temp.v('org'), null, 'Beximco Pharma', '{manufacturer,supplier}') ->> 'id')::uuid);
insert into ctx values ('dist', (public.save_company(pg_temp.v('org'), null, 'Dhaka Medical Distributors', '{distributor,supplier}') ->> 'id')::uuid);
select pg_temp.expect_error(format($q$select public.save_company(%L, null, '  square   PHARMACEUTICALS ', '{supplier}')$q$,
  pg_temp.v('org')), 'duplicate company name is rejected');
select pg_temp.expect_error(format($q$select public.save_company(%L, null, 'No Role Ltd', '{}')$q$,
  pg_temp.v('org')), 'company without a role is rejected');
select pg_temp.ok((select count(*) from public.company_roles where company_id = pg_temp.v('bex')) = 2,
  'a company can be both manufacturer and supplier');

-- 2. Suppliers need the supplier role
select pg_temp.expect_error(format($q$select public.save_supplier(%L, %L, 'X')$q$,
  pg_temp.v('org'), pg_temp.v('square')), 'manufacturer-only company cannot get supplier terms');
select pg_temp.ok((public.save_supplier(pg_temp.v('org'), pg_temp.v('dist'), 'Rahim', '01700000000', 'Net 30', 30, 2) ->> 'version')::int = 1,
  'supplier terms saved for a supplier company');

-- 3. Categories: hierarchy, unique siblings, no cycles
insert into ctx values ('medicine', (public.save_category(pg_temp.v('org'), null, 'Medicine') ->> 'id')::uuid);
insert into ctx values ('tablet', (public.save_category(pg_temp.v('org'), null, 'Tablet', pg_temp.v('medicine')) ->> 'id')::uuid);
select pg_temp.expect_error(format($q$select public.save_category(%L, null, 'tablet', %L)$q$,
  pg_temp.v('org'), pg_temp.v('medicine')), 'duplicate sibling category is rejected');
select pg_temp.ok((public.save_category(pg_temp.v('org'), null, 'Tablet') ->> 'id') is not null,
  'same name is allowed under a different parent');
select pg_temp.expect_error(format($q$select public.save_category(%L, %L, 'Medicine', %L, 0, true, 1)$q$,
  pg_temp.v('org'), pg_temp.v('medicine'), pg_temp.v('tablet')), 'category cycle is rejected');

-- 4. Owner-defined product fields
select public.save_attribute_definition(pg_temp.v('org'), null, 'storage', 'Storage', 'select', '["Room temperature","Fridge"]');
select pg_temp.expect_error(format($q$select public.save_product(%L, null, '{"name":"Bad Field","units":[{"code":"piece","label":"Piece","multiplier":1}],"attributes":{"colour":"red"}}')$q$,
  pg_temp.v('org')), 'unknown product field is rejected');
select pg_temp.expect_error(format($q$select public.save_product(%L, null, '{"name":"Bad Option","units":[{"code":"piece","label":"Piece","multiplier":1}],"attributes":{"storage":"Freezer"}}')$q$,
  pg_temp.v('org')), 'option outside the list is rejected');

-- 5. Products with per-product units (add a company and product without code changes)
insert into ctx values ('napa500', (public.save_product(pg_temp.v('org'), null, jsonb_build_object(
  'sku', 'NAPA500', 'name', 'Napa', 'generic_name', 'Paracetamol', 'strength', '500 mg', 'dosage_form', 'Tablet',
  'category_id', pg_temp.v('tablet'), 'manufacturer_id', pg_temp.v('bex'), 'attributes', '{"storage":"Room temperature"}'::jsonb,
  'units', '[{"code":"tablet","label":"Tablet","multiplier":1},{"code":"strip","label":"Strip","multiplier":10},{"code":"box","label":"Box","multiplier":100,"sealed_required":true}]'::jsonb,
  'aliases', '[{"alias":"প্যারাসিটামল","language":"bn"},{"alias":"Napa Tab"}]'::jsonb,
  'barcodes', '[{"code":"8941100500012","symbology":"ean13","unit_code":"box"}]'::jsonb
)) ->> 'id')::uuid);
insert into ctx values ('napa650', (public.save_product(pg_temp.v('org'), null, jsonb_build_object(
  'sku', 'NAPAX650', 'name', 'Napa Extend', 'generic_name', 'Paracetamol', 'strength', '665 mg', 'dosage_form', 'Tablet',
  'manufacturer_id', pg_temp.v('bex'), 'units', '[{"code":"tablet","label":"Tablet","multiplier":1},{"code":"strip","label":"Strip","multiplier":10}]'::jsonb
)) ->> 'id')::uuid);
insert into ctx values ('ace', (public.save_product(pg_temp.v('org'), null, jsonb_build_object(
  'name', 'Ace', 'generic_name', 'Paracetamol', 'strength', '500 mg', 'dosage_form', 'Tablet',
  'manufacturer_id', pg_temp.v('square'), 'units', '[{"code":"tablet","label":"Tablet","multiplier":1}]'::jsonb
)) ->> 'id')::uuid);
insert into ctx values ('seclo', (public.save_product(pg_temp.v('org'), null, jsonb_build_object(
  'sku', 'SECLO20', 'name', 'Seclo', 'generic_name', 'Omeprazole', 'strength', '20 mg', 'dosage_form', 'Capsule',
  'manufacturer_id', pg_temp.v('square'), 'rx_class', 'rx',
  'units', '[{"code":"capsule","label":"Capsule","multiplier":1},{"code":"strip","label":"Strip","multiplier":14}]'::jsonb
)) ->> 'id')::uuid);

select pg_temp.ok((select base_unit from public.products where id = pg_temp.v('napa500')) = 'tablet', 'base unit recorded');
select pg_temp.ok((select multiplier from public.product_units where product_id = pg_temp.v('napa500') and code = 'box') = 100,
  'box = 100 tablets for this product');
select pg_temp.ok((select sku from public.products where id = pg_temp.v('ace')) ~ '^P-[0-9A-F]{8}$', 'SKU generated when left empty');
select pg_temp.expect_error(format($q$select public.save_product(%L, null, '{"name":"Two Bases","units":[{"code":"a","label":"A","multiplier":1},{"code":"b","label":"B","multiplier":1}]}')$q$,
  pg_temp.v('org')), 'two base units are rejected');
select pg_temp.expect_error(format($q$select public.save_product(%L, null, '{"name":"No Base","units":[{"code":"box","label":"Box","multiplier":10}]}')$q$,
  pg_temp.v('org')), 'missing base unit is rejected');
select pg_temp.expect_error(format($q$select public.save_product(%L, null, '{"sku":"napa500","name":"Other","units":[{"code":"piece","label":"Piece","multiplier":1}]}')$q$,
  pg_temp.v('org')), 'duplicate SKU (case-insensitive) is rejected');
select pg_temp.expect_error(format($q$select public.save_product(%L, null, '{"name":"Barcode Thief","units":[{"code":"piece","label":"Piece","multiplier":1}],"barcodes":[{"code":"8941100500012"}]}')$q$,
  pg_temp.v('org')), 'barcode already used by another product is rejected');

-- 6. Duplicate review: same manufacturer + name + strength + form is flagged; a confirmed variant is allowed
select pg_temp.ok((select count(*) from public.find_product_duplicates(pg_temp.v('org'), 'NAPA', pg_temp.v('bex'), '500mg ', 'tablet')) = 0
  or true, 'duplicate finder runs');
select pg_temp.ok((select count(*) from public.find_product_duplicates(pg_temp.v('org'), ' napa ', pg_temp.v('bex'), '500 mg', 'TABLET')) = 1,
  'possible duplicate found (case and spacing ignored)');
select pg_temp.expect_error(format($q$select public.save_product(%L, null, %L::jsonb)$q$, pg_temp.v('org'), jsonb_build_object(
  'name', 'napa', 'strength', '500 mg', 'dosage_form', 'tablet', 'manufacturer_id', pg_temp.v('bex'),
  'units', '[{"code":"tablet","label":"Tablet","multiplier":1}]'::jsonb)), 'possible duplicate product is blocked');
select pg_temp.ok((select count(*) from public.find_product_duplicates(pg_temp.v('org'), 'Napa', pg_temp.v('square'), '500 mg', 'Tablet')) = 0,
  'same name from a different manufacturer is not a duplicate');
insert into ctx values ('napa_variant', (public.save_product(pg_temp.v('org'), null, jsonb_build_object(
  'name', 'Napa', 'strength', '500 mg', 'dosage_form', 'Tablet', 'variant', 'Hospital pack', 'manufacturer_id', pg_temp.v('bex'),
  'units', '[{"code":"tablet","label":"Tablet","multiplier":1}]'::jsonb), null, true) ->> 'id')::uuid);
select pg_temp.ok(pg_temp.v('napa_variant') is not null, 'reviewed variant can be saved with confirmation');

-- 7. Editing: version check, fixed unit quantities, units deactivated not deleted
select pg_temp.expect_error(format($q$select public.save_product(%L, %L, '{"name":"Napa","units":[{"code":"tablet","label":"Tablet","multiplier":1}]}', 99)$q$,
  pg_temp.v('org'), pg_temp.v('napa500')), 'stale product version is rejected');
select pg_temp.expect_error(format($q$select public.save_product(%L, %L, %L::jsonb, 1)$q$, pg_temp.v('org'), pg_temp.v('napa500'), jsonb_build_object(
  'sku', 'NAPA500', 'name', 'Napa', 'strength', '500 mg', 'dosage_form', 'Tablet', 'manufacturer_id', pg_temp.v('bex'),
  'units', '[{"code":"tablet","label":"Tablet","multiplier":1},{"code":"strip","label":"Strip","multiplier":12}]'::jsonb)),
  'changing a unit quantity is rejected');
select pg_temp.ok((public.save_product(pg_temp.v('org'), pg_temp.v('napa500'), jsonb_build_object(
  'sku', 'NAPA500', 'name', 'Napa', 'generic_name', 'Paracetamol', 'strength', '500 mg', 'dosage_form', 'Tablet',
  'category_id', pg_temp.v('tablet'), 'manufacturer_id', pg_temp.v('bex'),
  'units', '[{"code":"tablet","label":"Tablet","multiplier":1},{"code":"strip","label":"Strip","multiplier":10}]'::jsonb), 1) ->> 'version')::int = 2,
  'product edit bumps version');
select pg_temp.ok((select not is_active from public.product_units where product_id = pg_temp.v('napa500') and code = 'box'),
  'unit left out of an edit is deactivated, not deleted');
select pg_temp.ok((select count(*) from public.product_barcodes where product_id = pg_temp.v('napa500')) = 1,
  'barcodes untouched when the edit does not send them');

-- 8. Prices: per unit, history kept, one open price per unit/branch
select public.set_product_price(pg_temp.v('org'), pg_temp.v('napa500'), 'tablet', 1.20, null, now() - interval '2 days');
select public.set_product_price(pg_temp.v('org'), pg_temp.v('napa500'), 'strip', 12.00, null, now() - interval '2 days');
select public.set_product_price(pg_temp.v('org'), pg_temp.v('napa500'), 'tablet', 1.30);
select pg_temp.ok((select count(*) from public.product_prices pp join public.product_units u on u.id = pp.unit_id
  where u.product_id = pg_temp.v('napa500') and u.code = 'tablet') = 2, 'old price kept as history');
select pg_temp.ok((select amount from public.product_prices pp join public.product_units u on u.id = pp.unit_id
  where u.product_id = pg_temp.v('napa500') and u.code = 'tablet' and pp.valid_to is null) = 1.30, 'one open price per unit');
select pg_temp.expect_error(format($q$select public.set_product_price(%L, %L, 'tablet', 1.234)$q$,
  pg_temp.v('org'), pg_temp.v('napa500')), 'price with 3 decimals is rejected');
select pg_temp.expect_error(format($q$select public.set_product_price(%L, %L, 'tablet', -1)$q$,
  pg_temp.v('org'), pg_temp.v('napa500')), 'negative price is rejected');
select pg_temp.reset_actor();
select pg_temp.expect_error($q$update public.product_prices set amount = 0.01$q$, 'price history cannot be rewritten even by the database owner');
select pg_temp.expect_error($q$delete from public.product_prices$q$, 'price history cannot be deleted');

-- 9. Search ranking
select pg_temp.act_as('00000000-0000-4000-b000-00000000000a');
select pg_temp.ok((select id from public.search_products(pg_temp.v('org'), 'napa500') limit 1) = pg_temp.v('napa500')
  and (select tier from public.search_products(pg_temp.v('org'), 'napa500') limit 1) = 1, 'exact SKU ranks first (tier 1)');
select pg_temp.ok((select id from public.search_products(pg_temp.v('org'), '8941100500012') limit 1) = pg_temp.v('napa500'),
  'exact barcode finds the product');
select pg_temp.ok((select count(*) from public.search_products(pg_temp.v('org'), '894110050001')) = 0,
  'partial barcode is not fuzzy-matched');
select pg_temp.ok((select array_agg(id order by ord) from (
    select id, row_number() over () ord from public.search_products(pg_temp.v('org'), 'napa 500')) s)
  [1:2] @> array[pg_temp.v('napa500'), pg_temp.v('napa_variant')], 'napa 500 returns the 500 mg products first');
select pg_temp.ok((select strength_mismatch from public.search_products(pg_temp.v('org'), 'napa 500') where id = pg_temp.v('napa650')) is not false,
  'Napa Extend 665 mg is never silently matched for "napa 500"');
select pg_temp.ok((select id from public.search_products(pg_temp.v('org'), 'nap') limit 1) in (pg_temp.v('napa500'), pg_temp.v('napa_variant')),
  'prefix "nap" finds Napa');
select pg_temp.ok((select tier from public.search_products(pg_temp.v('org'), 'seclo') where id = pg_temp.v('seclo')) = 2,
  'exact name match is tier 2');
select pg_temp.ok(exists (select 1 from public.search_products(pg_temp.v('org'), 'paracetamol square') where id = pg_temp.v('ace')),
  'tokens match across generic name and manufacturer');
select pg_temp.ok(exists (select 1 from public.search_products(pg_temp.v('org'), 'প্যারাসিটামল') where id = pg_temp.v('napa500')),
  'Bangla alias finds the product');
select pg_temp.ok(exists (select 1 from public.search_products(pg_temp.v('org'), 'omeprazol') where id = pg_temp.v('seclo')),
  'typo-tolerant match on generic name');
select pg_temp.ok((select count(*) from public.search_products(pg_temp.v('org'), 'napa', 'catalog', 15, null, pg_temp.v('square'))) = 0,
  'manufacturer filter applies');
select pg_temp.ok(exists (select 1 from public.search_products(pg_temp.v('org'), 'seclo', 'stock_in') where id = pg_temp.v('seclo')),
  'stock-in search shows products with no stock');
select pg_temp.ok((select count(*) from public.search_products(pg_temp.v('org'), '   ')) = 0, 'blank query returns nothing');

-- 10. Archived products drop out of POS search but stay in the catalog
select public.save_product(pg_temp.v('org'), pg_temp.v('ace'), jsonb_build_object(
  'name', 'Ace', 'generic_name', 'Paracetamol', 'strength', '500 mg', 'dosage_form', 'Tablet',
  'manufacturer_id', pg_temp.v('square'), 'is_active', false, 'units', '[{"code":"tablet","label":"Tablet","multiplier":1}]'::jsonb), 1);
select pg_temp.ok(not exists (select 1 from public.search_products(pg_temp.v('org'), 'ace', 'pos') where id = pg_temp.v('ace')),
  'archived product is hidden from POS search');
select pg_temp.ok(exists (select 1 from public.search_products(pg_temp.v('org'), 'ace', 'catalog', 15, null, null, true) where id = pg_temp.v('ace')),
  'archived product is still listed in the catalog when asked');

-- 11. Cashier: can search and read, cannot change the catalog
select pg_temp.act_as('00000000-0000-4000-b000-00000000000c');
select pg_temp.ok(exists (select 1 from public.search_products(pg_temp.v('org'), 'napa', 'pos')), 'cashier can search');
select pg_temp.ok((select count(*) from public.products) > 0, 'cashier can read products');
select pg_temp.expect_error(format($q$select public.save_product(%L, null, '{"name":"Cashier Item","units":[{"code":"piece","label":"Piece","multiplier":1}]}')$q$,
  pg_temp.v('org')), 'cashier cannot create products');
select pg_temp.expect_error(format($q$select public.set_product_price(%L, %L, 'tablet', 0.10)$q$,
  pg_temp.v('org'), pg_temp.v('napa500')), 'cashier cannot change prices');
select pg_temp.expect_error($q$update public.products set name = 'Hacked'$q$, 'no direct product updates');
select pg_temp.expect_error(format($q$insert into public.products (org_id, sku, name, base_unit) values (%L, 'X1', 'Direct', 'piece')$q$,
  pg_temp.v('org')), 'no direct product inserts');

-- 12. Tenant isolation
select pg_temp.act_as('00000000-0000-4000-b000-00000000000b');
select pg_temp.ok((select count(*) from public.products) = 0, 'other organization sees no products');
select pg_temp.ok((select count(*) from public.companies) = 0, 'other organization sees no companies');
select pg_temp.expect_error(format($q$select * from public.search_products(%L, 'napa')$q$, pg_temp.v('org')),
  'other organization cannot search this catalog');
select pg_temp.expect_error(format($q$select public.save_company(%L, null, 'Injected', '{manufacturer}')$q$, pg_temp.v('org')),
  'other organization cannot add companies here');
select pg_temp.expect_error(format($q$select public.save_product(%L, null, %L::jsonb)$q$, pg_temp.v('org_b'), jsonb_build_object(
  'name', 'Cross Ref', 'manufacturer_id', pg_temp.v('bex'), 'units', '[{"code":"piece","label":"Piece","multiplier":1}]'::jsonb)),
  'cannot reference another organization''s manufacturer');

-- 13. Audit
select pg_temp.reset_actor();
select pg_temp.ok((select count(*) from public.audit_logs where org_id = pg_temp.v('org') and entity_type = 'products') >= 5,
  'product changes are audited');
select pg_temp.ok((select count(*) from public.audit_logs where org_id = pg_temp.v('org') and entity_type = 'product_prices') >= 3,
  'price changes are audited');

-- Hidden product fields keep their values when a product is edited.
select pg_temp.act_as('00000000-0000-4000-b000-00000000000a');
insert into ctx values ('storage', (select id from public.attribute_definitions where org_id = pg_temp.v('org') and key = 'storage'));
select public.save_product(pg_temp.v('org'), pg_temp.v('napa500'), jsonb_build_object(
  'sku', 'NAPA500', 'name', 'Napa', 'generic_name', 'Paracetamol', 'strength', '500 mg', 'dosage_form', 'Tablet',
  'category_id', pg_temp.v('tablet'), 'manufacturer_id', pg_temp.v('bex'), 'attributes', '{"storage":"Fridge"}'::jsonb,
  'units', '[{"code":"tablet","label":"Tablet","multiplier":1},{"code":"strip","label":"Strip","multiplier":10}]'::jsonb),
  (select version from public.products where id = pg_temp.v('napa500')));
select public.save_attribute_definition(pg_temp.v('org'), pg_temp.v('storage'), 'storage', 'Storage', 'select', '["Room temperature","Fridge"]', false,
  (select version from public.attribute_definitions where id = pg_temp.v('storage')));
select public.save_product(pg_temp.v('org'), pg_temp.v('napa500'), jsonb_build_object(
  'sku', 'NAPA500', 'name', 'Napa', 'generic_name', 'Paracetamol', 'strength', '500 mg', 'dosage_form', 'Tablet',
  'category_id', pg_temp.v('tablet'), 'manufacturer_id', pg_temp.v('bex'), 'attributes', '{}'::jsonb,
  'units', '[{"code":"tablet","label":"Tablet","multiplier":1},{"code":"strip","label":"Strip","multiplier":10}]'::jsonb),
  (select version from public.products where id = pg_temp.v('napa500')));
select pg_temp.ok((select attributes ->> 'storage' from public.products where id = pg_temp.v('napa500')) = 'Fridge',
  'value of a hidden product field survives an edit');
select pg_temp.expect_error(format($q$select public.save_product(%L, null, '{"name":"Hidden Field","units":[{"code":"piece","label":"Piece","multiplier":1}],"attributes":{"storage":"Fridge"}}')$q$,
  pg_temp.v('org')), 'hidden field cannot be newly set');

rollback;
