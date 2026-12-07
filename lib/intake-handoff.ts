export type StudioRoute = "/video" | "/image" | "/audio" | "/quick-convert";

interface PendingIntake {
  targetRoute: StudioRoute;
  files: File[];
}

let pendingIntake: PendingIntake | null = null;

/**
 * Stores dropped files in volatile client memory so launching a studio from the
 * homepage intake bay hydrates that studio's queue without re-picking files.
 */
export function setPendingIntakeFiles(targetRoute: StudioRoute, files: File[]): void {
  if (files.length === 0) {
    pendingIntake = null;
    return;
  }
  pendingIntake = {
    targetRoute,
    files: [...files],
  };
}

/**
 * Consumes pending files handed off to the specified studio route, returning
 * an empty array if none are waiting for that route.
 */
export function consumePendingIntakeFiles(targetRoute: StudioRoute): File[] {
  if (!pendingIntake || pendingIntake.targetRoute !== targetRoute) {
    return [];
  }
  const files = pendingIntake.files;
  pendingIntake = null;
  return files;
}
