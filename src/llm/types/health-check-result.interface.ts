/** Result of checking whether a provider backend is reachable. */
export interface HealthCheckResult {
  /** Whether the backend is reachable. */
  isAvailable: boolean;
  /** Optional diagnostic message describing the outcome. */
  message?: string;
}
