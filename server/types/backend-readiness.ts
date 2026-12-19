export interface BackendReadinessOptions {
  timeoutMs?: number;
  intervalMs?: number;
  readyTtlMs?: number;
}

export interface BackendReadinessGate {
  isReady(): boolean;
  wait(signal?: AbortSignal): Promise<void>;
  invalidate(): void;
}
