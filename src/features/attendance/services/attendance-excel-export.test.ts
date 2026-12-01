import { beforeEach, describe, expect, it, vi } from "vitest";

const get = vi.hoisted(() => vi.fn());
vi.mock("@/services/api-client", () => ({ apiClient: { get } }));

import { downloadAttendanceExcel } from "@/features/attendance/services/attendance-excel-export";

beforeEach(() => get.mockReset());

describe("attendance Excel download", () => {
  it("requests the protected workbook through the shared API client", async () => {
    const workbook = new Blob(["workbook"]);
    get.mockResolvedValue({ data: workbook });

    await expect(downloadAttendanceExcel(11, 2026)).resolves.toBe(workbook);
    expect(get).toHaveBeenCalledWith("/admin/reports/attendance/excel", {
      params: { month: 11, year: 2026 },
      responseType: "blob",
      headers: {
        Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
    });
  });
});
