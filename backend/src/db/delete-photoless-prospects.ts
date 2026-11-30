/**
 * Supprime les fiches prospects importées depuis les PDF « lieux de réception »
 * (Paris, Lyon, Marseille-Aix) qui n'ont AUCUNE photo (ni portfolio, ni photo
 * de profil). Demande de l'admin du 2026-11-29.
 *
 *   npm run delete:photoless-prospects            → simulation (rien n'est supprimé)
 *   npm run delete:photoless-prospects -- --apply → suppression réelle
 *
 * Vise la base du .env du backend (production).
 * Sécurités : traiteurs casher non concernés ; un compte déjà activé par le
 * prestataire (mot de passe changé) ou abonné n'est jamais supprimé.
 * Avant suppression, une sauvegarde JSON complète est écrite dans ~/Downloads.
 */
import '../config/load-env';

import fs from 'fs';
import os from 'os';
import path from 'path';

import { pool } from '../config/database';

// --traiteurs → liste des traiteurs casher importés (demande 2026-11-30)
const SOURCES = process.argv.includes('--traiteurs')
  ? ['traiteurs-casher-paris']
  : ['lieux-paris', 'lieux-lyon', 'lieux-marseille-aix'];

const TARGETS_SQL = `
  SELECT u.id AS user_id, api.source, u.nom, u.username, p.id AS profile_id
  FROM admin_presta_import api
  JOIN users u ON u.id = api.user_id
  LEFT JOIN prestataire_profiles p ON p.user_id = u.id
  WHERE api.source = ANY($1)
    AND NULLIF(TRIM(u.avatar_url), '') IS NULL
    AND NOT EXISTS (SELECT 1 FROM prestataire_photos ph WHERE ph.prestataire_id = p.id)
    AND COALESCE(u.must_change_password, true) = true
    AND u.presta_sub_id IS NULL
  ORDER BY api.source, u.id`;

async function main() {
  const apply = process.argv.includes('--apply');

  const all = await pool.query(
    `SELECT api.source, COUNT(*)::int AS n FROM admin_presta_import api
     WHERE api.source = ANY($1) GROUP BY 1 ORDER BY 1`, [SOURCES]);
  const targets = await pool.query(TARGETS_SQL, [SOURCES]);

  console.log(`📋 Fiches importées (${SOURCES.join(', ')}) :`);
  for (const r of all.rows) {
    const del = targets.rows.filter((t) => t.source === r.source).length;
    console.log(`   • ${r.source} : ${r.n} au total → ${del} sans photo à supprimer, ${r.n - del} gardées`);
  }
  console.log(`🗑️  Total à supprimer : ${targets.rows.length}`);

  if (!apply) {
    console.log('ℹ️  Simulation : rien n’a été supprimé. Relancer avec --apply pour supprimer.');
    await pool.end();
    return;
  }

  const ids = targets.rows.map((r) => r.user_id as number);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Sauvegarde complète avant suppression (hors repo : le dépôt est public)
    const backup = {
      users: (await client.query(`SELECT * FROM users WHERE id = ANY($1)`, [ids])).rows,
      profiles: (await client.query(`SELECT * FROM prestataire_profiles WHERE user_id = ANY($1)`, [ids])).rows,
      imports: (await client.query(`SELECT * FROM admin_presta_import WHERE user_id = ANY($1)`, [ids])).rows,
      credentials: (await client.query(`SELECT * FROM admin_presta_credentials WHERE user_id = ANY($1)`, [ids])).rows,
    };
    const file = path.join(os.homedir(), 'Downloads', `oheve-prospects-supprimes-${Date.now()}.json`);
    fs.writeFileSync(file, JSON.stringify(backup, null, 2));
    console.log(`💾 Sauvegarde : ${file}`);

    await client.query(`DELETE FROM prestataire_profiles WHERE user_id = ANY($1)`, [ids]);
    const r = await client.query(`DELETE FROM users WHERE id = ANY($1) AND role = 'prestataire'`, [ids]);
    await client.query('COMMIT');
    console.log(`✅ ${r.rowCount} comptes supprimés.`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  await pool.end();
}

main().catch(async (err) => {
  console.error('❌ Échec (rien n’a été supprimé) :', (err as Error).message);
  await pool.end().catch(() => {});
  process.exit(1);
});
