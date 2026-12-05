// lib/hooks/useSubmitGuard.ts
"use client";

import { useRef, useState, useCallback } from "react";

export function useSubmitGuard() {
  const lockRef = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const runGuarded = useCallback(
    async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
      if (lockRef.current) return undefined;
      lockRef.current = true;
      setIsSubmitting(true);
      try {
        return await fn();
      } finally {
        lockRef.current = false;
        setIsSubmitting(false);
      }
    },
    [],
  );

  return { isSubmitting, runGuarded };
}
