import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/nav";
import Footer from "../components/footer";
import { api } from "../services/api";
import { formatDate, getLocalDate } from "../constants/readings";

const ReportCard = ({ title, report, showReadings = false }) => {
  const metrics = [
    ["Highest", report.highest],
    ["Lowest", report.lowest],
    ["Average", report.average === null ? null : Number(report.average).toFixed(1)],
    ["Readings", report.count],
  ];

  return (
    <section className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 sm:p-7">
      <div className="mb-5">
        <h2 className="text-xl font-bold text-slate-900">{title}</h2>
        <p className="text-sm text-slate-500 mt-1">
          {formatDate(report.date_from)} – {formatDate(report.date_to)}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {metrics.map(([label, value]) => (
          <div key={label} className="rounded-xl bg-slate-50 p-4">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {value === null ? "—" : value}
              {label !== "Readings" && value !== null && (
                <span className="ml-1 text-xs font-medium text-slate-500">mg/dL</span>
              )}
            </p>
          </div>
        ))}
      </div>

      {report.count === 0 && (
        <p className="mt-5 text-sm text-slate-500">No readings recorded in this period.</p>
      )}

      {showReadings && (
        <div className="mt-6">
          <h3 className="font-semibold text-slate-800 mb-3">Daily readings</h3>
          {report.readings.length === 0 ? (
            <p className="text-sm text-slate-500">No readings for this date.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {report.readings.map((reading) => (
                <li key={reading.id} className="flex items-center justify-between gap-4 py-3">
                  <span className="text-sm text-slate-600">{reading.time_slot}</span>
                  <span className="text-sm font-semibold text-slate-900">
                    {reading.value} mg/dL
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
};

const Reports = () => {
  const navigate = useNavigate();
  const [date, setDate] = useState(getLocalDate);
  const [reports, setReports] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      navigate("/login", { replace: true });
      return undefined;
    }

    if (!date) {
      setReports(null);
      setLoading(false);
      setErrorMessage("Please select a report date.");
      return undefined;
    }

    let active = true;
    setLoading(true);
    setReports(null);
    setErrorMessage("");

    Promise.all([
      api.getDailyReport(date),
      api.getMonthToDateReport(date),
      api.getMonthlyReport(date),
    ])
      .then(([daily, monthToDate, monthly]) => {
        if (active) {
          setReports({
            daily: daily.report,
            monthToDate: monthToDate.report,
            monthly: monthly.report,
          });
        }
      })
      .catch((error) => {
        if (!active) {
          return;
        }

        setErrorMessage(error.message);
        if (error.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          navigate("/login", { replace: true });
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [date, navigate]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14 text-left">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-5 mb-8">
          <div>
            <p className="text-sm font-semibold text-blue-600 mb-2">YOUR HEALTH JOURNAL</p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Reports
            </h1>
            <p className="text-slate-500 mt-3">
              Review your glucose readings by day and month.
            </p>
          </div>
          <div>
            <label htmlFor="report_date" className="block text-sm font-medium text-slate-700 mb-2">
              Report date
            </label>
            <input
              id="report_date"
              type="date"
              value={date}
              max={getLocalDate()}
              onChange={(event) => setDate(event.target.value)}
              className="px-3 py-3 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {errorMessage && (
          <p role="alert" className="mb-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMessage}
          </p>
        )}

        {loading ? (
          <p className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-slate-500">
            Loading reports...
          </p>
        ) : reports ? (
          <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
            <ReportCard title="Daily Report" report={reports.daily} showReadings />
            <ReportCard title="Month-to-date Report" report={reports.monthToDate} />
            <ReportCard title="Previous Month Report" report={reports.monthly} />
          </div>
        ) : null}
      </main>
      <Footer />
    </div>
  );
};

export default Reports;
