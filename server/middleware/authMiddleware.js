const jwt = require("jsonwebtoken");

const authenticateToken = (req, res, next) => {
    const authorization = req.headers.authorization;
    const [scheme, token] = authorization ? authorization.split(" ") : [];

    if (scheme !== "Bearer" || !token) {
        return res.status(401).json({ message: "Authentication required" });
    }

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        const userId = payload.userId || payload.id;

        if (!userId) {
            return res.status(401).json({ message: "Invalid authentication token" });
        }

        req.user = { id: userId };
        return next();
    } catch (error) {
        return res.status(401).json({ message: "Invalid or expired authentication token" });
    }
};

module.exports = authenticateToken;
