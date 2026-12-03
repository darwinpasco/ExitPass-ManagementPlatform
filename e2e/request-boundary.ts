import type { Request } from "@playwright/test";

export interface CapturedBrowserRequest {
  method: string;
  resourceType: string;
  url: string;
}

export function captureBrowserRequest(request: Request): CapturedBrowserRequest {
  return {
    method: request.method(),
    resourceType: request.resourceType(),
    url: request.url()
  };
}

export function findProhibitedServiceRequests(
  requests: readonly CapturedBrowserRequest[],
  applicationUrl: string,
  prohibitedTargetNames: readonly string[]
): CapturedBrowserRequest[] {
  const applicationOrigin = new URL(applicationUrl).origin;
  return requests.filter((request) => {
    const target = new URL(request.url);
    if (isManagementApplicationAsset(request, target, applicationOrigin)) return false;

    const hostAndPath = `${target.hostname}${target.pathname}`.toLowerCase();
    return prohibitedTargetNames.some((name) => hostAndPath.includes(name.toLowerCase()));
  });
}

function isManagementApplicationAsset(
  request: CapturedBrowserRequest,
  target: URL,
  applicationOrigin: string
): boolean {
  if (target.origin !== applicationOrigin || request.method !== "GET") return false;
  if (!["script", "stylesheet", "image", "font"].includes(request.resourceType)) return false;

  const path = target.pathname.toLowerCase();
  return path.startsWith("/management-platform/src/")
    || path.startsWith("/management-platform/assets/")
    || path.startsWith("/management-platform/node_modules/")
    || path.startsWith("/management-platform/@vite/");
}
