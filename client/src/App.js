import ForumPosts from "./pages/ForumPosts";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import React from "react";
import { Toaster } from "react-hot-toast";
import LandingPage from "./pages/LandingPage.js";
import { Login } from "./pages/login.js";
import { Register } from "./pages/register.js";
import { VerifyEmail } from "./pages/verifyEmail.js";
import ForgotPassword from "./pages/ForgotPassword.js";
import ResetPassword from "./pages/ResetPassword.js";
import { Home } from "./pages/home.js";
import { ProtectedRoute } from "./components/ProtectedRoutes.js";
import { PublicRoutes } from "./components/PublicRoutes.js";
import BookAppointment from "./pages/bookAppointment.js";
import BookingPage from "./pages/bookingPage.js";
import TeacherAppointments from "./pages/teacher/Appointments.js";
import TeacherDashboard from "./pages/teacher/TeacherDashboard.js";
import TeacherProfile from "./pages/teacher/TeacherProfile.js";
import TeacherTags from "./pages/teacher/TeacherTags.js";
import TeacherOnboarding from "./pages/teacher/TeacherOnboarding.js";
import TeacherEarningsPage from "./pages/teacher/TeacherEarningsPage.js";
import UserAppointment from "./pages/Appointment.js";
import Profile from "./pages/profile.js";
import SurveyPage from "./pages/SurveyPage.js";
import ChatPage from "./pages/ChatPage.js";
import CommunityChatPage from "./pages/CommunityChatPage.js";
import ExamRetakePage from "./pages/ExamRetakePage.js";
import BlockchainWalletPage from "./pages/BlockchainWalletPage.js";
import TopTutorsPage from "./pages/TopTutorsPage.js";
import AdminLogin from "./pages/admin/AdminLogin.js";
import AdminDashboard from "./pages/admin/AdminDashboard.js";
import AdminStudents from "./pages/admin/AdminStudents.js";
import AdminTeachers from "./pages/admin/AdminTeachers.js";
import AdminAppointments from "./pages/admin/AdminAppointments.js";
import AdminTags from "./pages/admin/AdminTags.js";
import AdminCourses from "./pages/admin/AdminCourses.js";
import AdminModeration from "./pages/admin/AdminModeration.js";
import AdminReportsReviews from "./pages/admin/AdminReportsReviews.js";
import AdminLogsNotifications from "./pages/admin/AdminLogsNotifications.js";
import AdminBlockchainPage from "./pages/admin/AdminBlockchainPage.js";

import FishWallet from "./pages/FishWallet";
import Courses from "./pages/Courses";
import LearningHub from "./pages/LearningHub";
import SessionRoom from "./pages/SessionRoom";

function App() {
  return (
    <div>
      <BrowserRouter>
        <Toaster position="top-center" reverseOrder={false} />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/top-tutors" element={<TopTutorsPage />} />

          <Route
            path="/forum/community"
            element={
              <ProtectedRoute allowedRoles={["student", "teacher", "admin"]}>
                <ForumPosts />
              </ProtectedRoute>
            }
          />
          <Route
            path="/wallet"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <FishWallet mode="student" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/wallet"
            element={
              <ProtectedRoute allowedRoles={["teacher"]}>
                <FishWallet mode="teacher" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/wallet"
            element={
              <ProtectedRoute allowedRoles={["admin"]} redirectTo="/admin/login">
                <FishWallet mode="admin" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/blockchain-wallet"
            element={
              <ProtectedRoute allowedRoles={["student", "teacher"]}>
                <BlockchainWalletPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/forum"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <Courses mode="forum" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/courses/:id"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <Courses mode="detail" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/courses/:id/register"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <Courses mode="register" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-courses"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <Courses mode="mine" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/courses"
            element={
              <ProtectedRoute allowedRoles={["teacher"]}>
                <Courses mode="teacher" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/courses"
            element={
              <ProtectedRoute allowedRoles={["admin"]} redirectTo="/admin/login">
                <AdminCourses />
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
          <Route path="/learning/progress" element={<ProtectedRoute allowedRoles={["student", "teacher"]}><LearningHub mode="progress" /></ProtectedRoute>} />
          <Route path="/learning/trials" element={<ProtectedRoute allowedRoles={["student", "teacher"]}><LearningHub mode="trials" /></ProtectedRoute>} />
          <Route path="/learning/room/:id" element={<ProtectedRoute allowedRoles={["student", "teacher"]}><SessionRoom /></ProtectedRoute>} />
          <Route path="/learning/packages" element={<ProtectedRoute allowedRoles={["student"]}><LearningHub mode="packages" /></ProtectedRoute>} />
          <Route path="/learning/support" element={<ProtectedRoute allowedRoles={["student", "teacher", "admin"]}><LearningHub mode="support" /></ProtectedRoute>} />
          <Route path="/learning/recommendations" element={<ProtectedRoute allowedRoles={["student"]}><LearningHub mode="recommendations" /></ProtectedRoute>} />
          <Route path="/learning/materials" element={<ProtectedRoute allowedRoles={["student", "teacher"]}><LearningHub mode="materials" /></ProtectedRoute>} />
          <Route path="/parent/requests" element={<ProtectedRoute allowedRoles={["parent"]}><LearningHub mode="parent" /></ProtectedRoute>} />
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
            path="/chat"
            element={
              <ProtectedRoute allowedRoles={["student", "teacher", "admin"]}>
                <ChatPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/community-chat"
            element={
              <ProtectedRoute allowedRoles={["student", "teacher", "admin"]}>
                <CommunityChatPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/exams"
            element={
              <ProtectedRoute allowedRoles={["student", "teacher", "admin"]}>
                <ExamRetakePage />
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
            path="/teacher/onboarding"
            element={
              <ProtectedRoute allowedRoles={["teacher"]}>
                <TeacherOnboarding />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/earnings"
            element={
              <ProtectedRoute allowedRoles={["teacher"]}>
                <TeacherEarningsPage />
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
            path="/admin/blockchain"
            element={
              <ProtectedRoute allowedRoles={["admin"]} redirectTo="/admin/login">
                <AdminBlockchainPage />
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
            path="/admin/moderation"
            element={
              <ProtectedRoute allowedRoles={["admin"]} redirectTo="/admin/login">
                <AdminModeration />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <ProtectedRoute allowedRoles={["admin"]} redirectTo="/admin/login">
                <AdminReportsReviews />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/logs"
            element={
              <ProtectedRoute allowedRoles={["admin"]} redirectTo="/admin/login">
                <AdminLogsNotifications />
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
          <Route
            path="/forgot-password"
            element={
              <PublicRoutes>
                <ForgotPassword />
              </PublicRoutes>
            }
          />
          <Route
            path="/reset-password"
            element={
              <PublicRoutes>
                <ResetPassword />
              </PublicRoutes>
            }
          />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
