import type { Analysis } from "../types";
import { riskInfo } from "../riskLevel";
import "../analysis.css";

// Turns "SOCIAL_ENGINEERING" into "social engineering"
function threatName(threatType: string): string {
  return threatType.replace(/_/g, " ").toLowerCase();
}

type Props = {
  analysis: Analysis;
};

function AnalysisCard({ analysis }: Props) {
  const info = riskInfo(analysis.riskLevel);

  return (
    <div className="result-card">
      <div className={"risk-head " + info.css}>
        <h2 className="verdict-title">{info.title}</h2>
        <p className="verdict-text">
          AI assessment. It can be wrong, and it is never a guarantee that a message is safe.
        </p>
      </div>

      <div className="result-body">
        <p>{analysis.explanation}</p>

        {analysis.tactics.length > 0 && (
          <div className="analysis-section">
            <p className="result-label">Warning signs found</p>
            <ul>
              {analysis.tactics.map((tactic, index) => (
                <li key={index}>{tactic}</li>
              ))}
            </ul>
          </div>
        )}

        {analysis.links.length > 0 && (
          <div className="analysis-section">
            <p className="result-label">Links in this message</p>
            {analysis.links.map((link) => (
              <div className="link-row" key={link.url}>
                <span className="link-url">{link.url}</span>

                {link.status === "unsafe" && (
                  <span className="mini-badge unsafe">
                    Flagged by Google
                    {link.threats.length > 0 &&
                      ": " + link.threats.map((threat) => threatName(threat)).join(", ")}
                  </span>
                )}
                {link.status === "safe" && (
                  <span className="mini-badge safe">No threats found</span>
                )}
                {link.status === "unknown" && (
                  <span className="mini-badge unknown">Could not be checked</span>
                )}
              </div>
            ))}
          </div>
        )}

        {analysis.advice.length > 0 && (
          <div className="analysis-section">
            <p className="result-label">What to do</p>
            <ul>
              {analysis.advice.map((step, index) => (
                <li key={index}>{step}</li>
              ))}
            </ul>
          </div>
        )}

        <details className="analysis-section">
          <summary>Show the message</summary>
          <p className="message-text">{analysis.messageText}</p>
        </details>
      </div>
    </div>
  );
}

export default AnalysisCard;