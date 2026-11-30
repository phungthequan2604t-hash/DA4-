import ForumPosts from "./pages/ForumPosts";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import React from "react";
import { Toaster } from "react-hot-toast";
import { Login } from "./pages/login.js";
import { Register } from "./pages/register.js";
import { VerifyEmail } from "./pages/verifyEmail.js";
import { Home } from "./pages/home.js";
import { ProtectedRoute } from "./components/ProtectedRoutes.js";
import { PublicRoutes } from "./components/PublicRoutes.js";
import BookAppointment from "./pages/bookAppointment.js";
import BookingPage from "./pages/bookingPage.js";
import TeacherAppointments from "./pages/teacher/Appointments.js";
import TeacherDashboard from "./pages/teacher/TeacherDashboard.js";
import TeacherProfile from "./pages/teacher/TeacherProfile.js";
import TeacherTags from "./pages/teacher/TeacherTags.js";
import UserAppointment from "./pages/Appointment.js";
import Profile from "./pages/profile.js";
import SurveyPage from "./pages/SurveyPage.js";
import AdminLogin from "./pages/admin/AdminLogin.js";
import AdminDashboard from "./pages/admin/AdminDashboard.js";
import AdminStudents from "./pages/admin/AdminStudents.js";
import AdminTeachers from "./pages/admin/AdminTeachers.js";
import AdminAppointments from "./pages/admin/AdminAppointments.js";
import AdminTags from "./pages/admin/AdminTags.js";
import AdminCourses from "./pages/admin/AdminCourses.js";

import FishWallet from "./pages/FishWallet";
import Courses from "./pages/Courses";
function App() {
  return (
    <div>
      <BrowserRouter>
        <Toaster position="top-center" reverseOrder={false} />
        <Routes>
<Route path="/forum/community" element={<ProtectedRoute allowedRoles={["student", "teacher", "admin"]}><ForumPosts /></ProtectedRoute>} />
<Route path="/wallet" element={<ProtectedRoute allowedRoles={["student"]}><FishWallet mode="student" /></ProtectedRoute>} />
<Route path="/teacher/wallet" element={<ProtectedRoute allowedRoles={["teacher"]}><FishWallet mode="teacher" /></ProtectedRoute>} />
<Route path="/admin/wallet" element={<ProtectedRoute allowedRoles={["admin"]}><FishWallet mode="admin" /></ProtectedRoute>} />
<Route path="/forum" element={<ProtectedRoute allowedRoles={["student"]}><Courses mode="forum" /></ProtectedRoute>} />
<Route path="/courses/:id" element={<ProtectedRoute allowedRoles={["student"]}><Courses mode="detail" /></ProtectedRoute>} />
<Route path="/courses/:id/register" element={<ProtectedRoute allowedRoles={["student"]}><Courses mode="register" /></ProtectedRoute>} />
<Route path="/my-courses" element={<ProtectedRoute allowedRoles={["student"]}><Courses mode="mine" /></ProtectedRoute>} />
<Route path="/teacher/courses" element={<ProtectedRoute allowedRoles={["teacher"]}><Courses mode="teacher" /></ProtectedRoute>} />
<Route path="/admin/courses" element={<ProtectedRoute allowedRoles={["admin"]} redirectTo="/admin/login"><AdminCourses /></ProtectedRoute>} />
          <Route
            path="/"
            element={
              <ProtectedRoute allowedRoles={["student", "teacher", "admin"]}>
                <Home />
              </ProtectedRoute>
            }
          />
          <Route
            path="/home"
            element={
              <ProtectedRoute allowedRoles={["student", "teacher", "admin"]}>
                <Home />
              </ProtectedRoute>
            }
          />

          <Route
            path="/book-appointment"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <BookAppointment />
              </ProtectedRoute>
            }
          />
          <Route
            path="/survey"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <SurveyPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/user-appointments"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <UserAppointment />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/book-appointment/:teacherID"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <BookingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute allowedRoles={["student", "teacher"]}>
                <Profile />
              </ProtectedRoute>
            }
          />

          <Route
            path="/teacher/dashboard"
            element={
              <ProtectedRoute allowedRoles={["teacher"]}>
                <TeacherDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/appointments"
            element={
              <ProtectedRoute allowedRoles={["teacher"]}>
                <TeacherAppointments />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/profile"
            element={
              <ProtectedRoute allowedRoles={["teacher"]}>
                <TeacherProfile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/tags"
            element={
              <ProtectedRoute allowedRoles={["teacher"]}>
                <TeacherTags />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/login"
            element={
              <PublicRoutes>
                <AdminLogin />
              </PublicRoutes>
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={["admin"]} redirectTo="/admin/login">
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/students"
            element={
              <ProtectedRoute allowedRoles={["admin"]} redirectTo="/admin/login">
                <AdminStudents />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/teachers"
            element={
              <ProtectedRoute allowedRoles={["admin"]} redirectTo="/admin/login">
                <AdminTeachers />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/appointments"
            element={
              <ProtectedRoute allowedRoles={["admin"]} redirectTo="/admin/login">
                <AdminAppointments />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/tags"
            element={
              <ProtectedRoute allowedRoles={["admin"]} redirectTo="/admin/login">
                <AdminTags />
              </ProtectedRoute>
            }
          />

          <Route
            path="/register"
            element={
              <PublicRoutes>
                <Register />
              </PublicRoutes>
            }
          />
          <Route
            path="/login"
            element={
              <PublicRoutes>
                <Login />
              </PublicRoutes>
            }
          />
          <Route
            path="/verify-email"
            element={
              <PublicRoutes>
                <VerifyEmail />
              </PublicRoutes>
            }
          />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
