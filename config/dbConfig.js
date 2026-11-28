const mongoose = require("mongoose");

const connection = mongoose.connection;

connection.on("connected", () => {
    console.log(`MongoDB Atlas connected: ${connection.host}/${connection.name}`);
});

connection.on("error", (err) => {
    console.error("MongoDB connection error:", err.message);
});

connection.on("disconnected", () => {
    console.warn("MongoDB disconnected");
});

/**
 * Connect to MongoDB Atlas using MONGO_URI from environment variables.
 */
async function connectDB() {
    const mongoUri = process.env.MONGO_URI?.trim();

    if (
        !mongoUri ||
        mongoUri.includes("<username>") ||
        mongoUri.includes("<password>") ||
        mongoUri.includes("<db_password>")
    ) {
        throw new Error(
            "Chưa thay mật khẩu/placeholder trong MONGO_URI ở file .env (hãy thay <db_password> bằng mật khẩu thật của database user, bỏ dấu < >)"
        );
    }

    await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 10000,
    });

    return mongoose;
}

module.exports = { mongoose, connectDB };