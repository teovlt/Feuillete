import { useEffect, useState } from "react";

/** La valeur, une fois qu'elle n'a plus changé pendant `delay` ms (recherche pendant la frappe). */
export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}
