import { Navigate } from "react-router-dom";
import type { ReactNode } from "react";
import { getAccessToken } from "../auth";
import { useAuth } from "../AuthContext";

type Props = {
  children: ReactNode;
};

// A user is logged in while the app holds an access token.
// After a page reload we first wait until the app has asked the back end for a new one.
function ProtectedRoute({ children }: Props) {
  const { ready, slow } = useAuth();

  if (!ready) {
    return (
      <div className="page text-center">
        <p className="text-muted">Loading...</p>
        {slow && (
          <p className="text-muted">The server is waking up. This can take up to a minute.</p>
        )}
      </div>
    );
  }

  if (getAccessToken() === "") {
    return <Navigate to="/login" />;
  }

  return <>{children}</>;
}

export default ProtectedRoute;