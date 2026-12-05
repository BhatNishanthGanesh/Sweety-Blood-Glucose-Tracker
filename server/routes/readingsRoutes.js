const express = require("express");
const authenticateToken = require("../middleware/authMiddleware");
const {
    listReadings,
    getReading,
    addReading,
    updateReading,
    deleteReading,
} = require("../controllers/readingsController");

const router = express.Router();

router.use(authenticateToken);
router.post("/", addReading);
router.get("/", listReadings);
router.get("/:id", getReading);
router.put("/:id", updateReading);
router.delete("/:id", deleteReading);

module.exports = router;
