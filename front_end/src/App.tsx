import { Routes, Route, Navigate } from "react-router-dom";
import SignUp from "./pages/SignUp";
import Login from "./pages/Login";
import CheckUrl from "./pages/CheckUrl";
import Result from "./pages/Result";
import MessageResult from "./pages/MessageResult";
import Profile from "./pages/Profile";
import History from "./pages/History";
import ProtectedRoute from "./components/ProtectedRoute";

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/check" />} />
      <Route path="/signup" element={<SignUp />} />
      <Route path="/login" element={<Login />} />
      <Route
        path="/check"
        element={
          <ProtectedRoute>
            <CheckUrl />
          </ProtectedRoute>
        }
      />
      <Route
        path="/result"
        element={
          <ProtectedRoute>
            <Result />
          </ProtectedRoute>
        }
      />
      <Route
        path="/message-result"
        element={
          <ProtectedRoute>
            <MessageResult />
          </ProtectedRoute>
        }
      />
      <Route
        path="/history"
        element={
          <ProtectedRoute>
            <History />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <Profile />
          </ProtectedRoute>
        }
      />

      {/* The old addresses now lead to the new pages, so old bookmarks keep working */}
      <Route path="/analyze" element={<Navigate to="/check" />} />
      <Route path="/scans" element={<Navigate to="/history" />} />
    </Routes>
  );
}

export default App;