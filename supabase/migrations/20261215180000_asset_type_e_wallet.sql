-- New asset type: electronic wallet (PayPal, Wise, Revolut, Payoneer). Additive, in the Cash group.
insert into public.asset_types (key, "group", label_key, sort_order)
values ('e_wallet', 'cash', 'asset.type.e_wallet', 53)
on conflict (key) do nothing;
