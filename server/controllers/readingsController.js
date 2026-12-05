const pool = require("../config/db");
const {
    validateReading,
    validateDailyReading,
    isFutureDate,
    getTimezoneOffset,
    duplicateMessage,
} = require("../validators/readingsValidator");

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
    try {
        const result = await pool.query(
            `SELECT id, reading_date::text AS reading_date, time_slot, value, created_at, updated_at
             FROM readings
             WHERE user_id = $1
             ORDER BY reading_date DESC,
               CASE time_slot
                 WHEN 'Morning (fasting)' THEN 1
                 WHEN 'After breakfast' THEN 2
                 WHEN 'After lunch' THEN 3
                 WHEN 'After dinner' THEN 4
               END ASC`,
            [req.user.id]
        );

        return res.status(200).json({ readings: result.rows });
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
