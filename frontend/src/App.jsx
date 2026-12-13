import { Navigate, Route, Routes } from "react-router-dom";
import Landing from "./pages/Landing.jsx";
import Interview from "./pages/Interview.jsx";
import LiveLobby from "./pages/LiveLobby.jsx";
import Report from "./pages/Report.jsx";
import AdminApp from "./admin/AdminApp.jsx";
import StudentApp from "./student/StudentApp.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/i/:code" element={<Landing />} />
      <Route path="/live/:code" element={<LiveLobby />} />
      <Route path="/interview/:id" element={<Interview />} />
      <Route path="/report/:id" element={<Report />} />
      <Route path="/student/*" element={<StudentApp />} />
      <Route path="/admin/*" element={<AdminApp />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
