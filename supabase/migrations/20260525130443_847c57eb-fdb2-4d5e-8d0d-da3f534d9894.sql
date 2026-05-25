
UPDATE storage.buckets SET public = false WHERE id = 'property-photos';

DROP POLICY IF EXISTS "property photos read own" ON storage.objects;
DROP POLICY IF EXISTS "property photos insert own" ON storage.objects;
DROP POLICY IF EXISTS "property photos update own" ON storage.objects;
DROP POLICY IF EXISTS "property photos delete own" ON storage.objects;

CREATE POLICY "property photos read own"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'property-photos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "property photos insert own"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'property-photos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "property photos update own"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'property-photos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "property photos delete own"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'property-photos' AND auth.uid()::text = (storage.foldername(name))[1]);
