export class ApiError extends Error {
  readonly status: number;
  readonly isNetworkError: boolean;
  readonly isUnavailableEndpoint: boolean;
  readonly isUnauthorized: boolean;
  readonly details?: unknown;

  constructor(options: {
    message: string;
    status: number;
    isNetworkError?: boolean;
    isUnavailableEndpoint?: boolean;
    isUnauthorized?: boolean;
    details?: unknown;
  }) {
    super(options.message);
    this.name = "ApiError";
    this.status = options.status;
    this.isNetworkError = Boolean(options.isNetworkError);
    this.isUnavailableEndpoint = Boolean(options.isUnavailableEndpoint);
    this.isUnauthorized = Boolean(options.isUnauthorized);
    this.details = options.details;
  }
}

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  return "";
}

type TokenGetter = () => string | null;
type UnauthorizedHandler = () => void;

let tokenGetter: TokenGetter = () => null;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export function configureApiAuth(getter: TokenGetter, onUnauthorized?: UnauthorizedHandler) {
  tokenGetter = getter;
  unauthorizedHandler = onUnauthorized ?? null;
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  skipAuth?: boolean;
}

/**
 * Centralized API transport used by all ScamShield service modules.
 * Never fabricates fallback detections on network or HTTP errors.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(options.headers ?? {}),
  };

  if (!isFormData && options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (!options.skipAuth) {
    const token = tokenGetter();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? "GET",
      headers,
      body:
        options.body === undefined
          ? undefined
          : isFormData
            ? (options.body as FormData)
            : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    throw new ApiError({
      message: "Unable to reach the ScamShield backend service. Check that the API server is running.",
      status: 0,
      isNetworkError: true,
    });
  }

  let parsedBody: unknown = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      parsedBody = await response.json();
    } catch {
      parsedBody = null;
    }
  } else {
    try {
      const text = await response.text();
      parsedBody = text || null;
    } catch {
      parsedBody = null;
    }
  }

  if (!response.ok) {
    const detailMessage =
      typeof parsedBody === "object" &&
      parsedBody !== null &&
      "detail" in parsedBody &&
      typeof (parsedBody as { detail: unknown }).detail === "string"
        ? (parsedBody as { detail: string }).detail
        : `Request failed with status ${response.status}`;

    const isUnavailableEndpoint =
      response.status === 404 || response.status === 405 || response.status === 501;

    const isUnauthorized = response.status === 401;
    if (isUnauthorized && unauthorizedHandler && !options.skipAuth) {
      unauthorizedHandler();
    }

    throw new ApiError({
      message: detailMessage,
      status: response.status,
      isUnavailableEndpoint,
      isUnauthorized,
      details: parsedBody,
    });
  }

  return parsedBody as T;
}
