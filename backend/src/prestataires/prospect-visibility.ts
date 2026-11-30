/**
 * Fiches « prospects » importées depuis les listes de prospection
 * (table admin_presta_import, cf. src/admin/importProspects.ts).
 *
 * Tant qu'une fiche importée n'a AUCUNE photo (image), elle n'apparaît pas dans
 * l'annuaire ni dans les suggestions : une vignette vide fait mauvais effet.
 * La fiche n'est PAS supprimée (compte, identifiants et notes de prospection
 * restent intacts, visibles dans l'admin) et réapparaît d'elle-même dès qu'une
 * photo est ajoutée (par le prestataire ou par l'admin).
 *
 * Exception (2026-11-30) : les traiteurs importés restent visibles même sans photo.
 *
 * `p` = alias de prestataire_profiles.
 */
export function sqlIsPhotolessProspect(p = 'p'): string {
  return `(EXISTS (SELECT 1 FROM admin_presta_import api_v WHERE api_v.user_id = ${p}.user_id
                  -- Traiteurs : toujours visibles, même sans photo (demande 2026-11-30)
                  AND api_v.source NOT LIKE 'traiteurs-%')
    AND NOT EXISTS (SELECT 1 FROM prestataire_photos ph_v
                     WHERE ph_v.prestataire_id = ${p}.id
                       AND COALESCE(ph_v.media_type,'image') = 'image'))`;
}
