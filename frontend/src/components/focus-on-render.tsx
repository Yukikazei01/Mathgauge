"use client";

import { useEffect } from "react";

export function FocusOnRender({ targetId }: { targetId: string }) {
  useEffect(() => {
    document.getElementById(targetId)?.focus();
  }, [targetId]);

  return null;
}
