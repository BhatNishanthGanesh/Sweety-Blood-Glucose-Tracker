import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/nav";
import Footer from "../components/footer";
import { api } from "../services/api";
import {
  TIME_SLOTS,
  getLocalDate,
  formatDate,
} from "../constants/readings";
import { validateReading } from "../validators/readings";

const Dashboard = () => {
  const navigate = useNavigate();
  const [readings, setReadings] = useState([]);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    limit: 20,
    totalRecords: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  });
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [dateFilter, setDateFilter] = useState("");
  const [formData, setFormData] = useState({
    reading_date: getLocalDate(),
    time_slot: TIME_SLOTS[0],
    value: "",
  });
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const handleRequestError = useCallback((requestError) => {
    setErrorMessage(requestError.message);
    if (requestError.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      navigate("/login", { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    let active = true;

    if (!localStorage.getItem("token")) {
      navigate("/login", { replace: true });
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setErrorMessage("");

    const fetchReadings = async () => {
      let pageAdjusted = false;
      try {
        const data = await api.getReadings(page, 20, dateFilter || undefined);
        if (!active) {
          return;
        }

        const responsePagination = data.pagination || {
          currentPage: page,
          limit: 20,
          totalRecords: data.readings.length,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: page > 1,
        };
        const lastPage = Math.max(responsePagination.totalPages, 1);
        if (page > lastPage) {
          pageAdjusted = true;
          setPage(lastPage);
          return;
        }

        setReadings(data.readings);
        setPagination(responsePagination);
      } catch (requestError) {
        if (active) {
          handleRequestError(requestError);
        }
      } finally {
        if (active && !pageAdjusted) {
          setLoading(false);
        }
      }
    };

    fetchReadings();
    return () => {
      active = false;
    };
  }, [page, dateFilter, refreshKey, navigate, handleRequestError]);

  const handleChange = (event) => {
    setFormData((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
    setErrorMessage("");
    setSuccessMessage("");
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      reading_date: getLocalDate(),
      time_slot: TIME_SLOTS[0],
      value: "",
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    const validationError = validateReading(formData, readings, editingId);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setSaving(true);
    try {
      const isEditing = editingId !== null;
      const reading = { ...formData, value: Number(formData.value) };
      const data = isEditing
        ? await api.updateReading(editingId, reading)
        : await api.addReading(reading);

      resetForm();
      setSuccessMessage(data.message);
      if (!isEditing) {
        setPage(1);
      }
      setRefreshKey((current) => current + 1);
    } catch (requestError) {
      handleRequestError(requestError);
    } finally {
      setSaving(false);
    }
  };

  const beginEditing = (reading) => {
    setEditingId(reading.id);
    setFormData({
      reading_date: reading.reading_date,
      time_slot: reading.time_slot,
      value: String(reading.value),
    });
    setErrorMessage("");
    setSuccessMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (reading) => {
    if (!window.confirm(`Delete the ${reading.time_slot} reading from ${formatDate(reading.reading_date)}?`)) {
      return;
    }

    setErrorMessage("");
    setSuccessMessage("");
    setDeletingId(reading.id);
    try {
      const data = await api.deleteReading(reading.id);
      if (String(editingId) === String(reading.id)) {
        resetForm();
      }
      setSuccessMessage(data.message);
      setRefreshKey((current) => current + 1);
    } catch (requestError) {
      handleRequestError(requestError);
    } finally {
      setDeletingId(null);
    }
  };

  const visibleReadings = readings;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14 text-left">
        <div className="mb-8">
          <p className="text-sm font-semibold text-blue-600 mb-2">YOUR HEALTH JOURNAL</p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            Glucose readings
          </h1>
          <p className="text-slate-500 mt-3">
            Add and manage your daily blood glucose measurements.
          </p>
        </div>

        <section className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 sm:p-7 mb-8">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {editingId ? "Edit reading" : "Add a reading"}
              </h2>
              <p className="text-sm text-slate-500 mt-1">One reading per time slot, up to four each day.</p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-sm font-semibold text-slate-600 hover:text-blue-600"
              >
                Cancel edit
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="reading_date" className="block text-sm font-medium text-slate-700 mb-2">
                Date
              </label>
              <input
                id="reading_date"
                name="reading_date"
                type="date"
                value={formData.reading_date}
                onChange={handleChange}
                className="w-full px-3 py-3 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label htmlFor="time_slot" className="block text-sm font-medium text-slate-700 mb-2">
                Time slot
              </label>
              <select
                id="time_slot"
                name="time_slot"
                value={formData.time_slot}
                onChange={handleChange}
                className="w-full px-3 py-3 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>{slot}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="value" className="block text-sm font-medium text-slate-700 mb-2">
                Glucose value (mg/dL)
              </label>
              <input
                id="value"
                name="value"
                type="number"
                step="any"
                value={formData.value}
                onChange={handleChange}
                placeholder="e.g. 110"
                className="w-full px-3 py-3 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={saving}
                className="w-full px-5 py-3 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-60 transition"
              >
                {saving ? "Saving..." : editingId ? "Save changes" : "Add reading"}
              </button>
            </div>
          </form>

          {errorMessage && (
            <p role="alert" className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              {errorMessage}
            </p>
          )}
          {successMessage && (
            <p role="status" className="mt-5 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">
              {successMessage}
            </p>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 p-5 sm:p-7 border-b border-slate-100">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Your readings</h2>
              <p className="text-sm text-slate-500 mt-1">
                {pagination.totalRecords} {pagination.totalRecords === 1 ? "reading" : "readings"}
              </p>
            </div>
            <div className="flex items-end gap-3">
              <div>
                <label htmlFor="date_filter" className="block text-xs font-medium text-slate-600 mb-1">
                  Filter by date
                </label>
                <input
                  id="date_filter"
                  type="date"
                  value={dateFilter}
                  onChange={(event) => {
                    setDateFilter(event.target.value);
                    setPage(1);
                  }}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter("")}
                  className="py-2 text-sm font-semibold text-blue-600 hover:text-blue-700"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <p className="p-8 text-center text-slate-500">Loading your readings...</p>
          ) : visibleReadings.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-slate-700 font-semibold">
                {dateFilter ? "No readings for this date." : "No readings yet."}
              </p>
              <p className="text-sm text-slate-500 mt-2">
                {dateFilter ? "Choose another date or clear the filter." : "Add your first reading using the form above."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th scope="col" className="px-6 py-4 font-semibold">Date</th>
                    <th scope="col" className="px-6 py-4 font-semibold">Time slot</th>
                    <th scope="col" className="px-6 py-4 font-semibold">Glucose value</th>
                    <th scope="col" className="px-6 py-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleReadings.map((reading) => (
                    <tr key={reading.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-700">
                        {formatDate(reading.reading_date)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-700">
                        {reading.time_slot}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="font-semibold text-slate-900">{reading.value}</span>
                        <span className="text-sm text-slate-500"> mg/dL</span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <button
                          type="button"
                          onClick={() => beginEditing(reading)}
                          className="text-sm font-semibold text-blue-600 hover:text-blue-800 mr-4"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(reading)}
                          disabled={deletingId !== null}
                          className="text-sm font-semibold text-red-600 hover:text-red-800 disabled:opacity-50"
                        >
                          {String(deletingId) === String(reading.id) ? "Deleting..." : "Delete"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 border-t border-slate-100 px-5 py-4 sm:px-7">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={loading || page <= 1}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Previous
            </button>
            <p className="text-sm text-slate-600" aria-live="polite">
              Page {page} of {Math.max(pagination.totalPages, 1)}
            </p>
            <button
              type="button"
              onClick={() => setPage((current) => current + 1)}
              disabled={loading || page >= pagination.totalPages}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default Dashboard;
