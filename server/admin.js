const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

// Connect to MongoDB
mongoose.connect("mongodb://127.0.0.1:27017/rbadb")
  .then(() => console.log("✅ MongoDB Connected"))
  .catch((err) => {
    console.log("❌ MongoDB Connection Error:", err);
    process.exit(1);
  });

// User Model
const User = mongoose.model(
  "User",
  new mongoose.Schema({
    name: String,
    email: { type: String, unique: true },
    password: String,
    role: { type: String, default: "user" },
    dob: String,
    address: String,
    phone_num: String
  }),
  "users"
);

// Create Admin User Function
async function createAdmin() {
  try {
    console.log("\n🔧 Creating Admin User...\n");

    // Admin details
    const adminData = {
      name: "Admin User",
      email: "admin@example.com",
      password: "admin123",
      role: "admin",
      dob: "1990-01-01",
      address: "123 Admin Street, City",
      phone_num: "1234567890"
    };

    // Check if admin already exists
    const existingAdmin = await User.findOne({ email: adminData.email });
    
    if (existingAdmin) {
      console.log("⚠️  Admin user already exists!");
      console.log("\n📧 Email:", adminData.email);
      console.log("🔑 Try logging in with your existing password\n");
      process.exit(0);
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(adminData.password, 10);

    // Create admin user
    await User.create({
      name: adminData.name,
      email: adminData.email,
      password: hashedPassword,
      role: adminData.role,
      dob: adminData.dob,
      address: adminData.address,
      phone_num: adminData.phone_num
    });

    console.log("✅ Admin user created successfully!\n");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("📧 Email:    ", adminData.email);
    console.log("🔑 Password: ", adminData.password);
    console.log("👤 Role:     ", adminData.role);
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
    console.log("🚀 You can now login to the app!\n");
    
    process.exit(0);
  } catch (error) {
    console.error("❌ Error creating admin:", error.message);
    process.exit(1);
  }
}

// Run the function
createAdmin();