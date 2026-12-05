
import { Link } from "react-router-dom";
import { features, sampleReadings } from "../constants/home";
import Navbar from "../components/nav";
import Footer from "../components/footer"

const Home = () => {

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">

      <Navbar />

      <main className="max-w-7xl mx-auto ">

        <section className="grid lg:grid-cols-2 gap-12 items-center py-10">
          <div>
            <div className="inline-flex items-center gap-2 bg-blue-50 text-blue-700 px-4 py-2 rounded-full text-sm font-medium mb-6">
              <span className="w-2 h-2 rounded-full bg-blue-500"></span>
              Your personal glucose companion
            </div>

            <h1 className="text-5xl sm:text-6xl font-bold leading-tight tracking-tight text-slate-900">
              Take control of
              <span className="text-blue-600"> your health.</span>
            </h1>

            <p className="text-lg text-slate-500 mt-6 leading-relaxed max-w-xl">
              A simpler way to track your blood glucose levels, understand
              your daily patterns, and stay connected with your health.
              One reading at a time.
            </p>

            <div className="flex flex-wrap gap-4 mt-9">
              <Link
                to="/signup"
                className="px-7 py-3.5 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 shadow-lg shadow-blue-600/20 transition"
              >
                Create free account →
              </Link>

              <Link
                to="/login"
                className="px-7 py-3.5 bg-white border border-slate-200 text-slate-700 rounded-xl font-semibold hover:bg-slate-100 transition"
              >
                I already have an account
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-3 mt-9 text-sm text-slate-400">
              <span className="text-green-500">✓</span>
              Simple tracking
              <span className="text-slate-300">•</span>
              <span className="text-green-500">✓</span>
              Personal reports
              <span className="text-slate-300">•</span>
              <span className="text-green-500">✓</span>
              Secure account
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-5 bg-blue-100 rounded-[2rem] blur-2xl opacity-60"></div>

            <div className="relative bg-white border border-slate-200 rounded-3xl shadow-xl p-6 sm:p-8">
              <div className="flex items-center justify-between mb-8">
                <div>
                  <p className="text-sm text-slate-400">Your overview</p>
                  <h3 className="text-xl font-bold text-slate-900 mt-1">
                    Daily glucose
                  </h3>
                </div>

                <span className="bg-green-50 text-green-700 text-xs font-semibold px-3 py-2 rounded-full">
                  Sample preview
                </span>
              </div>

              <div className="bg-blue-50 rounded-2xl p-6 mb-5">
                <p className="text-sm text-blue-700 font-medium">
                  Average glucose
                </p>

                <div className="flex items-end justify-center gap-2 mt-2">
                  <span className="text-4xl font-bold text-slate-900">
                    112
                  </span>
                  <span className="text-sm text-slate-500 mb-1">
                    mg/dL
                  </span>
                </div>

                <p className="text-xs text-slate-400 mt-2">
                  Illustrative data, not a real reading
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="border border-slate-100 rounded-xl p-4">
                  <p className="text-xs text-slate-400">Highest</p>
                  <p className="text-2xl font-bold text-slate-800 mt-1">
                    135{" "}
                    <span className="text-xs font-normal">mg/dL</span>
                  </p>
                </div>

                <div className="border border-slate-100 rounded-xl p-4">
                  <p className="text-xs text-slate-400">Lowest</p>
                  <p className="text-2xl font-bold text-slate-800 mt-1">
                    95{" "}
                    <span className="text-xs font-normal">mg/dL</span>
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {sampleReadings.map((reading) => (
                  <div
                    key={reading.label}
                    className="flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-slate-100 rounded-lg flex items-center justify-center">
                        {reading.icon}
                      </div>

                      <span className="text-sm font-medium text-slate-600">
                        {reading.label}
                      </span>
                    </div>

                    <span className="text-sm font-semibold text-slate-800">
                      {reading.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="py-16 border-t border-slate-200">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-sm font-semibold text-blue-600 mb-3">
              MADE FOR SIMPLICITY
            </p>

            <h2 className="text-3xl font-bold text-slate-900">
              Everything you need to stay on track
            </h2>

            <p className="text-slate-500 mt-3">
              Keep your daily readings organized and understand your progress
              with simple reports.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 ">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="bg-white border border-slate-200 rounded-2xl p-7 hover:shadow-lg hover:-translate-y-1 transition duration-200"
              >
                <div className="w-12 h-12 mx-auto bg-blue-50 rounded-xl flex items-center justify-center text-2xl mb-5">
                  {feature.icon}
                </div>

                <h3 className="text-lg font-bold text-slate-900">
                  {feature.title}
                </h3>

                <p className="text-sm text-slate-500 mt-3 leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <Footer/>
    </div>
  );
};

export default Home;
