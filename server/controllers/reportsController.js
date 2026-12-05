const pool = require("../config/db");
const { isValidDate, isFutureDate, getTimezoneOffset } = require("../validators/readingsValidator");

const getDailyReport = async (req, res) => {
    const date = req.query.date;
    if (!isValidDate(date)) {
        return res.status(400).json({
            message: date ? "Please enter a valid report date." : "Please select a report date.",
        });
    }

    try {
        if (await isFutureDate(pool, date, getTimezoneOffset(req))) {
            return res.status(400).json({ message: "Date cannot be in the future." });
        }

        const result = await pool.query(
            `SELECT
                $2::date::text AS date_from,
                $2::date::text AS date_to,
                COUNT(*)::int AS count,
                MAX(value) AS highest,
                MIN(value) AS lowest,
                ROUND(AVG(value)::numeric, 1) AS average,
                COALESCE(
                    json_agg(
                        json_build_object(
                            'id', id::text,
                            'reading_date', reading_date::text,
                            'time_slot', time_slot,
                            'value', value
                        )
                        ORDER BY CASE time_slot
                            WHEN 'Morning (fasting)' THEN 1
                            WHEN 'After breakfast' THEN 2
                            WHEN 'After lunch' THEN 3
                            WHEN 'After dinner' THEN 4
                        END
                    ),
                    '[]'::json
                ) AS readings
             FROM readings
             WHERE user_id = $1 AND reading_date = $2::date`,
            [req.user.id, date]
        );

        return res.status(200).json({ report: result.rows[0] });
    } catch (error) {
        console.error("Daily report error:", error);
        return res.status(500).json({ message: "Unable to load daily report" });
    }
};

const getRangeReport = async (req, res, startExpression, endExpression) => {
    const date = req.query.date;
    if (!isValidDate(date)) {
        return res.status(400).json({
            message: date ? "Please enter a valid report date." : "Please select a report date.",
        });
    }

    try {
        if (await isFutureDate(pool, date, getTimezoneOffset(req))) {
            return res.status(400).json({ message: "Date cannot be in the future." });
        }

        const result = await pool.query(
            `WITH bounds AS (
                SELECT ${startExpression} AS date_from, ${endExpression} AS date_to
             )
             SELECT
                bounds.date_from::text AS date_from,
                bounds.date_to::text AS date_to,
                COUNT(readings.id)::int AS count,
                MAX(readings.value) AS highest,
                MIN(readings.value) AS lowest,
                ROUND(AVG(readings.value)::numeric, 1) AS average
             FROM bounds
             LEFT JOIN readings
                ON readings.user_id = $1
                AND readings.reading_date BETWEEN bounds.date_from AND bounds.date_to
             GROUP BY bounds.date_from, bounds.date_to`,
            [req.user.id, date]
        );

        return res.status(200).json({ report: result.rows[0] });
    } catch (error) {
        console.error("Range report error:", error);
        return res.status(500).json({ message: "Unable to load report" });
    }
};

const getMonthToDateReport = (req, res) =>
    getRangeReport(
        req,
        res,
        "date_trunc('month', $2::date)::date",
        "$2::date"
    );

const getMonthlyReport = (req, res) =>
    getRangeReport(
        req,
        res,
        "(date_trunc('month', $2::date)::date - INTERVAL '1 month')::date",
        "(date_trunc('month', $2::date)::date - 1)"
    );

module.exports = { getDailyReport, getMonthToDateReport, getMonthlyReport };
