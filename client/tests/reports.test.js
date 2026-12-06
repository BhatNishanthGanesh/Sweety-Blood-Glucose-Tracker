import React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { api } from "../src/services/api";
import { renderWithRouter } from "../src/test-utils";
import Reports from "../src/pages/reports";

jest.mock("../src/services/api", () => ({
  api: {
    getDailyReport: jest.fn(),
    getMonthToDateReport: jest.fn(),
    getMonthlyReport: jest.fn(),
  },
}));

const dailyReport = {
  date_from: "2024-02-29",
  date_to: "2024-02-29",
  count: 2,
  highest: 180,
  lowest: 95,
  average: "137.5",
  readings: [
    { id: "1", reading_date: "2024-02-29", time_slot: "Morning (fasting)", value: 95 },
    { id: "2", reading_date: "2024-02-29", time_slot: "After dinner", value: 180 },
  ],
};

const monthToDateReport = {
  date_from: "2024-02-01",
  date_to: "2024-02-29",
  count: 3,
  highest: 180,
  lowest: 90,
  average: "128.3",
};

const monthlyReport = {
  date_from: "2024-01-01",
  date_to: "2024-01-31",
  count: 4,
  highest: 200,
  lowest: 80,
  average: "125.0",
};

const reportResponse = (report) => ({ report });

const renderReports = () => renderWithRouter(<Reports />, { route: "/reports" });

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  localStorage.setItem("token", "test-token");
  api.getDailyReport.mockResolvedValue(reportResponse(dailyReport));
  api.getMonthToDateReport.mockResolvedValue(reportResponse(monthToDateReport));
  api.getMonthlyReport.mockResolvedValue(reportResponse(monthlyReport));
});

test("shows a loading state while all reports are fetched", async () => {
  let resolveDaily;
  let resolveMonthToDate;
  let resolveMonthly;
  api.getDailyReport.mockReturnValue(new Promise((resolve) => { resolveDaily = resolve; }));
  api.getMonthToDateReport.mockReturnValue(new Promise((resolve) => { resolveMonthToDate = resolve; }));
  api.getMonthlyReport.mockReturnValue(new Promise((resolve) => { resolveMonthly = resolve; }));
  renderReports();

  expect(screen.getByText("Loading reports...")).toBeInTheDocument();
  resolveDaily(reportResponse(dailyReport));
  resolveMonthToDate(reportResponse(monthToDateReport));
  resolveMonthly(reportResponse(monthlyReport));

  expect(await screen.findByRole("heading", { name: "Daily Report" })).toBeInTheDocument();
});

test("renders daily, month-to-date, and previous-month metrics and readings", async () => {
  renderReports();

  expect(await screen.findByRole("heading", { name: "Daily Report" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Month-to-date Report" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Previous Month Report" })).toBeInTheDocument();
  expect(screen.getByText("Morning (fasting)")).toBeInTheDocument();
  expect(screen.getByText("After dinner")).toBeInTheDocument();

  expect(api.getDailyReport).toHaveBeenCalled();
  expect(api.getMonthToDateReport).toHaveBeenCalled();
  expect(api.getMonthlyReport).toHaveBeenCalled();
});

test("shows the highest, lowest, average, and count for all report periods", async () => {
  renderReports();
  await screen.findByRole("heading", { name: "Daily Report" });

  const dailyCard = screen.getByRole("heading", { name: "Daily Report" }).closest("section");
  const mtdCard = screen.getByRole("heading", { name: "Month-to-date Report" }).closest("section");
  const monthlyCard = screen.getByRole("heading", { name: "Previous Month Report" }).closest("section");

  expectMetric(dailyCard, "Highest", /^180\s*mg\/dL$/);
  expectMetric(dailyCard, "Lowest", /^95\s*mg\/dL$/);
  expectMetric(dailyCard, "Average", /^137\.5\s*mg\/dL$/);
  expectMetric(dailyCard, "Readings", /^2$/);
  expectMetric(mtdCard, "Highest", /^180\s*mg\/dL$/);
  expectMetric(mtdCard, "Lowest", /^90\s*mg\/dL$/);
  expectMetric(mtdCard, "Average", /^128\.3\s*mg\/dL$/);
  expectMetric(mtdCard, "Readings", /^3$/);
  expectMetric(monthlyCard, "Highest", /^200\s*mg\/dL$/);
  expectMetric(monthlyCard, "Lowest", /^80\s*mg\/dL$/);
  expectMetric(monthlyCard, "Average", /^125\.0\s*mg\/dL$/);
  expectMetric(monthlyCard, "Readings", /^4$/);
});

test("shows friendly empty states for empty report periods", async () => {
  const emptyReport = {
    date_from: "2024-01-01",
    date_to: "2024-01-01",
    count: 0,
    highest: null,
    lowest: null,
    average: null,
    readings: [],
  };
  api.getDailyReport.mockResolvedValue(reportResponse(emptyReport));
  api.getMonthToDateReport.mockResolvedValue(reportResponse(emptyReport));
  api.getMonthlyReport.mockResolvedValue(reportResponse(emptyReport));
  renderReports();

  expect(await screen.findAllByText("No readings recorded in this period.")).toHaveLength(3);
  expect(screen.getByText("No readings for this date.")).toBeInTheDocument();
  expect(screen.getByText("Daily readings")).toBeInTheDocument();
});

test("shows an error when a report request fails", async () => {
  api.getDailyReport.mockRejectedValue(new Error("Unable to load daily report"));
  renderReports();

  expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load daily report");
  expect(screen.queryByRole("heading", { name: "Daily Report" })).not.toBeInTheDocument();
});

test("requests all report types again when the report date changes", async () => {
  renderReports();
  await screen.findByRole("heading", { name: "Daily Report" });
  const callsBeforeChange = api.getDailyReport.mock.calls.length;

  fireEvent.change(screen.getByLabelText("Report date"), { target: { value: "2024-02-29" } });

  await waitFor(() => expect(api.getDailyReport).toHaveBeenCalledTimes(callsBeforeChange + 1));
  expect(api.getDailyReport).toHaveBeenLastCalledWith("2024-02-29");
  expect(api.getMonthToDateReport).toHaveBeenLastCalledWith("2024-02-29");
  expect(api.getMonthlyReport).toHaveBeenLastCalledWith("2024-02-29");
});

const expectMetric = (card, label, expectedValue) => {
  const labelElement = within(card).getByText(label);
  expect(labelElement.nextElementSibling).toHaveTextContent(expectedValue);
};
