import { Image, type ImageProps } from 'expo-image';
import { useState } from 'react';

/**
 * Miniature légère (720 px) d'une photo envoyée sur le serveur :
 * « …/uploads/photos/abc.jpg » → « …/uploads/photos/abc_thumb.jpg ».
 * Le serveur la fabrique à la première demande (anciennes photos comprises).
 * null si l'image ne vient pas du dossier photos du serveur (photo locale,
 * avatar, image externe…) : on affiche alors l'original.
 */
export function thumbUrlFor(uri?: string | null): string | null {
  if (!uri || !/^https?:\/\//.test(uri) || !uri.includes('/uploads/photos/')) return null;
  const clean = uri.split('?')[0];
  if (/_thumb\.jpg$/i.test(clean) || !/\.(jpe?g|png|webp|avif)$/i.test(clean)) return null;
  return clean.replace(/\.[^./]+$/, '_thumb.jpg');
}

type Props = Omit<ImageProps, 'source'> & { source: { uri: string } };

/**
 * Image des grilles, listes et pastilles : charge la miniature au lieu de la
 * photo HD (5 à 10 fois plus légère → défilement fluide, surtout sur Android).
 * Si la miniature n'existe pas (serveur pas encore à jour…), retombe sur
 * l'original. Les vues plein écran gardent <Image> et la HD.
 */
export function ThumbImage({ source, onError, ...rest }: Props) {
  const thumb = thumbUrlFor(source.uri);
  // Mémorisé par URL : une autre photo dans la même cellule recyclée repart sur sa miniature.
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const useThumb = !!thumb && failedFor !== source.uri;
  return (
    <Image
      {...rest}
      source={{ uri: useThumb ? thumb : source.uri }}
      cachePolicy={rest.cachePolicy ?? 'memory-disk'}
      onError={(e) => {
        if (useThumb) setFailedFor(source.uri);
        else onError?.(e);
      }}
    />
  );
}
