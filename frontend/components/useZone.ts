"use client";

import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import type { HostedZone } from "@/lib/types";

export function useZone(zoneId: string) {
  const [zone, setZone] = useState<HostedZone | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.getZone(zoneId).then(setZone).catch((e) => setError(errorMessage(e)));
  }, [zoneId]);
  return { zone, error };
}
