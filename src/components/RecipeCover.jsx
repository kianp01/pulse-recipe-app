import { useState } from 'react';
import { coverTone, formatMinutes, sizedImage, srcSet } from '../lib/format.js';

const WIDTHS = [480, 800, 1200, 1800];

/**
 * The recipe's photo. Without one (no Pexels key, or the image fails), the cover is set
 * like a kitchen menu board: the dish name in big condensed type on a flat field.
 */
export default function RecipeCover({ recipe, width = 800, sizes = '100vw', className = '', eager = false, style, fallback = true }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const showPhoto = recipe.image && !failed;

  if (!showPhoto) {
    // Where the page already sets the title large, a menu-board cover would just repeat it.
    if (!fallback) return null;
    const meta = [recipe.cuisine, recipe.totalMinutes != null && formatMinutes(recipe.totalMinutes)].filter(Boolean).join(' · ');
    return (
      <div className={`cover cover-board ${className}`} data-tone={coverTone(recipe.title)} style={style} role="img" aria-label={recipe.title}>
        <span className="cover-board__meta" aria-hidden="true">
          {meta || 'Pulse kitchen'}
        </span>
        <span className="cover-board__title" aria-hidden="true">
          {recipe.title}
        </span>
      </div>
    );
  }

  return (
    <div className={`cover ${className}`} style={{ background: recipe.imageColor || undefined, ...style }}>
      <img
        src={sizedImage(recipe.image, width)}
        srcSet={srcSet(recipe.image, WIDTHS)}
        sizes={sizes}
        alt={recipe.title}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        // React 18 passes the lowercase attribute through as-is (camelCase arrives in React 19).
        // eslint-disable-next-line react/no-unknown-property
        fetchpriority={eager ? 'high' : undefined}
        className={loaded ? 'is-loaded' : ''}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
      />
    </div>
  );
}
