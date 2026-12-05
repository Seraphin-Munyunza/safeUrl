import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { CHECK_URL, HISTORY_URL, SCANS_URL } from "../config";
import { removeTokens } from "../auth";
import { authFetch, authPost } from "../authPost";
import { riskInfo } from "../riskLevel";
import type { HistoryItem } from "../types";
import "./history.css";
import "../analysis.css";
import "../check.css";

type Filter = "all" | "links" | "messages";

const TABS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "links", label: "Links" },
  { value: "messages", label: "Messages" },
];

// Turns "SOCIAL_ENGINEERING" into "social engineering"
function threatName(threatType: string): string {
  return threatType.replace(/_/g, " ").toLowerCase();
}

// The style name of the small badge for each risk level of a message
function badgeStyle(level: string): string {
  if (level === "high") {
    return "unsafe";
  }
  if (level === "medium") {
    return "warn";
  }
  if (level === "low") {
    return "safe";
  }
  return "unknown";
}

// Asks the backend for one page of the history. "before" is the date of the last entry we already have.
function fetchPage(type: string, before: string): Promise<Response> {
  let url = HISTORY_URL + "?type=" + type;

  if (before !== "") {
    url += "&before=" + encodeURIComponent(before);
  }

  return authFetch(url, "GET");
}

function History() {
  const [filter, setFilter] = useState<Filter>("all");
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [nextBefore, setNextBefore] = useState("");
  const [hasMore, setHasMore] = useState(false);

  const [pageLoading, setPageLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  // The key of the entry that is being re-checked or deleted right now
  const [busyKey, setBusyKey] = useState("");

  const navigate = useNavigate();

  // Load the first page when the page opens and every time the tab changes
  useEffect(() => {
    let cancelled = false;

    async function loadFirstPage() {
      try {
        const response = await fetchPage(filter, "");

        if (cancelled) {
          return;
        }

        if (response.status === 401) {
          removeTokens();
          navigate("/login");
          return;
        }

        const data = await response.json();

        if (cancelled) {
          return;
        }

        if (!response.ok) {
          setError(data.message || "Could not load your history.");
        } else {
          setItems(data.items);
          setHasMore(data.hasMore);
          setNextBefore(data.nextBefore || "");
        }
      } catch {
        if (!cancelled) {
          setError("Could not reach the server. Is the backend running?");
        }
      }

      if (!cancelled) {
        setPageLoading(false);
      }
    }

    loadFirstPage();

    // If the tab changes before the answer arrives, the old answer is ignored
    return () => {
      cancelled = true;
    };
  }, [filter, navigate]);

  // ---------- Change tab ----------
  function handleTab(newFilter: Filter) {
    if (newFilter === filter) {
      return;
    }

    setFilter(newFilter);
    setItems([]);
    setHasMore(false);
    setError("");
    setActionError("");
    setPageLoading(true);
  }

  // ---------- Load more ----------
  async function handleLoadMore() {
    setActionError("");
    setLoadingMore(true);

    try {
      const response = await fetchPage(filter, nextBefore);

      if (response.status === 401) {
        removeTokens();
        navigate("/login");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        setActionError(data.message || "Could not load more entries.");
      } else {
        // Do not add an entry that is already on the page
        const newItems = data.items.filter(
          (item: HistoryItem) => !items.some((existing) => existing.key === item.key),
        );
        setItems([...items, ...newItems]);
        setHasMore(data.hasMore);
        setNextBefore(data.nextBefore || "");
      }
    } catch {
      setActionError("Could not reach the server. Is the backend running?");
    }

    setLoadingMore(false);
  }

  // ---------- View ----------
  function handleView(item: HistoryItem) {
    if (item.kind === "link") {
      navigate("/result", {
        state: {
          result: {
            url: item.entry.url,
            isSafe: item.entry.isSafe,
            status: item.entry.status,
            threats: item.entry.threats,
          },
        },
      });
    } else {
      navigate("/message-result", { state: { analysis: item.analysis } });
    }
  }

  // ---------- Re-check a link (update) ----------
  async function handleRecheck(item: HistoryItem) {
    if (item.kind !== "link") {
      return;
    }

    setActionError("");
    setBusyKey(item.key);

    try {
      // The check route updates the saved entry for this link
      const response = await authPost(CHECK_URL, { url: item.entry.url });

      if (response.status === 401) {
        removeTokens();
        navigate("/login");
        return;
      }

      const data = await response.json();

      if (!response.ok || !data.success) {
        setActionError(data.message || "Could not check the link. Please try again.");
      } else {
        const now = new Date().toISOString();

        const updatedItem: HistoryItem = {
          kind: "link",
          key: item.key,
          date: now,
          entry: {
            id: item.entry.id,
            url: item.entry.url,
            isSafe: data.data.isSafe,
            status: data.data.status,
            threats: data.data.threats || [],
            checkedAt: now,
          },
        };

        // Show the updated entry at the top, because it was checked most recently
        setItems([updatedItem, ...items.filter((other) => other.key !== item.key)]);
      }
    } catch {
      setActionError("Could not reach the server. Is the backend running?");
    }

    setBusyKey("");
  }

  // ---------- Delete ----------
  async function handleDelete(item: HistoryItem) {
    const question =
      item.kind === "link"
        ? "Delete this link from your history?"
        : "Delete this scan and its saved message?";

    if (!window.confirm(question)) {
      return;
    }

    setActionError("");
    setBusyKey(item.key);

    // Links and messages are deleted at two different addresses
    const url =
      item.kind === "link"
        ? HISTORY_URL + "/" + item.entry.id
        : SCANS_URL + "/" + item.analysis.id;

    try {
      const response = await authFetch(url, "DELETE");

      if (response.status === 401) {
        removeTokens();
        navigate("/login");
        return;
      }

      if (!response.ok) {
        const data = await response.json();
        setActionError(data.message || "Could not delete the entry.");
      } else {
        setItems(items.filter((other) => other.key !== item.key));
      }
    } catch {
      setActionError("Could not reach the server. Is the backend running?");
    }

    setBusyKey("");
  }

  return (
    <div>
      <Navbar />

      <div className="page">
        <h2 className="auth-title">Your history</h2>
        <p className="auth-subtitle">The links and messages you have checked before.</p>

        <div className="history-tabs">
          {TABS.map((tab) => (
            <button
              key={tab.value}
              className={"history-tab" + (filter === tab.value ? " active" : "")}
              onClick={() => handleTab(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {pageLoading && <p className="text-muted">Loading your history...</p>}

        {error !== "" && <div className="form-error">{error}</div>}
        {actionError !== "" && <div className="form-error">{actionError}</div>}

        {!pageLoading && error === "" && items.length === 0 && (
          <div className="history-empty">
            <p>
              {filter === "all" && "You have not checked anything yet."}
              {filter === "links" && "You have not checked any links yet."}
              {filter === "messages" && "You have not scanned any messages yet."}
            </p>
            <Link to="/check" className="btn-main d-inline-block text-decoration-none">
              Check something
            </Link>
          </div>
        )}

        {items.map((item) => (
          <div className="history-item" key={item.key}>
            <div className="history-main">
              {item.kind === "link" ? (
                <>
                  {item.entry.isSafe ? (
                    <span className="history-badge safe">No threats found</span>
                  ) : (
                    <span className="history-badge unsafe">Potentially unsafe</span>
                  )}
                  <span className="type-tag">Link</span>

                  <div className="history-url">{item.entry.url}</div>

                  <div className="history-meta">
                    Checked on {new Date(item.date).toLocaleString()}
                    {!item.entry.isSafe && item.entry.threats.length > 0 && (
                      <span>
                        {" "}
                        · {item.entry.threats.map((threat) => threatName(threat.threatType)).join(", ")}
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <span className={"history-badge " + badgeStyle(item.analysis.riskLevel)}>
                    {riskInfo(item.analysis.riskLevel).title}
                  </span>
                  <span className="type-tag">Message</span>

                  <div className="history-url">
                    {item.analysis.messageText.slice(0, 120)}
                    {item.analysis.messageText.length > 120 ? "..." : ""}
                  </div>

                  <div className="history-meta">
                    Scanned on {new Date(item.date).toLocaleString()} ·{" "}
                    {item.analysis.source === "screenshot" ? "screenshot" : "text"}
                  </div>
                </>
              )}
            </div>

            <div className="history-actions">
              <button
                className="history-btn"
                onClick={() => handleView(item)}
                disabled={busyKey === item.key}
              >
                View
              </button>
              {item.kind === "link" && (
                <button
                  className="history-btn"
                  onClick={() => handleRecheck(item)}
                  disabled={busyKey === item.key}
                >
                  {busyKey === item.key ? "Working..." : "Re-check"}
                </button>
              )}
              <button
                className="history-btn danger"
                onClick={() => handleDelete(item)}
                disabled={busyKey === item.key}
              >
                Delete
              </button>
            </div>
          </div>
        ))}

        {hasMore && (
          <div className="history-more">
            <button className="btn-main" onClick={handleLoadMore} disabled={loadingMore}>
              {loadingMore ? "Loading..." : "Load more"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default History;