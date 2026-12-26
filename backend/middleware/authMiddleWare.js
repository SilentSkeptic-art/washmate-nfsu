const supabase = require("../supabaseClient");

async function authenticateStudent(req, res, next) {

    try {

        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                message: "Access token required"
            });
        }

        const token = authHeader.split(" ")[1];

        if (!token) {
            return res.status(401).json({
                message: "Invalid access token"
            });
        }

        const { data, error } = await supabase.auth.getUser(token);

        if (error || !data.user) {
            return res.status(401).json({
                message: "Unauthorized: Invalid or expired token"
            });
        }

        req.user = data.user;
        req.accessToken = token;

        next();

    } catch (error) {

        console.error("Authentication error:", error.message);

        res.status(500).json({
            message: "Authentication failed"
        });

    }

}

module.exports = authenticateStudent;