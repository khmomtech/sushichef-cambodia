import {useState} from 'react';
import {BrandIcon} from '../branding/BrandIcon';
import {dishIcon} from './dishIcon';
import {mediaUrl} from '../../lib/api';

/**
 * The artwork at the top of a dish card.
 *
 * 77 of the 129 seeded dishes have a real product photo mirrored from
 * sushichefcambodia.com (`MenuItem.imageUrl`), but the card drew the category
 * icon for every single dish — so the whole menu looked like one illustration
 * repeated, and the photos that were downloaded were never seen.
 *
 * The photo is the default whenever one exists; the icon is a fallback, not the
 * look. The caption is only shown for the fallback, because printing "category
 * illustration" under a photograph would be a lie.
 *
 * `onError` covers the third case: a row that claims a photo whose file is
 * missing on disk. It falls back to the icon rather than a broken image.
 */
export function DishArt({name, category, imageUrl, size = 104}: {name: string; category: string; imageUrl?: string | null; size?: number}) {
  const [failed, setFailed] = useState(false);
  const src = mediaUrl(imageUrl);
  const showPhoto = Boolean(src) && !failed;

  if (!showPhoto) {
    return (
      <>
        <BrandIcon name={dishIcon(category)} size={size} />
        <span>Category illustration</span>
      </>
    );
  }

  return <img className="dish-art__img" src={src as string} alt={name} loading="lazy" decoding="async" onError={() => setFailed(true)} />;
}
