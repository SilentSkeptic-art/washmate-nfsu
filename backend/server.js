const authenticateStudent = require("./middleware/authMiddleWare");


const express = require("express");
const cors = require("cors");
const supabase = require("./supabaseClient");

const app = express();

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;

// Home route
app.get("/", (req, res) => {
    res.json({
        message: "Welcome to WashMate NFSU!",
        status: "Backend running"
    });
});

// Get all hostels
app.get("/api/hostels", async (req, res) => {

    const { data, error } = await supabase
        .from("hostels")
        .select("*")
        .order("id");

    if (error) {
        return res.status(500).json({
            message: "Error fetching hostels",
            error: error.message
        });
    }

    res.json(data);
});

// Get machines belonging to a hostel
app.get("/api/hostels/:hostelId/machines", async (req, res) => {

    const hostelId = Number(req.params.hostelId);

    if (!Number.isInteger(hostelId) || hostelId < 1) {
        return res.status(400).json({
            message: "Invalid hostel ID"
        });
    }

    const { data: hostel, error: hostelError } = await supabase
        .from("hostels")
        .select("id, name")
        .eq("id", hostelId)
        .maybeSingle();

    if (hostelError) {
        return res.status(500).json({
            message: "Error fetching hostel"
        });
    }

    if (!hostel) {
        return res.status(404).json({
            message: "Hostel not found"
        });
    }

    const { data: machines, error: machinesError } = await supabase
        .from("machines")
        .select("*")
        .eq("hostel_id", hostelId)
        .order("machine_number");

    if (machinesError) {
        return res.status(500).json({
            message: "Error fetching machines"
        });
    }

    res.json({
        hostel: hostel.name,
        machines: machines
    });
});

// Student registration API

app.post("/api/register", async (req, res) => {

    try {

        const {
            fullName,
            studentId,
            email,
            phone,
            hostelId,
            password
        } = req.body;

        // Check required fields

        if (
            !fullName ||
            !studentId ||
            !email ||
            !phone ||
            !hostelId ||
            !password
        ) {
            return res.status(400).json({
                message: "All fields are required"
            });
        }

        if (
            typeof password !== "string" ||
            password.length < 12
        ) {
            return res.status(400).json({
                message: "Password must contain at least 12 characters"
            });
        }

        const hostelNumber = Number(hostelId);

        if (!Number.isInteger(hostelNumber)) {
            return res.status(400).json({
                message: "Invalid hostel"
            });
        }

        // Check whether hostel exists

        const { data: hostel, error: hostelError } =
            await supabase
                .from("hostels")
                .select("id")
                .eq("id", hostelNumber)
                .maybeSingle();

        if (hostelError) {
            return res.status(500).json({
                message: "Unable to check hostel"
            });
        }

        if (!hostel) {
            return res.status(400).json({
                message: "Hostel does not exist"
            });
        }

        // Register student with Supabase Auth

        const { data, error } =
            await supabase.auth.signUp({

                email: email,

                password: password,

                options: {
                    data: {
                        full_name: fullName,
                        student_id: studentId,
                        phone: phone,
                        requested_hostel_id: hostelNumber
                    }
                }

            });

        if (error) {
            return res.status(400).json({
                message: error.message
            });
        }

        res.status(201).json({
            message:
                "Registration request received. Check your email for verification.",
            userId: data.user?.id
        });

    } catch (error) {

        console.error("Registration error:", error.message);

        res.status(500).json({
            message: "Registration failed"
        });

    }

});

app.post("/api/resend-verification", async (req, res) => {

    const { email } = req.body;

    if (!email || typeof email !== "string") {
        return res.status(400).json({
            message: "Valid email is required"
        });
    }

    const { error } = await supabase.auth.resend({
        type: "signup",
        email: email
    });

    if (error) {
        return res.status(400).json({
            message: error.message
        });
    }

    res.json({
        message: "If confirmation is pending, a verification email has been requested."
    });

});

// Student Login API

app.post("/api/login", async (req, res) => {

    try {

        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        const { createClient } =
            require("@supabase/supabase-js");

        // Separate client for this login request
        const authClient = createClient(
            process.env.SUPABASE_URL,
            process.env.SUPABASE_PUBLISHABLE_KEY,
            {
                auth: {
                    persistSession: false,
                    autoRefreshToken: false
                }
            }
        );

        const { data, error } =
            await authClient.auth.signInWithPassword({
                email,
                password
            });

        if (error) {
            return res.status(401).json({
                message: "Invalid credentials or unverified email"
            });
        }

        res.json({
            message: "Login successful",
            userId: data.user.id,
            accessToken: data.session.access_token,
            refreshToken: data.session.refresh_token
        });

    } catch (error) {

        console.error("Login error:", error.message);

        res.status(500).json({
            message: "Login failed"
        });

    }

});

// Get logged-in student's profile

app.get("/api/me", authenticateStudent, async (req, res) => {

    try {

        const { createClient } = require("@supabase/supabase-js");

        // Create a database client using the student's token
        const userClient = createClient(
            process.env.SUPABASE_URL,
            process.env.SUPABASE_PUBLISHABLE_KEY,
            {
                global: {
                    headers: {
                        Authorization: `Bearer ${req.accessToken}`
                    }
                },
                auth: {
                    persistSession: false,
                    autoRefreshToken: false
                }
            }
        );

        const { data: student, error } = await userClient
            .from("students")
            .select(
                "student_id, full_name, phone, hostel_id, requested_hostel_id, is_verified"
            )
            .eq("id", req.user.id)
            .maybeSingle();

        if (error) {
            return res.status(500).json({
                message: "Failed to fetch student profile"
            });
        }

        if (!student) {
            return res.status(404).json({
                message: "Student profile not found"
            });
        }

        res.json({
            studentId: student.student_id,
            fullName: student.full_name,
            phone: student.phone,
            hostelId: student.hostel_id,
            requestedHostelId: student.requested_hostel_id,
            isVerified: student.is_verified
        });

    } catch (error) {

        console.error("Profile error:", error.message);

        res.status(500).json({
            message: "Failed to load profile"
        });

    }

});

// Get machines belonging to the logged-in student's hostel

app.get("/api/my-machines", authenticateStudent, async (req, res) => {

    try {

        const { createClient } = require("@supabase/supabase-js");

        const userClient = createClient(
            process.env.SUPABASE_URL,
            process.env.SUPABASE_PUBLISHABLE_KEY,
            {
                global: {
                    headers: {
                        Authorization: `Bearer ${req.accessToken}`
                    }
                },
                auth: {
                    persistSession: false,
                    autoRefreshToken: false
                }
            }
        );

        // Retrieve student's verified hostel

        const { data: student, error: studentError } =
            await userClient
                .from("students")
                .select("hostel_id, is_verified")
                .eq("id", req.user.id)
                .maybeSingle();

        if (studentError) {
            return res.status(500).json({
                message: "Failed to retrieve student"
            });
        }

        if (!student) {
            return res.status(404).json({
                message: "Student profile not found"
            });
        }

        // Block unverified students

        if (!student.is_verified || student.hostel_id === null) {
            return res.status(403).json({
                message: "Your hostel assignment is not verified yet"
            });
        }

        // Fetch machines belonging to the verified hostel

        const { data: machines, error: machinesError } =
            await userClient
                .from("machines")
                .select("id, hostel_id, machine_number")
                .eq("hostel_id", student.hostel_id)
                .order("machine_number");

        if (machinesError) {
            return res.status(500).json({
                message: "Failed to retrieve machines"
            });
        }

        res.json({
            hostelId: student.hostel_id,
            machines: machines
        });

    } catch (error) {

        console.error("Machine access error:", error.message);

        res.status(500).json({
            message: "Failed to load machines"
        });

    }

});

// Book a washing machine (M1, M2, or both simultaneously)
app.post("/api/book-machine", authenticateStudent, async (req, res) => {
    try {
        const { machineId, bucketColour, durationMinutes } = req.body;

        const parsedMachineId = Number(machineId);
        const parsedDuration = Number(durationMinutes);

        if (!Number.isInteger(parsedMachineId) || parsedMachineId < 1) {
            return res.status(400).json({ message: "Valid machineId is required" });
        }

        if (typeof bucketColour !== "string" || !bucketColour.trim()) {
            return res.status(400).json({ message: "Bucket colour is required" });
        }

        if (!Number.isInteger(parsedDuration) || parsedDuration < 1 || parsedDuration > 180) {
            return res.status(400).json({
                message: "durationMinutes must be a whole number between 1 and 180"
            });
        }

        const { createClient } = require("@supabase/supabase-js");
        const userClient = createClient(
            process.env.SUPABASE_URL,
            process.env.SUPABASE_PUBLISHABLE_KEY,
            {
                global: {
                    headers: {
                        Authorization: `Bearer ${req.accessToken}`
                    }
                },
                auth: {
                    persistSession: false,
                    autoRefreshToken: false
                }
            }
        );

        const { data: session, error } = await userClient.rpc("book_washing_machine", {
            p_machine_id: parsedMachineId,
            p_bucket_colour: bucketColour.trim(),
            p_duration_minutes: parsedDuration
        });

        if (error) {
            if (error.code === "23505") {
                return res.status(409).json({
                    message: "This machine is already occupied or has uncollected clothes"
                });
            }
            if (error.code === "42501") {
                return res.status(403).json({ message: error.message });
            }
            if (error.code === "P0002") {
                return res.status(404).json({ message: error.message });
            }
            if (error.code === "22023") {
                return res.status(400).json({ message: error.message });
            }

            return res.status(500).json({
                message: "Failed to book washing machine",
                error: error.message
            });
        }

        res.status(201).json({
            message: "Washing machine booked successfully!",
            session: {
                id: session.id,
                machineId: session.machine_id,
                bucketColour: session.bucket_colour,
                startTime: session.start_time,
                finishTime: session.finish_time,
                collectedAt: session.collected_at
            }
        });

    } catch (error) {
        console.error("Booking error:", error.message);
        res.status(500).json({ message: "Booking failed" });
    }
});

// Get live status of M1 and M2 in the logged-in student's hostel
app.get("/api/machine-status", authenticateStudent, async (req, res) => {
    try {
        const { createClient } = require("@supabase/supabase-js");
        const userClient = createClient(
            process.env.SUPABASE_URL,
            process.env.SUPABASE_PUBLISHABLE_KEY,
            {
                global: {
                    headers: {
                        Authorization: `Bearer ${req.accessToken}`
                    }
                },
                auth: {
                    persistSession: false,
                    autoRefreshToken: false
                }
            }
        );

        const { data, error } = await userClient.rpc("get_my_hostel_machine_status");

        if (error) {
            if (error.code === "42501") {
                return res.status(403).json({ message: error.message });
            }
            if (error.code === "P0002") {
                return res.status(404).json({ message: error.message });
            }
            return res.status(500).json({
                message: "Failed to fetch machine status",
                error: error.message
            });
        }

        const machines = (data || []).map((row) => ({
            machineId: row.machine_id,
            machineNumber: row.machine_number,
            status: row.status, // "EMPTY", "WORKING", or "FINISHED"
            session: row.session_id
                ? {
                      id: row.session_id,
                      isMine: row.is_mine,
                      studentName: row.student_name,
                      studentPhone: row.student_phone,
                      bucketColour: row.bucket_colour,
                      startTime: row.start_time,
                      finishTime: row.finish_time,
                      remainingSeconds: row.remaining_seconds
                  }
                : null
        }));

        res.json({
            checkedAt: new Date().toISOString(),
            machines
        });

    } catch (error) {
        console.error("Machine status error:", error.message);
        res.status(500).json({ message: "Failed to load machine status" });
    }
});

// Mark a washing machine as empty (after collecting clothes)
app.post("/api/collect-clothes", authenticateStudent, async (req, res) => {
    try {
        const { machineId } = req.body;
        const parsedMachineId = Number(machineId);

        if (!Number.isInteger(parsedMachineId) || parsedMachineId < 1) {
            return res.status(400).json({ message: "Valid machineId is required" });
        }

        const { createClient } = require("@supabase/supabase-js");
        const userClient = createClient(
            process.env.SUPABASE_URL,
            process.env.SUPABASE_PUBLISHABLE_KEY,
            {
                global: {
                    headers: {
                        Authorization: `Bearer ${req.accessToken}`
                    }
                },
                auth: {
                    persistSession: false,
                    autoRefreshToken: false
                }
            }
        );

        const { data: session, error } = await userClient.rpc("mark_machine_empty", {
            p_machine_id: parsedMachineId
        });

        if (error) {
            if (error.code === "42501") {
                return res.status(403).json({ message: error.message });
            }
            if (error.code === "P0002") {
                return res.status(404).json({ message: error.message });
            }
            return res.status(500).json({
                message: "Failed to mark machine as empty",
                error: error.message
            });
        }

        res.json({
            message: "Machine marked as empty! Thank you.",
            session: {
                id: session.id,
                machineId: session.machine_id,
                collectedAt: session.collected_at
            }
        });

    } catch (error) {
        console.error("Collect clothes error:", error.message);
        res.status(500).json({ message: "Failed to update machine" });
    }
});

// Start server
app.listen(PORT, () => {
    console.log(`WashWise server running on port ${PORT}`);
});

