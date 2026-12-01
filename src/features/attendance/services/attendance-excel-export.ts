import { apiClient } from "@/services/api-client";

const XLSX_CONTENT_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export async function downloadAttendanceExcel(month: number, year: number): Promise<Blob> {
  const response = await apiClient.get<Blob>("/admin/reports/attendance/excel", {
    params: { month, year },
    responseType: "blob",
    headers: { Accept: XLSX_CONTENT_TYPE },
  });
  return response.data;
}
