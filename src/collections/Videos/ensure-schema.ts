import type { Payload } from 'payload'

// Underwood deploys an existing SQLite snapshot with schema push disabled.
// Keep the two new tables and the document-lock relation in one transaction.
async function ensureBaseSchema(payload: Payload) {
  const client = payload.db.drizzle.$client
  const check = "SELECT 1 FROM sqlite_master WHERE type='table' AND name='videos'"
  if ((await client.execute(check)).rows.length) return

  const tx = await client.transaction('write')
  try {
    // Another Next worker may have finished while we waited for the write lock.
    if (!(await tx.execute(check)).rows.length) {
      await tx.executeMultiple(`
        CREATE TABLE videos (
          id integer PRIMARY KEY NOT NULL,
          title text NOT NULL,
          description text,
          instagram text,
          tiktok text,
          primary_source text DEFAULT 'instagram',
          cover_id integer REFERENCES media(id) ON DELETE SET NULL,
          published integer DEFAULT false,
          published_at text NOT NULL,
          updated_at text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL,
          created_at text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')) NOT NULL
        );
        CREATE UNIQUE INDEX videos_instagram_idx ON videos(instagram);
        CREATE UNIQUE INDEX videos_tiktok_idx ON videos(tiktok);
        CREATE INDEX videos_cover_idx ON videos(cover_id);
        CREATE INDEX videos_updated_at_idx ON videos(updated_at);
        CREATE INDEX videos_created_at_idx ON videos(created_at);
        CREATE INDEX videos_feed_idx ON videos(published, published_at, id);
        CREATE TABLE videos_rels (
          id integer PRIMARY KEY NOT NULL,
          "order" integer,
          parent_id integer NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
          path text NOT NULL,
          product_items_id integer REFERENCES product_items(id) ON DELETE CASCADE
        );
        CREATE INDEX videos_rels_order_idx ON videos_rels("order");
        CREATE INDEX videos_rels_parent_idx ON videos_rels(parent_id);
        CREATE INDEX videos_rels_path_idx ON videos_rels(path);
        CREATE INDEX videos_rels_product_items_id_idx ON videos_rels(product_items_id);
        ALTER TABLE payload_locked_documents_rels ADD COLUMN videos_id integer REFERENCES videos(id) ON DELETE CASCADE;
        CREATE INDEX payload_locked_documents_rels_videos_id_idx ON payload_locked_documents_rels(videos_id);
      `)
    }
    await tx.commit()
  } finally {
    tx.close()
  }
}

export async function ensureVideoSchema(payload: Payload) {
  await ensureBaseSchema(payload)
  const client = payload.db.drizzle.$client
  const check = "SELECT 1 FROM pragma_table_info('videos') WHERE name = 'instagram_id'"
  if ((await client.execute(check)).rows.length) return
  const tx = await client.transaction('write')
  try {
    if (!(await tx.execute(check)).rows.length) {
      await tx.executeMultiple(`
        ALTER TABLE videos ADD COLUMN instagram_id text;
        ALTER TABLE videos ADD COLUMN instagram_caption text;
        ALTER TABLE videos ADD COLUMN instagram_synced_at text;
        CREATE UNIQUE INDEX videos_instagram_id_idx ON videos(instagram_id);
      `)
    }
    await tx.commit()
  } finally {
    tx.close()
  }
}
