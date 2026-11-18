import { useState } from 'react';

export function useLocalStorage<T>(
  key: string,
  initialValue: T,
  parse?: (raw: unknown) => T | null
): [T, (value: T) => void] {
  const [stored, setStored] = useState<T>(() => {
    try {
      const item = localStorage.getItem(key);
      if (item !== null && parse) {
        const decoded: unknown = JSON.parse(item);
        const validated = parse(decoded);
        return validated ?? initialValue;
      }
      return initialValue;
    } catch {
      return initialValue;
    }
  });

  const setValue = (value: T) => {
    setStored(value);
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage error
    }
  };

  return [stored, setValue];
}
