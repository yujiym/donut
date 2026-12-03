/** A spinner in the middle of the space the content will take (the embed's frame starts at the same height). */
export function Loading() {
  return (
    <div className="grid h-60 place-items-center" role="status" aria-label="Loading">
      <span className="spinner" />
    </div>
  );
}
