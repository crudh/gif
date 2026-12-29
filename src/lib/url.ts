/**
 * Decodes a URI component, returning the input unchanged if it is malformed
 * (e.g. a lone `%`), instead of throwing a `URIError`.
 */
export const safeDecodeURIComponent = (value: string) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};
