const mongoose = require("mongoose");

const connection = mongoose.connection;

connection.on("connected", () => {
    console.log(`MongoDB Atlas Connected: ${connection.host}/${connection.name}`);
});

connection.on("error", () => {
    console.error("MongoDB connection error. Check MONGO_URI, database credentials, and Atlas Network Access.");
});

connection.on("disconnected", () => {
    console.warn("MongoDB disconnected");
});

/**
 * Connect to MongoDB Atlas using MONGO_URI from environment variables.
 */
async function connectDB() {
    const mongoUri = process.env.MONGO_URI?.trim();

    if (!mongoUri) {
        throw new Error("Thiếu MONGO_URI trong file .env. Hãy thêm URI kết nối MongoDB Atlas.");
    }

    if (/<(?:username|password|db_password|cluster-url|database|appname)>|\b(?:USERNAME|PASSWORD|CLUSTER_URL)\b/i.test(mongoUri)) {
        throw new Error("MONGO_URI vẫn chứa placeholder. Hãy thay USERNAME, PASSWORD và CLUSTER_URL bằng thông tin MongoDB Atlas thật.");
    }

    if (!mongoUri.startsWith("mongodb+srv://")) {
        throw new Error("MONGO_URI phải dùng định dạng MongoDB Atlas mongodb+srv://.");
    }

    try {
        await mongoose.connect(mongoUri, {
            serverSelectionTimeoutMS: 10000,
        });
    } catch {
        throw new Error("Không thể kết nối MongoDB Atlas. Hãy kiểm tra MONGO_URI, thông tin Database User và Atlas Network Access.");
    }

    return mongoose;
}

module.exports = { mongoose, connectDB };