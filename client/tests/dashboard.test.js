import React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api } from "../src/services/api";
import { renderWithRouter } from "../src/test-utils";
import Dashboard from "../src/pages/dashboard";

jest.mock("../src/services/api", () => ({
  api: {
    getReadings: jest.fn(),
    addReading: jest.fn(),
    updateReading: jest.fn(),
    deleteReading: jest.fn(),
  },
}));

const sampleReading = {
  id: "42",
  reading_date: "2024-01-15",
  time_slot: "Morning (fasting)",
  value: 108,
};

const renderDashboard = () => renderWithRouter(<Dashboard />, { route: "/dashboard" });

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  localStorage.setItem("token", "test-token");
  api.getReadings.mockResolvedValue({ readings: [] });
  api.addReading.mockResolvedValue({ message: "Reading added successfully" });
  api.updateReading.mockResolvedValue({ message: "Reading updated successfully" });
  api.deleteReading.mockResolvedValue({ message: "Reading deleted successfully" });
  window.scrollTo = jest.fn();
});

test("shows all reading fields and available time slots", async () => {
  renderDashboard();

  expect(await screen.findByRole("heading", { name: "Glucose readings" })).toBeInTheDocument();
  expect(screen.getByLabelText("Date")).toHaveAttribute("type", "date");
  expect(screen.getByLabelText("Time slot")).toHaveDisplayValue("Morning (fasting)");
  expect(screen.getByRole("option", { name: "After breakfast" })).toBeInTheDocument();
  expect(screen.getByRole("option", { name: "After lunch" })).toBeInTheDocument();
  expect(screen.getByRole("option", { name: "After dinner" })).toBeInTheDocument();
  expect(screen.getByLabelText("Glucose value (mg/dL)")).toHaveAttribute("type", "number");
});

test("shows loading state while readings are fetched", async () => {
  let resolveReadings;
  api.getReadings.mockReturnValue(
    new Promise((resolve) => {
      resolveReadings = resolve;
    })
  );
  renderDashboard();

  expect(screen.getByText("Loading your readings...")).toBeInTheDocument();
  resolveReadings({ readings: [] });
  expect(await screen.findByText("No readings yet.")).toBeInTheDocument();
});

test("shows an empty state when the account has no readings", async () => {
  renderDashboard();

  expect(await screen.findByText("No readings yet.")).toBeInTheDocument();
  expect(screen.getByText("Add your first reading using the form above.")).toBeInTheDocument();
});

test("shows readings returned by the API", async () => {
  api.getReadings.mockResolvedValue({ readings: [sampleReading] });
  renderDashboard();

  const dateCell = await screen.findByText("15-01-2024");
  const readingRow = dateCell.closest("tr");
  expect(within(readingRow).getByText("Morning (fasting)")).toBeInTheDocument();
  expect(within(readingRow).getByText("108", { exact: true })).toBeInTheDocument();
});

test("shows a clear error when readings cannot be fetched", async () => {
  api.getReadings.mockRejectedValue(new Error("Unable to load readings"));
  renderDashboard();

  expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load readings");
});

test("requires a glucose value before submitting", async () => {
  renderDashboard();
  await screen.findByText("No readings yet.");

  await userEvent.click(screen.getByRole("button", { name: "Add reading" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Please enter a glucose value.");
  expect(api.addReading).not.toHaveBeenCalled();
});

test.each([
  ["below the minimum", "39"],
  ["above the maximum", "601"],
  ["a decimal", "100.5"],
])("rejects a glucose value %s", async (_description, value) => {
  renderDashboard();
  await screen.findByText("No readings yet.");

  await userEvent.type(screen.getByLabelText("Glucose value (mg/dL)"), value);
  await userEvent.click(screen.getByRole("button", { name: "Add reading" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Value must be between 40 and 600 mg/dl."
  );
  expect(api.addReading).not.toHaveBeenCalled();
});

test("rejects non-numeric input without calling the API", async () => {
  renderDashboard();
  await screen.findByText("No readings yet.");
  const valueInput = screen.getByLabelText("Glucose value (mg/dL)");

  fireEvent.change(valueInput, { target: { value: "abc" } });
  await userEvent.click(screen.getByRole("button", { name: "Add reading" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Please enter a glucose value.");
  expect(api.addReading).not.toHaveBeenCalled();
});

test("rejects a future date", async () => {
  renderDashboard();
  await screen.findByText("No readings yet.");

  fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2099-01-01" } });
  await userEvent.type(screen.getByLabelText("Glucose value (mg/dL)"), "120");
  await userEvent.click(screen.getByRole("button", { name: "Add reading" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Date cannot be in the future.");
  expect(api.addReading).not.toHaveBeenCalled();
});

test("rejects another reading for the same date and time slot", async () => {
  api.getReadings.mockResolvedValue({ readings: [sampleReading] });
  renderDashboard();
  await screen.findByText("15-01-2024");

  fireEvent.change(screen.getByLabelText("Date"), { target: { value: sampleReading.reading_date } });
  await userEvent.type(screen.getByLabelText("Glucose value (mg/dL)"), "120");
  await userEvent.click(screen.getByRole("button", { name: "Add reading" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "You already have a Morning (fasting) reading for this date."
  );
  expect(api.addReading).not.toHaveBeenCalled();
});

test("rejects a fifth reading on the same date", async () => {
  const fourDailyReadings = [
    "Morning (fasting)",
    "After breakfast",
    "After lunch",
    "After dinner",
  ].map((time_slot, index) => ({
    ...sampleReading,
    id: String(index + 1),
    time_slot,
  }));
  api.getReadings.mockResolvedValue({ readings: fourDailyReadings });
  renderDashboard();
  expect(await screen.findAllByText("15-01-2024")).toHaveLength(4);

  fireEvent.change(screen.getByLabelText("Date"), { target: { value: sampleReading.reading_date } });
  await userEvent.selectOptions(screen.getByLabelText("Time slot"), "After dinner");
  await userEvent.type(screen.getByLabelText("Glucose value (mg/dL)"), "120");
  await userEvent.click(screen.getByRole("button", { name: "Add reading" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "You can add only 4 readings per day."
  );
  expect(api.addReading).not.toHaveBeenCalled();
});

test.each(["40", "600"])("accepts the valid boundary value %s", async (value) => {
  renderDashboard();
  await screen.findByText("No readings yet.");

  await userEvent.type(screen.getByLabelText("Glucose value (mg/dL)"), value);
  await userEvent.click(screen.getByRole("button", { name: "Add reading" }));

  await waitFor(() => expect(api.addReading).toHaveBeenCalledTimes(1));
  expect(api.addReading).toHaveBeenCalledWith(
    expect.objectContaining({ value: Number(value), time_slot: "Morning (fasting)" })
  );
});

test("submits the selected date, time slot, and integer value", async () => {
  renderDashboard();
  await screen.findByText("No readings yet.");

  fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2024-01-15" } });
  await userEvent.selectOptions(screen.getByLabelText("Time slot"), "After dinner");
  await userEvent.type(screen.getByLabelText("Glucose value (mg/dL)"), "120");
  await userEvent.click(screen.getByRole("button", { name: "Add reading" }));

  await waitFor(() => expect(api.addReading).toHaveBeenCalledTimes(1));
  expect(api.addReading).toHaveBeenCalledWith({
    reading_date: "2024-01-15",
    time_slot: "After dinner",
    value: 120,
  });
});

test("shows an API validation error when creating a reading", async () => {
  api.addReading.mockRejectedValue(new Error("You already have an After dinner reading for this date."));
  renderDashboard();
  await screen.findByText("No readings yet.");

  await userEvent.type(screen.getByLabelText("Glucose value (mg/dL)"), "120");
  await userEvent.click(screen.getByRole("button", { name: "Add reading" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "You already have an After dinner reading for this date."
  );
});

test("edits an existing reading instead of creating another", async () => {
  api.getReadings.mockResolvedValue({ readings: [sampleReading] });
  renderDashboard();

  const row = (await screen.findByText("108", { exact: true })).closest("tr");
  await userEvent.click(within(row).getByRole("button", { name: "Edit" }));
  expect(screen.getByRole("heading", { name: "Edit reading" })).toBeInTheDocument();
  const valueInput = screen.getByLabelText("Glucose value (mg/dL)");
  await userEvent.clear(valueInput);
  await userEvent.type(valueInput, "115");
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

  await waitFor(() =>
    expect(api.updateReading).toHaveBeenCalledWith("42", {
      reading_date: "2024-01-15",
      time_slot: "Morning (fasting)",
      value: 115,
    })
  );
  expect(api.addReading).not.toHaveBeenCalled();
  expect(await screen.findByRole("status")).toHaveTextContent("Reading updated successfully");
});

test("deletes a reading and reports success", async () => {
  api.getReadings
    .mockResolvedValueOnce({ readings: [sampleReading] })
    .mockResolvedValueOnce({ readings: [] });
  window.confirm = jest.fn(() => true);
  renderDashboard();

  const row = (await screen.findByText("108", { exact: true })).closest("tr");
  await userEvent.click(within(row).getByRole("button", { name: "Delete" }));

  await waitFor(() => expect(api.deleteReading).toHaveBeenCalledWith("42"));
  expect(await screen.findByText("No readings yet.")).toBeInTheDocument();
  expect(await screen.findByRole("status")).toHaveTextContent("Reading deleted successfully");
});
