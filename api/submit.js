import { neon } from '@neondatabase/serverless';

const CREATE_TABLE = `
  CREATE TABLE IF NOT EXISTS survey_responses (
    id SERIAL PRIMARY KEY,
    name TEXT,
    suggestion TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )
`;

export default async function handler(req, res) {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    return res.status(500).json({ ok: false, error: 'database_not_configured' });
  }

  try {
    const sql = neon(databaseUrl);
    await sql.query(CREATE_TABLE);

    if (req.method === 'GET') {
      const rows = await sql`SELECT COUNT(*) AS count FROM survey_responses`;
      return res.status(200).json({ ok: true, count: Number(rows[0].count) });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ ok: false, error: 'method_not_allowed' });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const suggestion = typeof body.suggestion === 'string' ? body.suggestion.trim() : '';
    const name = typeof body.name === 'string' ? body.name.trim() : '';

    if (!suggestion) {
      return res.status(400).json({ ok: false, error: 'suggestion_required' });
    }
    if (suggestion.length > 5000 || name.length > 100) {
      return res.status(400).json({ ok: false, error: 'too_long' });
    }

    await sql`INSERT INTO survey_responses (name, suggestion) VALUES (${name || null}, ${suggestion})`;
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false, error: 'database_error' });
  }
}
