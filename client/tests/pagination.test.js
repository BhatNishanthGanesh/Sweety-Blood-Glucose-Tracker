import React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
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

const makeReading = (id, reading_date = "2024-01-15") => ({
  id: String(id),
  reading_date,
  time_slot: "Morning (fasting)",
  value: 108,
});

const makeResponse = (page, readings, totalRecords) => {
  const totalPages = Math.ceil(totalRecords / 20);
  return {
    readings,
    pagination: {
      currentPage: page,
      limit: 20,
      totalRecords,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
};

const renderDashboard = () => renderWithRouter(<Dashboard />, { route: "/dashboard" });

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  localStorage.setItem("token", "test-token");
  api.getReadings.mockImplementation((page = 1) => {
    const readingDate = page === 1 ? "2024-01-15" : "2024-01-16";
    return Promise.resolve(makeResponse(page, [makeReading(page, readingDate)], 25));
  });
  api.deleteReading.mockResolvedValue({ message: "Reading deleted successfully" });
  window.confirm = jest.fn(() => true);
});

test("renders pagination controls and page information", async () => {
  renderDashboard();

  expect(await screen.findByText("Page 1 of 2")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Previous" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Next" })).toBeInTheDocument();
});

test("disables Previous on the first page", async () => {
  renderDashboard();

  expect(await screen.findByText("Page 1 of 2")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
});

test("disables Next on the last page", async () => {
  api.getReadings.mockResolvedValue(makeResponse(1, [makeReading(1)], 1));
  renderDashboard();

  expect(await screen.findByText("Page 1 of 1")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
});

test("Next fetches the next page and updates the page information", async () => {
  renderDashboard();
  await screen.findByText("Page 1 of 2");

  fireEvent.click(screen.getByRole("button", { name: "Next" }));

  expect(await screen.findByText("Page 2 of 2")).toBeInTheDocument();
  expect(api.getReadings).toHaveBeenLastCalledWith(2, 20, undefined);
  expect(screen.getByText("16-01-2024")).toBeInTheDocument();
});

test("Previous fetches the previous page", async () => {
  renderDashboard();
  await screen.findByText("Page 1 of 2");
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await screen.findByText("Page 2 of 2");

  fireEvent.click(screen.getByRole("button", { name: "Previous" }));

  expect(await screen.findByText("Page 1 of 2")).toBeInTheDocument();
  expect(api.getReadings).toHaveBeenLastCalledWith(1, 20, undefined);
});

test("shows a loading state while the requested page is fetched", async () => {
  let resolvePage;
  api.getReadings.mockReturnValueOnce(
    new Promise((resolve) => {
      resolvePage = resolve;
    })
  );
  renderDashboard();

  expect(screen.getByText("Loading your readings...")).toBeInTheDocument();
  resolvePage(makeResponse(1, [], 0));
  expect(await screen.findByText("No readings yet.")).toBeInTheDocument();
});

test("shows the empty state when the API returns no readings", async () => {
  api.getReadings.mockResolvedValue(makeResponse(1, [], 0));
  renderDashboard();

  expect(await screen.findByText("No readings yet.")).toBeInTheDocument();
});

test("shows API errors", async () => {
  api.getReadings.mockRejectedValue(new Error("Unable to load readings"));
  renderDashboard();

  expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load readings");
});

test("moves back to the previous valid page after deleting its last item", async () => {
  api.getReadings
    .mockResolvedValueOnce(makeResponse(1, [makeReading(1)], 21))
    .mockResolvedValueOnce(makeResponse(2, [makeReading(21)], 21))
    .mockResolvedValueOnce(makeResponse(2, [], 20))
    .mockResolvedValueOnce(makeResponse(1, [makeReading(1)], 20));
  renderDashboard();

  await screen.findByText("Page 1 of 2");
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await screen.findByText("Page 2 of 2");

  const row = (await screen.findByText("108", { exact: true })).closest("tr");
  fireEvent.click(within(row).getByRole("button", { name: "Delete" }));

  await waitFor(() => expect(api.deleteReading).toHaveBeenCalledWith("21"));
  expect(await screen.findByText("Page 1 of 1")).toBeInTheDocument();
  expect(screen.getByText("15-01-2024")).toBeInTheDocument();
  expect(api.getReadings).toHaveBeenCalledTimes(4);
});

test("date filtering resets to page one and fetches the selected date", async () => {
  api.getReadings.mockImplementation((page = 1, _limit, date) =>
    Promise.resolve(
      date
        ? makeResponse(page, [makeReading(8, date)], 1)
        : makeResponse(page, [makeReading(page)], 25)
    )
  );
  renderDashboard();
  await screen.findByText("Page 1 of 2");
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await screen.findByText("Page 2 of 2");

  fireEvent.change(screen.getByLabelText("Filter by date"), {
    target: { value: "2024-01-15" },
  });

  expect(await screen.findByText("Page 1 of 1")).toBeInTheDocument();
  expect(api.getReadings).toHaveBeenLastCalledWith(1, 20, "2024-01-15");
});
