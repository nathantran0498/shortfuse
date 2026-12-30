CREATE INDEX IF NOT EXISTS outbreak_gift_due
  ON players(json_extract(snapshot,'$.career.gifts.pending[0].due'))
  WHERE json_extract(snapshot,'$.career.gifts.pending[0].due') IS NOT NULL;
