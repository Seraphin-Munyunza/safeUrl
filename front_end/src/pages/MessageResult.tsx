import { Link, Navigate, useLocation } from "react-router-dom";
import Navbar from "../components/Navbar";
import AnalysisCard from "../components/AnalysisCard";
import type { Analysis } from "../types";

function MessageResult() {
  const location = useLocation();

  // The scan was sent here from the check page or from the history page
  const state = location.state as { analysis?: Analysis } | null;
  const analysis = state?.analysis;

  // If someone opens this page directly, there is nothing to show
  if (!analysis) {
    return <Navigate to="/check" />;
  }

  return (
    <div>
      <Navbar />

      <div className="page">
        <AnalysisCard analysis={analysis} />

        <Link to="/check" className="btn-main d-inline-block text-decoration-none mt-4">
          Check something else
        </Link>
      </div>
    </div>
  );
}

export default MessageResult;