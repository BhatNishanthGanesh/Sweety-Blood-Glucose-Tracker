const pool = require("../config/db");
const {
    validateReading,
    validateDailyReading,
    isValidDate,
    isFutureDate,
    getTimezoneOffset,
    duplicateMessage,
} = require("../validators/readingsValidator");

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

const parsePositiveInteger = (value, fallback) => {
    if (value === undefined) {
        return fallback;
    }

    if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
        return null;
    }

    const parsedValue = Number(value);
    return Number.isSafeInteger(parsedValue) ? parsedValue : null;
};

const lockReadingDates = async (client, userId, dates) => {
    const uniqueDates = [...new Set(dates)].sort();

    for (const date of uniqueDates) {
        await client.query(
            "SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))",
            [String(userId), date]
        );
    }
};

const listReadings = async (req, res) => {
    const page = parsePositiveInteger(req.query.page, DEFAULT_PAGE);
    const limit = parsePositiveInteger(req.query.limit, DEFAULT_LIMIT);
    const date = req.query.date;

    if (page === null) {
        return res.status(400).json({ message: "Page must be a positive integer." });
    }
    if (limit === null) {
        return res.status(400).json({ message: "Limit must be a positive integer." });
    }
    if (limit > MAX_LIMIT) {
        return res.status(400).json({ message: `Limit cannot exceed ${MAX_LIMIT}.` });
    }
    if (date !== undefined && (typeof date !== "string" || !isValidDate(date))) {
        return res.status(400).json({ message: "Date must be a valid YYYY-MM-DD date." });
    }

    const offset = (page - 1) * limit;
    if (!Number.isSafeInteger(offset)) {
        return res.status(400).json({ message: "Page is too large." });
    }

    try {
        const filter = date === undefined
            ? "user_id = $1"
            : "user_id = $1 AND reading_date = $2";
        const filterParameters = date === undefined
            ? [req.user.id]
            : [req.user.id, date];
        const [countResult, readingsResult] = await Promise.all([
            pool.query(
                `SELECT COUNT(*)::text AS total_records
                 FROM readings
                 WHERE ${filter}`,
                filterParameters
            ),
            pool.query(
                `SELECT id, reading_date::text AS reading_date, time_slot, value, created_at, updated_at
                 FROM readings
                 WHERE ${filter}
                 ORDER BY reading_date DESC,
                   CASE time_slot
                     WHEN 'Morning (fasting)' THEN 1
                     WHEN 'After breakfast' THEN 2
                     WHEN 'After lunch' THEN 3
                     WHEN 'After dinner' THEN 4
                   END ASC,
                   id DESC
                 LIMIT $${filterParameters.length + 1}
                 OFFSET $${filterParameters.length + 2}`,
                [...filterParameters, limit, offset]
            ),
        ]);
        const totalRecords = Number(countResult.rows[0].total_records);
        const totalPages = Math.ceil(totalRecords / limit);

        return res.status(200).json({
            readings: readingsResult.rows,
            pagination: {
                currentPage: page,
                limit,
                totalRecords,
                totalPages,
                hasNextPage: page < totalPages,
                hasPreviousPage: page > 1,
            },
        });
    } catch (error) {
        console.error("List readings error:", error);
        return res.status(500).json({ message: "Unable to load readings" });
    }
};

const getReading = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, reading_date::text AS reading_date, time_slot, value, created_at, updated_at
             FROM readings
             WHERE id = $1 AND user_id = $2`,
            [req.params.id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Reading not found" });
        }

        return res.status(200).json({ reading: result.rows[0] });
    } catch (error) {
        if (error.code === "22P02") {
            return res.status(404).json({ message: "Reading not found" });
        }

        console.error("Get reading error:", error);
        return res.status(500).json({ message: "Unable to load reading" });
    }
};

const addReading = async (req, res) => {
    const body = req.body || {};
    const validationError = validateReading(body);
    if (validationError) {
        return res.status(400).json({ message: validationError });
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        if (await isFutureDate(client, body.reading_date, getTimezoneOffset(req))) {
            await client.query("ROLLBACK");
            return res.status(400).json({ message: "Date cannot be in the future." });
        }

        await lockReadingDates(client, req.user.id, [body.reading_date]);

        const dailyValidationError = await validateDailyReading(
            client,
            req.user.id,
            body.reading_date,
            body.time_slot
        );
        if (dailyValidationError) {
            await client.query("ROLLBACK");
            return res.status(409).json({ message: dailyValidationError });
        }

        const result = await client.query(
            `INSERT INTO readings (user_id, reading_date, time_slot, value)
             VALUES ($1, $2, $3, $4)
             RETURNING id, reading_date::text AS reading_date, time_slot, value, created_at, updated_at`,
            [req.user.id, body.reading_date, body.time_slot, Number(body.value)]
        );

        await client.query("COMMIT");
        return res.status(201).json({
            message: "Reading added successfully",
            reading: result.rows[0],
        });
    } catch (error) {
        await client.query("ROLLBACK");

        if (error.code === "23505") {
            return res.status(409).json({
                message: duplicateMessage(body.time_slot),
            });
        }

        console.error("Add reading error:", error);
        return res.status(500).json({ message: "Unable to add reading" });
    } finally {
        client.release();
    }
};

const updateReading = async (req, res) => {
    const body = req.body || {};
    const validationError = validateReading(body);
    if (validationError) {
        return res.status(400).json({ message: validationError });
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const currentResult = await client.query(
            `SELECT id, reading_date::text AS reading_date
             FROM readings
             WHERE id = $1 AND user_id = $2
             FOR UPDATE`,
            [req.params.id, req.user.id]
        );

        if (currentResult.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({ message: "Reading not found" });
        }

        if (await isFutureDate(client, body.reading_date, getTimezoneOffset(req))) {
            await client.query("ROLLBACK");
            return res.status(400).json({ message: "Date cannot be in the future." });
        }

        await lockReadingDates(client, req.user.id, [
            currentResult.rows[0].reading_date,
            body.reading_date,
        ]);

        const dailyValidationError = await validateDailyReading(
            client,
            req.user.id,
            body.reading_date,
            body.time_slot,
            req.params.id
        );
        if (dailyValidationError) {
            await client.query("ROLLBACK");
            return res.status(409).json({ message: dailyValidationError });
        }

        const result = await client.query(
            `UPDATE readings
             SET reading_date = $1, time_slot = $2, value = $3, updated_at = CURRENT_TIMESTAMP
             WHERE id = $4 AND user_id = $5
             RETURNING id, reading_date::text AS reading_date, time_slot, value, created_at, updated_at`,
            [body.reading_date, body.time_slot, Number(body.value), req.params.id, req.user.id]
        );

        await client.query("COMMIT");
        return res.status(200).json({
            message: "Reading updated successfully",
            reading: result.rows[0],
        });
    } catch (error) {
        await client.query("ROLLBACK");

        if (error.code === "23505") {
            return res.status(409).json({
                message: duplicateMessage(body.time_slot),
            });
        }

        if (error.code === "22P02") {
            return res.status(404).json({ message: "Reading not found" });
        }

        console.error("Update reading error:", error);
        return res.status(500).json({ message: "Unable to update reading" });
    } finally {
        client.release();
    }
};

const deleteReading = async (req, res) => {
    try {
        const result = await pool.query(
            "DELETE FROM readings WHERE id = $1 AND user_id = $2 RETURNING id",
            [req.params.id, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Reading not found" });
        }

        return res.status(200).json({ message: "Reading deleted successfully" });
    } catch (error) {
        if (error.code === "22P02") {
            return res.status(404).json({ message: "Reading not found" });
        }

        console.error("Delete reading error:", error);
        return res.status(500).json({ message: "Unable to delete reading" });
    }
};

module.exports = { listReadings, getReading, addReading, updateReading, deleteReading };
