"use client";

import { useState } from "react";
import { Download } from "lucide-react";

import { PageContainer } from "@/components/layouts/page-container";
import { PageHeader } from "@/components/layouts/page-header";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { downloadAttendanceExcel } from "@/features/attendance/services/attendance-excel-export";
import { apiClient } from "@/services/api-client";

type ReportType = "attendance_excel" | "attendance" | "leave" | "payroll" | "employee_summary" | "complete_monthly_report";
const reports: { type: ReportType; label: string; description: string }[] = [
  { type: "attendance_excel", label: "Attendance Excel", description: "Attendance status and working hours in two worksheets." },
  { type: "attendance", label: "Attendance Report", description: "Daily status, check-in and check-out times, hours, lateness, and overtime." },
  { type: "leave", label: "Leave Report", description: "Leave requests overlapping the selected month, with review details." },
  { type: "payroll", label: "Payroll Report", description: "Monthly salary, earnings, deductions, net pay, and status." },
  { type: "employee_summary", label: "Employee Summary", description: "Working, present, absent, and leave days with hours and late arrivals." },
  { type: "complete_monthly_report", label: "Download All Reports", description: "One employee per row with attendance, leave, and payroll totals." },
];
const months = Array.from({ length: 12 }, (_, index) => ({ value: index + 1, label: new Intl.DateTimeFormat("en-IN", { month: "long", timeZone: "Asia/Kolkata" }).format(new Date(Date.UTC(2024, index, 1))) }));

function kolkataToday() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "numeric" }).formatToParts(new Date());
  return { month: Number(parts.find((part) => part.type === "month")?.value), year: Number(parts.find((part) => part.type === "year")?.value) };
}

export default function ReportsPage() {
  const [today] = useState(kolkataToday);
  const [month, setMonth] = useState(today.month);
  const [year, setYear] = useState(today.year);
  const [loading, setLoading] = useState<ReportType | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function download(type: ReportType) {
    setLoading(type); setMessage(""); setError("");
    try {
      const isExcel = type === "attendance_excel";
      const file = isExcel
        ? await downloadAttendanceExcel(month, year)
        : (await apiClient.get<Blob>(`/admin/reports/${type}`, { params: { month, year }, responseType: "blob" })).data;
      const filename = isExcel
        ? `HRMS_Attendance_${months[month - 1].label}_${year}.xlsx`
        : `${type}_${months[month - 1].label}_${year}.csv`;
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url; link.download = filename;
      document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage(`${reports.find((report) => report.type === type)?.label} downloaded.`);
    } catch {
      setError("Could not download the report. Please try again.");
    } finally {
      setLoading(null);
    }
  }

  return <PageContainer>
    <PageHeader eyebrow="Admin workspace" title="Monthly reports" description="Download CSV reports using current HR records." />
    <div className="mt-6 rounded-xl border border-border bg-card p-5">
      <div className="grid gap-4 sm:grid-cols-2 sm:max-w-lg">
        <label className="space-y-2 text-sm font-medium">Month
          <Select value={month} onChange={(event) => setMonth(Number(event.target.value))} disabled={loading !== null}>
            {months.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </Select>
        </label>
        <label className="space-y-2 text-sm font-medium">Year
          <input type="number" min={1} max={9999} step={1} value={year}
            onChange={(event) => setYear(Number(event.target.value))} disabled={loading !== null}
            className="flex min-h-11 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70" />
        </label>
      </div>
      <div aria-live="polite" className="mt-4 text-sm">
        {loading && <p>Generating report…</p>}
        {message && <p className="text-green-700">{message}</p>}
        {error && <p role="alert" className="text-destructive">{error}</p>}
      </div>
    </div>
    <div className="mt-6 grid gap-4 md:grid-cols-2">
      {reports.map((report) => <div key={report.type} className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5">
        <div><h2 className="font-semibold">{report.label}</h2><p className="mt-1 text-sm text-muted-foreground">{report.description}</p></div>
        <Button className="w-fit gap-2" type="button" onClick={() => download(report.type)} disabled={loading !== null || !Number.isInteger(year) || year < 1 || year > 9999}>
          <Download className="size-4" aria-hidden="true" />{loading === report.type ? "Generating…" : report.type === "attendance_excel" ? "Download Excel" : "Download CSV"}
        </Button>
      </div>)}
    </div>
  </PageContainer>;
}
