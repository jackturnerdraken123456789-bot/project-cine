import { useCallback, useEffect, useState } from 'react';
import { Film, Heart, RefreshCw, Sparkles, ThumbsUp } from 'lucide-react';
import { api, ApiError } from '../../api';
import type {
  GenreBasedResponse,
  NavSection,
  RecommendationsResponse,
  SimilarToWatchedResponse,
  UserProfile,
} from '../../types';
import { MovieCard } from '../MovieCard';
import { TmdbNotice } from '../TmdbNotice';

interface RecommendedViewProps {
  user: UserProfile | null;
  genresMap: Map<number, string>;
  data: RecommendationsResponse | null;
  loading: boolean;
  tmdbMissing: boolean;
  error: string | null;
  watchlistIds: Set<number>;
  ratingsMap: Map<number, number>;
  onRefresh: () => void;
  onSelectMovie: (movieId: number) => void;
  onToggleWatchlist: (movieId: number) => void;
  onOpenAuth: () => void;
  onNavigate: (section: NavSection) => void;
}

type RecTab = 'top' | 'genre' | 'similar';

const TABS: Array<{ id: RecTab; label: string; icon: typeof Sparkles }> = [
  { id: 'top', label: 'Top 10 Recommended', icon: Sparkles },
  { id: 'genre', label: 'Genre Based Recommendation', icon: Heart },
  { id: 'similar', label: 'Movies You Might Like', icon: ThumbsUp },
];

export function RecommendedView({
  user,
  genresMap,
  data,
  loading,
  tmdbMissing,
  error,
  watchlistIds,
  ratingsMap,
  onRefresh,
  onSelectMovie,
  onToggleWatchlist,
  onOpenAuth,
  onNavigate,
}: RecommendedViewProps) {
  const [tab, setTab] = useState<RecTab>('top');
  const list = data?.recommendations || [];

  const [genreData, setGenreData] = useState<GenreBasedResponse | null>(null);
  const [genreLoading, setGenreLoading] = useState(false);
  const [genreError, setGenreError] = useState<string | null>(null);

  const [similarData, setSimilarData] = useState<SimilarToWatchedResponse | null>(null);
  const [similarLoading, setSimilarLoading] = useState(false);
  const [similarError, setSimilarError] = useState<string | null>(null);

  // Reload whenever the inputs these lists depend on change.
  const favoritesKey = user?.favorite_genres.join(',') ?? '';
  const ratingsKey = user?.ratings.length ?? 0;
  const watchlistKey = user?.exclude_watched;

  const loadGenreBased = useCallback(async () => {
    if (!user) return;
    setGenreLoading(true);
    setGenreError(null);
    try {
      setGenreData(await api.getGenreBasedRecommendations());
    } catch (err) {
      setGenreError(err instanceof ApiError ? err.message : 'Failed to load genre-based recommendations.');
    } finally {
      setGenreLoading(false);
    }
  }, [user?.user_id]);

  const loadSimilar = useCallback(async () => {
    if (!user) return;
    setSimilarLoading(true);
    setSimilarError(null);
    try {
      setSimilarData(await api.getSimilarToWatched());
    } catch (err) {
      setSimilarError(err instanceof ApiError ? err.message : 'Failed to load similar movies.');
    } finally {
      setSimilarLoading(false);
    }
  }, [user?.user_id]);

  useEffect(() => {
    if (tab === 'genre') loadGenreBased();
  }, [tab, loadGenreBased, favoritesKey, ratingsKey, watchlistKey]);

  useEffect(() => {
    if (tab === 'similar') loadSimilar();
  }, [tab, loadSimilar, ratingsKey, watchlistKey]);

  const tabBar = (
    <div role="tablist" aria-label="Recommendation types" className="flex flex-wrap gap-2">
      {TABS.map(({ id, label, icon: Icon }) => {
        const active = tab === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
              active
                ? 'bg-[#B7FF4C] text-[#0F1010] border-[#B7FF4C]'
                : 'bg-[#141515] text-[#B4B8B8] border-white/10 hover:text-white hover:border-white/25'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );

  const signInPrompt = (message: string) => (
    <div className="rounded-2xl bg-[#272828] border border-white/[0.08] p-12 text-center space-y-3">
      <p className="font-display text-lg font-semibold text-white">Sign in to see this list</p>
      <p className="text-sm text-[#B4B8B8]">{message}</p>
      <button
        type="button"
        onClick={onOpenAuth}
        className="px-4 py-2.5 rounded-xl bg-[#B7FF4C] text-[#0F1010] text-xs font-semibold hover:bg-[#c8ff75] transition-colors"
      >
        Sign In
      </button>
    </div>
  );

  const skeletonGrid = (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
      {Array.from({ length: 10 }).map((_, idx) => (
        <div key={idx} className="aspect-[2/3] rounded-xl bg-[#272828] animate-pulse" />
      ))}
    </div>
  );

  if (tab === 'genre') {
    const recs = genreData?.recommendations || [];
    const favs = genreData?.favoriteGenres || [];
    return (
      <div className="space-y-6">
        {tabBar}
        <section className="rounded-2xl bg-[#272828] border border-white/[0.08] p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Heart className="w-4 h-4 text-[#B7FF4C]" />
              <h2 className="font-display text-xl font-bold text-white">Genre Based Recommendation</h2>
            </div>
            <p className="text-sm text-[#B4B8B8]">
              Only movies that belong to at least one of the genres you have favorited.
            </p>
            {favs.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {favs.map((g) => (
                  <span
                    key={g.id}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#141515] border border-[#B7FF4C]/30 text-[11px] text-[#B7FF4C]"
                  >
                    <Heart className="w-3 h-3 fill-[#B7FF4C]" />
                    {g.name}
                  </span>
                ))}
              </div>
            )}
          </div>
          {user && (
            <button
              type="button"
              disabled={genreLoading}
              onClick={loadGenreBased}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#141515] border border-white/15 text-xs font-medium text-white hover:border-[#B7FF4C] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${genreLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          )}
        </section>

        {!user ? (
          signInPrompt('Favorite a few genres and we will list movies from only those genres.')
        ) : genreLoading && !genreData ? (
          skeletonGrid
        ) : genreError ? (
          <div className="rounded-2xl bg-[#272828] border border-white/[0.08] p-6 text-sm text-[#B4B8B8]">
            {genreError}
          </div>
        ) : favs.length === 0 ? (
          <div className="rounded-2xl bg-[#272828] border border-white/[0.08] p-12 text-center space-y-3">
            <p className="font-display text-lg font-semibold text-white">No favorite genres yet</p>
            <p className="text-sm text-[#B4B8B8]">
              Star one or more genres and this list will only show movies from them.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('genres')}
              className="px-4 py-2.5 rounded-xl bg-[#B7FF4C] text-[#0F1010] text-xs font-semibold hover:bg-[#c8ff75] transition-colors"
            >
              Pick Favorite Genres
            </button>
          </div>
        ) : recs.length === 0 ? (
          <div className="rounded-2xl bg-[#272828] border border-white/[0.08] p-12 text-center space-y-1">
            <p className="font-display text-lg font-semibold text-white">Nothing new to suggest</p>
            <p className="text-sm text-[#B4B8B8]">
              You have already rated or saved everything we found in your favorite genres.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
            {recs.map((movie) => (
              <MovieCard
                key={movie.id}
                movie={movie}
                genresMap={genresMap}
                inWatchlist={watchlistIds.has(movie.id)}
                userRating={ratingsMap.get(movie.id)}
                reason={movie.reason}
                onSelect={onSelectMovie}
                onToggleWatchlist={onToggleWatchlist}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  if (tab === 'similar') {
    const recs = similarData?.recommendations || [];
    const basedOn = similarData?.basedOn || [];
    return (
      <div className="space-y-6">
        {tabBar}
        <section className="rounded-2xl bg-[#272828] border border-white/[0.08] p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <ThumbsUp className="w-4 h-4 text-[#B7FF4C]" />
              <h2 className="font-display text-xl font-bold text-white">Movies You Might Like</h2>
            </div>
            <p className="text-sm text-[#B4B8B8]">
              Movies similar to the ones you have watched and rated, matched on genre, director, cast, themes and plot.
            </p>
            {basedOn.length > 0 && (
              <p className="text-xs text-[#808585] pt-1">
                Based on: {basedOn.slice(0, 5).map((m) => m.title).join(', ')}
                {basedOn.length > 5 ? ` +${basedOn.length - 5} more` : ''}
              </p>
            )}
          </div>
          {user && (
            <button
              type="button"
              disabled={similarLoading}
              onClick={loadSimilar}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#141515] border border-white/15 text-xs font-medium text-white hover:border-[#B7FF4C] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${similarLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          )}
        </section>

        {!user ? (
          signInPrompt('Rate the movies you have watched and we will find ones that feel like them.')
        ) : similarLoading && !similarData ? (
          skeletonGrid
        ) : similarError ? (
          <div className="rounded-2xl bg-[#272828] border border-white/[0.08] p-6 text-sm text-[#B4B8B8]">
            {similarError}
          </div>
        ) : basedOn.length === 0 ? (
          <div className="rounded-2xl bg-[#272828] border border-white/[0.08] p-12 text-center space-y-3">
            <Film className="w-6 h-6 text-[#B7FF4C] mx-auto" />
            <p className="font-display text-lg font-semibold text-white">No watched movies yet</p>
            <p className="text-sm text-[#B4B8B8]">
              Rate at least one movie you have watched (2.5 stars or more) to get matches.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className="px-4 py-2.5 rounded-xl bg-[#B7FF4C] text-[#0F1010] text-xs font-semibold hover:bg-[#c8ff75] transition-colors"
            >
              Find Movies to Rate
            </button>
          </div>
        ) : recs.length === 0 ? (
          <div className="rounded-2xl bg-[#272828] border border-white/[0.08] p-12 text-center space-y-1">
            <p className="font-display text-lg font-semibold text-white">No close matches found</p>
            <p className="text-sm text-[#B4B8B8]">Rate a few more movies to widen your taste profile.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
            {recs.map((movie) => (
              <MovieCard
                key={movie.id}
                movie={movie}
                genresMap={genresMap}
                inWatchlist={watchlistIds.has(movie.id)}
                userRating={ratingsMap.get(movie.id)}
                matchScore={movie.finalScore}
                reason={movie.reason}
                onSelect={onSelectMovie}
                onToggleWatchlist={onToggleWatchlist}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {tabBar}
      {/* Hybrid Engine Summary */}
      <section className="rounded-2xl bg-[#272828] border border-white/[0.08] p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#B7FF4C]" />
            <h2 className="font-display text-xl font-bold text-white">
              Top 10 Recommended Movies
            </h2>
          </div>
          <p className="text-sm text-[#B4B8B8]">
            {data?.mode === 'hybrid'
              ? 'Active Formula: 0.50 × Collaborative Filtering + 0.30 × TF-IDF Content Similarity + 0.20 × Popularity'
              : data?.mode === 'content-popularity'
                ? 'Active Formula: 0.50 × Collaborative (awaiting peer overlap) + 0.30 × TF-IDF Content + 0.20 × Popularity'
                : 'Popularity-based recommendations filtered by your selected favorite genres.'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {!user && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2.5 rounded-xl bg-[#B7FF4C] text-[#0F1010] text-xs font-semibold hover:bg-[#c8ff75] transition-colors whitespace-nowrap"
            >
              Sign In for Personalization
            </button>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={onRefresh}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#141515] border border-white/15 text-xs font-medium text-white hover:border-[#B7FF4C] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Recalculate</span>
          </button>
        </div>
      </section>

      {tmdbMissing && <TmdbNotice message={error} />}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-44 rounded-xl bg-[#272828] animate-pulse" />
          ))}
        </div>
      ) : list.length > 0 ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
            {list.map((movie) => (
              <MovieCard
                key={movie.id}
                movie={movie}
                genresMap={genresMap}
                inWatchlist={watchlistIds.has(movie.id)}
                userRating={ratingsMap.get(movie.id)}
                matchScore={movie.finalScore}
                reason={movie.reason}
                onSelect={onSelectMovie}
                onToggleWatchlist={onToggleWatchlist}
              />
            ))}
          </div>

          {/* Score Breakdown Table */}
          <section className="rounded-2xl bg-[#272828] border border-white/[0.08] overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08]">
              <h3 className="font-display text-base font-semibold text-white">
                Hybrid Scoring Breakdown
              </h3>
              <p className="text-xs text-[#B4B8B8] mt-0.5">
                Normalized component weights per recommended title
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs text-[#808585]">
                    <th className="py-3 px-4 font-medium">Rank & Title</th>
                    <th className="py-3 px-4 font-medium text-right">Collaborative (50%)</th>
                    <th className="py-3 px-4 font-medium text-right">Content TF-IDF (30%)</th>
                    <th className="py-3 px-4 font-medium text-right">Popularity (20%)</th>
                    <th className="py-3 px-4 font-medium text-right">Final Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {list.map((movie, idx) => (
                    <tr
                      key={movie.id}
                      onClick={() => onSelectMovie(movie.id)}
                      className="hover:bg-[#1E1F1F] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-xs text-[#808585] tabular-nums w-5">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="font-medium text-white truncate max-w-xs">
                            {movie.title}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-[#B4B8B8] tabular-nums">
                        {movie.collaborativeScore.toFixed(3)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-[#B4B8B8] tabular-nums">
                        {movie.contentScore.toFixed(3)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-[#B4B8B8] tabular-nums">
                        {movie.popularityScore.toFixed(3)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-[#B7FF4C] tabular-nums">
                        {(movie.finalScore * 100).toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : !tmdbMissing ? (
        <div className="rounded-2xl bg-[#272828] border border-white/[0.08] p-12 text-center space-y-2">
          <p className="font-display text-lg font-semibold text-white">No recommendations generated yet</p>
          <p className="text-sm text-[#B4B8B8]">
            Rate movies or pick favorite genres to receive personalized recommendations.
          </p>
        </div>
      ) : null}
    </div>
  );
}
