import { formatMinutes } from '../lib/format.js';
import { recipePath } from '../lib/router.js';
import Link from './Link.jsx';
import RecipeCover from './RecipeCover.jsx';
import SaveButton from './SaveButton.jsx';

export default function RecipeCard({ recipe, badge }) {
  // Morph this card's cover into the recipe page's hero image.
  const onClick = (event) => {
    const cover = event.currentTarget.querySelector('.cover');
    if (cover) cover.style.viewTransitionName = 'recipe-hero';
  };
  const meta = [
    recipe.totalMinutes != null && formatMinutes(recipe.totalMinutes),
    recipe.difficulty,
    recipe.nutrition?.calories && `${recipe.nutrition.calories} kcal`,
  ].filter(Boolean);

  return (
    <article className="card">
      <Link to={recipePath(recipe.id)} className="card__link" onClick={onClick}>
        <RecipeCover
          recipe={recipe}
          width={640}
          sizes="(max-width: 600px) 92vw, (max-width: 1100px) 46vw, 360px"
          className="card__cover"
        />
        <div className="card__body">
          <h3 className="card__title">
            <span>{recipe.title}</span>
          </h3>
          <p className="card__meta">
            {recipe.cuisine && <span>{recipe.cuisine}</span>}
            {meta.map((m) => (
              <span key={m}>{m}</span>
            ))}
          </p>
        </div>
      </Link>
      {badge && <span className="card__badge">{badge}</span>}
      <SaveButton recipe={recipe} className="card__save" />
    </article>
  );
}

export function RecipeCardSkeleton() {
  return (
    <div className="card card--skeleton" aria-hidden="true">
      <div className="card__cover skeleton" />
      <div className="card__body">
        <div className="skeleton" style={{ height: 24, width: '85%' }} />
        <div className="skeleton" style={{ height: 14, width: '60%', marginTop: 12 }} />
      </div>
    </div>
  );
}
