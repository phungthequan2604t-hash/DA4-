const express = require("express");
const http = require("http");
const path = require("path");
const cors = require("cors");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const { connectDB } = require("./config/dbConfig");
const userRouter = require("./routes/userRoute");
const teacherRouter = require("./routes/teacherRoute");
const adminRouter = require("./routes/adminRoute");
const chatRouter = require("./routes/chatRoute");
const examRouter = require("./routes/examRoute");
const blockchainRouter = require("./routes/blockchainRoute");
const rankingRouter = require("./routes/rankingRoute");
const { UPLOAD_DIR } = require("./utils/upload");
const { initSocketServer } = require("./utils/socket");
const { startReminderScheduler } = require("./utils/reminderJob");
const { ensureDefaultExchangeRates } = require("./utils/blockchain");

const app = express();
const server = http.createServer(app);
const port = process.env.PORT || process.env.port || 5000;

app.use(cors());
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: true, limit: "15mb" }));
app.use("/uploads", express.static(UPLOAD_DIR));

const io = initSocketServer(server);
app.set("io", io);

app.use("/api/v1/user/", userRouter);
app.use("/api/v1/teacher/", teacherRouter);
app.use("/api/v1/admin/", adminRouter);
app.use("/api/v1/chat/", chatRouter);
app.use("/api/v1/exams/", examRouter);
app.use("/api/v1/blockchain/", blockchainRouter);
app.use("/api/v1/rankings/", rankingRouter);
app.use("/api/v1/courses", require("./routes/courseRoute"));
app.use("/api/v1/forum", require("./routes/forumRoute"));
app.use("/api/v1/vnd-wallet", require("./routes/vndWalletRoute"));
app.use("/api/v1/learning", require("./routes/learningRoute"));

async function startServer() {
  try {
    await connectDB();
    await ensureDefaultExchangeRates().catch(() => {});
    startReminderScheduler();
    server.listen(port, () => {
      console.log(`Listening at ${port}`);
    });
  } catch (error) {
    console.error("Không thể kết nối MongoDB Atlas:", error.message);
    process.exit(1);
  }
}

startServer();
