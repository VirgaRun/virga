import { CliError, type Credentials } from "./credentials";

export interface DeploymentInfo {
  id: string;
  project: string;
  target: "preview" | "production";
  status: string;
  url: string;
  productionUrl: string | null;
  current: boolean;
  fileCount: number;
  totalSize: number;
  createdAt: number;
}

export class Client {
  constructor(private readonly creds: Credentials) {}

  async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    return this.send<T>(method, path, body === undefined ? undefined : JSON.stringify(body), "application/json");
  }

  async uploadBlob(sha256: string, bytes: Uint8Array): Promise<void> {
    // Uploads are idempotent (addressed by hash), so retrying is safe.
    let lastError: unknown;
    // A few seconds of waiting covers the server briefly refusing a file it is
    // in the middle of cleaning up.
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        await this.send("PUT", `/v1/blobs/${sha256}`, bytes, "application/octet-stream");
        return;
      } catch (e) {
        lastError = e;
        if (!(e instanceof ApiError) || !e.retryable) throw e;
        await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
      }
    }
    throw lastError;
  }

  private async send<T>(
    method: string,
    path: string,
    body: string | Uint8Array | undefined,
    contentType: string,
  ): Promise<T> {
    let res: Response;
    try {
      res = await fetch(this.creds.apiUrl + path, {
        method,
        headers: {
          authorization: `Bearer ${this.creds.token}`,
          ...(body === undefined ? {} : { "content-type": contentType }),
        },
        body,
      });
    } catch (e) {
      throw new ApiError(`Could not reach ${this.creds.apiUrl}: ${(e as Error).message}`, true);
    }
    const text = await res.text();
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    if (!res.ok) {
      const message =
        (json as { error?: { message?: string } } | null)?.error?.message ?? `HTTP ${res.status} from the server.`;
      const missing = (json as { error?: { missing?: unknown } } | null)?.error?.missing;
      throw new ApiError(
        message,
        res.status >= 500,
        Array.isArray(missing) ? missing.filter((m) => typeof m === "string") : [],
      );
    }
    return json as T;
  }
}

export class ApiError extends CliError {
  constructor(
    message: string,
    readonly retryable: boolean,
    /** Files the server says it does not have, when that is why it refused. */
    readonly missing: string[] = [],
  ) {
    super(message);
  }
}
