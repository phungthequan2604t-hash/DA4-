const express = require("express");
const app = express();
require("dotenv").config({ path: require("path").join(__dirname, ".env") });
const { connectDB } = require("./config/dbConfig");
const userRouter = require("./routes/userRoute");
const teacherRouter = require("./routes/teacherRoute");
const adminRouter = require("./routes/adminRoute");
const cors = require("cors");
const port = process.env.PORT || process.env.port || 5000;

app.use(cors());
app.use(express.json());

app.use("/api/v1/user/", userRouter);
app.use("/api/v1/teacher/", teacherRouter);
app.use("/api/v1/admin/", adminRouter);
app.use("/api/v1/courses", require("./routes/courseRoute"));
app.use("/api/v1/forum", require("./routes/forumRoute"));

app.use("/api/v1/fish", require("./routes/fishRoute"));
async function startServer() {
  try {
    await connectDB();
    app.listen(port, () => {
      console.log(`Listening at ${port}`);
    });
  } catch (error) {
    console.error("Không thể kết nối MongoDB Atlas:", error.message);
    process.exit(1);
  }
}

startServer();