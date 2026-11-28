function studentAuth(req, res, next) {
  try {
    if (req.user?.role === "student") {
      return next();
    }
    return res.status(403).send({
      message: "You are not authorized to access this endpoint",
      success: false,
    });
  } catch (error) {
    return res.status(401).send({
      message: "Auth failed",
      success: false,
    });
  }
}

module.exports = studentAuth;
