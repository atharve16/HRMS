import axios, {
  AxiosError,
  AxiosHeaders,
  type InternalAxiosRequestConfig,
} from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authDependencies = vi.hoisted(() => ({
  getAccessToken: vi.fn<() => string | undefined>(),
  refreshSession: vi.fn(),
}));

vi.mock("@/features/auth/services/refresh-session", () => ({
  refreshSession: authDependencies.refreshSession,
}));

vi.mock("@/features/auth/services/session-store", () => ({
  sessionStore: { getAccessToken: authDependencies.getAccessToken },
}));

import { attachAuthInterceptors } from "@/services/interceptors/auth-interceptor";

function rejection(status: number, config: InternalAxiosRequestConfig) {
  return Promise.reject(
    new AxiosError(
      `status ${status}`,
      AxiosError.ERR_BAD_RESPONSE,
      config,
      undefined,
      {
        config,
        data: {},
        headers: new AxiosHeaders(),
        status,
        statusText: String(status),
      },
    ),
  );
}

beforeEach(() => {
  authDependencies.getAccessToken.mockReset();
  authDependencies.refreshSession.mockReset();
});

describe("authentication interceptor", () => {
  it("does not treat a 403 authorization response as an expired session", async () => {
    authDependencies.getAccessToken.mockReturnValue("active-access");
    const client = axios.create({ adapter: (config) => rejection(403, config) });
    attachAuthInterceptors(client);

    await expect(client.get("/admin/employees")).rejects.toMatchObject({
      response: { status: 403 },
    });
    expect(authDependencies.refreshSession).not.toHaveBeenCalled();
  });

  it("does not attach stale access tokens to public authentication requests", async () => {
    authDependencies.getAccessToken.mockReturnValue("stale-access");
    let sentAuthorization: unknown;
    const client = axios.create({
      adapter: async (config) => {
        sentAuthorization = config.headers.get("Authorization");
        return { config, data: { ok: true }, headers: new AxiosHeaders(), status: 200,
          statusText: "OK" };
      },
    });
    attachAuthInterceptors(client);

    await client.post("/auth/request-otp", { email: "person@example.com" });
    expect(sentAuthorization).toBeUndefined();
  });

  it("does not refresh an anonymous 401 response", async () => {
    authDependencies.getAccessToken.mockReturnValue(undefined);
    const client = axios.create({ adapter: (config) => rejection(401, config) });
    attachAuthInterceptors(client);

    await expect(client.get("/auth/me")).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(authDependencies.refreshSession).not.toHaveBeenCalled();
  });

  it("refreshes once and retries a 401 request that carried an access token", async () => {
    authDependencies.getAccessToken.mockReturnValue("expired-access");
    authDependencies.refreshSession.mockImplementation(async () => {
      authDependencies.getAccessToken.mockReturnValue("new-access");
      return { accessToken: "new-access" };
    });
    let attempts = 0;
    const client = axios.create({
      adapter: (config) => {
        attempts += 1;
        if (attempts === 1) return rejection(401, config);
        return Promise.resolve({
          config,
          data: { ok: true },
          headers: new AxiosHeaders(),
          status: 200,
          statusText: "OK",
        });
      },
    });
    attachAuthInterceptors(client);

    await expect(client.get("/auth/me")).resolves.toMatchObject({
      data: { ok: true },
    });
    expect(authDependencies.refreshSession).toHaveBeenCalledTimes(1);
    expect(attempts).toBe(2);
  });

  it("retries the Excel download with a refreshed ADMIN token and credentials", async () => {
    authDependencies.getAccessToken.mockReturnValue("expired-admin-access");
    authDependencies.refreshSession.mockImplementation(async () => {
      authDependencies.getAccessToken.mockReturnValue("fresh-admin-access");
      return { accessToken: "fresh-admin-access" };
    });
    const requests: Array<{ authorization: unknown; withCredentials: boolean | undefined }> = [];
    const workbook = new Blob(["xlsx"]);
    const client = axios.create({
      withCredentials: true,
      adapter: (config) => {
        requests.push({
          authorization: config.headers.get("Authorization"),
          withCredentials: config.withCredentials,
        });
        if (requests.length === 1) return rejection(401, config);
        return Promise.resolve({
          config,
          data: workbook,
          headers: new AxiosHeaders(),
          status: 200,
          statusText: "OK",
        });
      },
    });
    attachAuthInterceptors(client);

    const response = await client.get("/admin/reports/attendance/excel", {
      params: { month: 11, year: 2026 },
      responseType: "blob",
    });

    expect(response.data).toBe(workbook);
    expect(requests).toEqual([
      { authorization: "Bearer expired-admin-access", withCredentials: true },
      { authorization: "Bearer fresh-admin-access", withCredentials: true },
    ]);
    expect(authDependencies.refreshSession).toHaveBeenCalledTimes(1);
  });

  it("retries directly without calling refreshSession if the token was already refreshed", async () => {
    // When the request starts, sessionStore has the old token
    // But by the time the 401 arrives, sessionStore already has the new token from a concurrent refresh
    authDependencies.getAccessToken
      .mockReturnValueOnce("old-access") // request interceptor gets "old-access"
      .mockReturnValue("new-access"); // response interceptor checks sessionStore and sees "new-access"

    let attempts = 0;
    const client = axios.create({
      adapter: (config) => {
        attempts += 1;
        if (attempts === 1) return rejection(401, config);
        return Promise.resolve({
          config,
          data: { ok: true },
          headers: new AxiosHeaders(),
          status: 200,
          statusText: "OK",
        });
      },
    });
    attachAuthInterceptors(client);

    await expect(client.get("/auth/me")).resolves.toMatchObject({
      data: { ok: true },
    });
    // refreshSession should NOT be called because sessionStore already has the refreshed token
    expect(authDependencies.refreshSession).not.toHaveBeenCalled();
    expect(attempts).toBe(2);
  });
});
