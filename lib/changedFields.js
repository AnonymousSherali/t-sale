/** The entries of `next` that differ from `previous`. Compares arrays by content. */
export function changedFields(previous, next) {
  return Object.fromEntries(
    Object.entries(next).filter(
      ([key, value]) => JSON.stringify(value) !== JSON.stringify(previous[key])
    )
  );
}
