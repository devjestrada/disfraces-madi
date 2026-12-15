import { useEffect, useMemo } from 'react';

/** URL temporal (`blob:`) para mostrar un archivo en un `<img>`; se libera al cambiar o desmontar. */
export function useObjectUrl(file: Blob | null) {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url]
  );
  return url;
}
