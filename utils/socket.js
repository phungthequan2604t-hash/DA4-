const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");

function initSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    },
  });

  io.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        String(socket.handshake.headers?.authorization || "").replace(/^Bearer\s+/i, "");
      if (!token) {
        return next(new Error("Unauthorized"));
      }
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = {
        id: String(decoded.id),
        role: decoded.myRole,
        accountId: decoded.accountId ? String(decoded.accountId) : null,
      };
      return next();
    } catch (error) {
      return next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const { id, role } = socket.user;
    socket.join(`user:${role}:${id}`);
    socket.join("community:general");

    socket.on("join:community", () => {
      socket.join("community:general");
    });
  });

  return io;
}

module.exports = { initSocketServer };
