/** What the person did to a saved photo: another one in its place, or the removal of the one that was on screen. */
export type PhotoChange<Draft extends { file: File | null }> = Draft | { removed: string };
type Saved = { url: string } | null | undefined;

/** What tells one saved photo from another: the rest of its address changes at each reading. */
export const photoId = (photo: Saved) => photo?.url.split('?')[0];
/** Still to send: a removal is only of the photo that the person saw, and not of one that took its place elsewhere. */
export const isPhotoDue = <Draft extends { file: File | null }>(change: PhotoChange<Draft> | null | undefined, saved: Saved): change is PhotoChange<Draft> =>
  !!change && (!('removed' in change) || change.removed === photoId(saved));
/** What to show and keep: the new photo, none, or the saved one. */
export const photoShown = <Draft extends { file: File | null }, Photo extends { url: string }>(change: PhotoChange<Draft> | null | undefined, saved: Photo | null) => {
  if (!isPhotoDue(change, saved)) return { draft: null, saved };
  return { draft: 'removed' in change ? null : change, saved: null };
};
