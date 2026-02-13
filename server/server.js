const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require('google-auth-library');

const app = express();
app.use(express.json());
app.use(cors());

const PORT = 4000;
const SECRET = "jwtsecret";
const GOOGLE_CLIENT_ID = "774896465737-lbrorknriodn9q0iu6te2vjjjhgct5cn.apps.googleusercontent.com";
const client = new OAuth2Client(GOOGLE_CLIENT_ID);

mongoose.connect("mongodb://127.0.0.1:27017/rbadb")
  .then(() => console.log("MongoDB Connected"))
  .catch((err) => console.log("MongoDB Connection Error:", err));

const User = mongoose.model("User", new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  password: String,
  role: { type: String, default: "pending" }
}));


// --- Middleware ---
const verifyToken = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ message: "No token provided" });
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch (err) {
    res.status(401).json({ message: "Invalid token" });
  }
};

// --- Routes ---

// The POST request the frontend calls after role selection
app.post("/google-auth", async (req, res) => {
  const { idToken, roleSelection } = req.body;
  
  if (!idToken) return res.status(400).json({ message: "Missing idToken" });

  try {
    // 1. Verify Google Token
    const ticket = await client.verifyIdToken({
      idToken,
      audience: GOOGLE_CLIENT_ID
    });
    const { email, name } = ticket.getPayload();

    // 2. Find or Create User
    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({ name, email, role: roleSelection });
    } else {
      user.role = roleSelection; // Update role based on selection
      await user.save();
    }

    // 3. Issue OUR Server Token
    const serverToken = jwt.sign({ id: user._id, role: user.role }, SECRET, { expiresIn: "1h" });
    
    res.json({ token: serverToken, user });
  } catch (error) {
    console.error("Auth Error:", error);
    res.status(400).json({ message: "Token verification failed" });
  }
});

app.get("/profile", verifyToken, async (req, res) => {
  const user = await User.findById(req.user.id);
  res.json(user);
});

app.get("/users", verifyToken, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).send("Forbidden");
  const users = await User.find();
  res.json(users);
});

app.put("/update/:id", verifyToken, async (req, res) => {
  const updated = await User.findByIdAndUpdate(req.params.id, req.body, { new: true });
  res.json(updated);
});


// REGISTER
app.post("/register", async (req, res) => {
  const { name, email, password } = req.body;

  try {
    const existingUser = await User.findOne({ email });
    if (existingUser)
      return res.status(400).json({ message: "User already exists" });

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await User.create({
      name,
      email,
      password: hashedPassword,
      role: "pending"
    });

    res.json({
      message: "Registered successfully",
      userId: newUser._id
    });

  } catch (err) {
    res.status(500).json({ message: "Registration failed" });
  }
});

app.post("/select-role", async (req, res) => {
  const { userId, role } = req.body;

  try {
    const user = await User.findByIdAndUpdate(
      userId,
      { role },
      { new: true }
    );

    const token = jwt.sign(
      { id: user._id, role: user.role },
      SECRET,
      { expiresIn: "1h" }
    );

    res.json({ token, user });

  } catch (err) {
    res.status(500).json({ message: "Role update failed" });
  }
});


// LOGIN
app.post("/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email });
    if (!user)
      return res.status(400).json({ message: "User not found" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch)
      return res.status(400).json({ message: "Invalid credentials" });

    const token = jwt.sign(
      { id: user._id, role: user.role },
      SECRET,
      { expiresIn: "1h" }
    );

    res.json({ token, user });
  } catch (err) {
    res.status(500).json({ message: "Login failed" });
  }
});


app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));