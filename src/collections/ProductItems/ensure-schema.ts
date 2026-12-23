import type { Payload } from 'payload'

// Existing SQLite snapshots predate the first hasMany relationship on product-items.
export async function ensureProductRelations(payload: Payload) {
  const client = payload.db.drizzle.$client
  const check = "SELECT 1 FROM sqlite_master WHERE type='table' AND name='product_items_rels'"
  if ((await client.execute(check)).rows.length) return

  const tx = await client.transaction('write')
  try {
    await tx.executeMultiple(`
      CREATE TABLE IF NOT EXISTS product_items_rels (
        id integer PRIMARY KEY NOT NULL,
        "order" integer,
        parent_id integer NOT NULL REFERENCES product_items(id) ON DELETE CASCADE,
        path text NOT NULL,
        articles_id integer REFERENCES articles(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS product_items_rels_order_idx ON product_items_rels("order");
      CREATE INDEX IF NOT EXISTS product_items_rels_parent_idx ON product_items_rels(parent_id);
      CREATE INDEX IF NOT EXISTS product_items_rels_path_idx ON product_items_rels(path);
      CREATE INDEX IF NOT EXISTS product_items_rels_articles_id_idx ON product_items_rels(articles_id);
    `)
    await tx.commit()
  } finally {
    tx.close()
  }
}
