import { useEffect, useState } from "react";

/** Nilai yang baru ikut berubah setelah `ms` tanpa perubahan lagi, mis. kata kunci pencarian. */
export function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}
