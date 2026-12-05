import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { ANALYZE_URL, CHECK_URL } from "../config";
import { getUserName, removeTokens } from "../auth";
import { authPost } from "../authPost";
import { LANGUAGES } from "../languages";
import "../analysis.css";
import "../check.css";

const MAX_IMAGE_SIZE = 4 * 1024 * 1024; // 4 MB, the same limit as the back end

// The arrow inside the round button (it means "go")
function ArrowIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14" />
      <path d="M13 6l6 6-6 6" />
    </svg>
  );
}

// The "Use AI" button. It is dark when AI mode is on.
type ToggleProps = {
  on: boolean;
  onClick: () => void;
};

function AiToggle({ on, onClick }: ToggleProps) {
  return (
    <button
      type="button"
      className={"ai-toggle" + (on ? " on" : "")}
      aria-pressed={on}
      title="Paste a whole message or a screenshot and let the AI explain it"
      onClick={onClick}
    >
      Use AI
    </button>
  );
}

// The round arrow button that sends the form
type GoProps = {
  loading: boolean;
  label: string;
};

function GoButton({ loading, label }: GoProps) {
  return (
    <button type="submit" className="go-btn" disabled={loading} aria-label={label} title={label}>
      {loading ? <span className="spinner-border spinner-border-sm" role="status" /> : <ArrowIcon />}
    </button>
  );
}

function CheckUrl() {
  // Is the box in AI mode (message or screenshot) or in link mode?
  const [useAI, setUseAI] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Link mode
  const [url, setUrl] = useState("");

  // AI mode
  const [text, setText] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [language, setLanguage] = useState("English");

  const navigate = useNavigate();

  // Make the first letter of the name a capital letter, so "sera" becomes "Sera"
  const savedName = getUserName();
  const firstName = savedName.charAt(0).toUpperCase() + savedName.slice(1);

  function handleToggle() {
    setError("");
    setUseAI(!useAI);
  }

  // ---------- Link mode: check a link ----------
  async function handleFindOut(event: FormEvent) {
    event.preventDefault();
    setError("");

    const cleanUrl = url.trim();

    if (cleanUrl === "") {
      setError("Please enter a link.");
      return;
    }

    if (!cleanUrl.startsWith("http://") && !cleanUrl.startsWith("https://")) {
      setError("The link must start with http:// or https://");
      return;
    }

    setLoading(true);

    try {
      // authPost adds the access token, and refreshes it by itself if it has expired
      const response = await authPost(CHECK_URL, { url: cleanUrl });

      // 401 here means even the refresh did not work, so the user must log in again
      if (response.status === 401) {
        removeTokens();
        navigate("/login");
        return;
      }

      const data = await response.json();

      if (!response.ok || !data.success) {
        setError(data.message || "Could not check the link. Please try again.");
        setLoading(false);
        return;
      }

      // Go to the result page and carry the result with us
      navigate("/result", { state: { result: data.data } });
    } catch {
      setError("Could not reach the server. Is the backend running?");
    }

    setLoading(false);
  }

  // ---------- AI mode: when the user picks a screenshot ----------
  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setError("");

    // Free the old preview picture, if there was one
    if (previewUrl !== "") {
      URL.revokeObjectURL(previewUrl);
    }

    const file = event.target.files ? event.target.files[0] : undefined;

    if (!file) {
      setImageFile(null);
      setPreviewUrl("");
      return;
    }

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("The screenshot must be a PNG, JPEG or WebP image.");
      setImageFile(null);
      setPreviewUrl("");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setError("The image is too large. The limit is 4 MB.");
      setImageFile(null);
      setPreviewUrl("");
      return;
    }

    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function handleRemoveImage() {
    if (previewUrl !== "") {
      URL.revokeObjectURL(previewUrl);
    }
    setImageFile(null);
    setPreviewUrl("");
  }

  // ---------- AI mode: analyze a message or a screenshot ----------
  async function handleAnalyze(event: FormEvent) {
    event.preventDefault();
    setError("");

    const cleanText = text.trim();

    if (cleanText === "" && !imageFile) {
      setError("Paste a message or upload a screenshot.");
      return;
    }

    if (cleanText !== "" && imageFile) {
      setError("Use either a message or a screenshot, not both.");
      return;
    }

    // FormData lets us send text and a picture in the same request
    const form = new FormData();
    form.append("language", language);

    if (imageFile) {
      form.append("image", imageFile);
    } else {
      form.append("text", cleanText);
    }

    setLoading(true);

    try {
      const response = await authPost(ANALYZE_URL, form);

      if (response.status === 401) {
        removeTokens();
        navigate("/login");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Could not analyze the message. Please try again.");
        setLoading(false);
        return;
      }

      // Go to the message result page and carry the result with us
      navigate("/message-result", { state: { analysis: data.analysis } });
    } catch {
      setError("Could not reach the server. Is the backend running?");
    }

    setLoading(false);
  }

  return (
    <div>
      <Navbar />

      <div className="page">
        <div className="welcome">
          <h1 className="welcome-title">{firstName !== "" ? "Welcome, " + firstName : "Welcome"}</h1>
          <p className="welcome-sub">
            {useAI
              ? "Paste a suspicious message or upload a screenshot, and the AI will explain it."
              : "Which link would you like to check today?"}
          </p>

          {!useAI && (
            <form className="search-card" onSubmit={handleFindOut}>
              <input
                type="text"
                className="search-input"
                placeholder="Paste a link here, for example https://example.com"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
              <div className="search-actions">
                <AiToggle on={useAI} onClick={handleToggle} />
                <GoButton loading={loading} label="Check this link" />
              </div>
            </form>
          )}

          {useAI && (
            <form className="analyze-form text-start" onSubmit={handleAnalyze}>
              <label className="field-label">Message</label>
              <textarea
                className="field analyze-textarea"
                placeholder="Paste the message here"
                value={text}
                onChange={(e) => setText(e.target.value)}
                disabled={imageFile !== null}
              />

              <p className="analyze-or">or</p>

              <label className="field-label">Screenshot</label>
              <input
                type="file"
                className="field"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                disabled={text.trim() !== ""}
              />

              {previewUrl !== "" && (
                <div>
                  <img className="preview-image" src={previewUrl} alt="Your screenshot" />
                  <button type="button" className="history-btn mt-2" onClick={handleRemoveImage}>
                    Remove screenshot
                  </button>
                </div>
              )}

              <div className="analyze-actions mt-4">
                <div className="analyze-language">
                  <label className="field-label">Show the result in</label>
                  <select
                    className="field"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                  >
                    {LANGUAGES.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="search-actions">
                  <AiToggle on={useAI} onClick={handleToggle} />
                  <GoButton loading={loading} label="Analyze this message" />
                </div>
              </div>

              <p className="privacy-note">
                Your message is sent to an AI service (Google Gemini) to be analyzed, and its text
                is saved in your account so you can read it later. You can delete it at any time on
                the History page. While this app uses a free AI plan, Google may use what is sent
                to improve its products. Do not include passwords or card numbers.
              </p>
            </form>
          )}

          {error !== "" && <div className="search-error">{error}</div>}
        </div>

        <section className="tips">
          <p className="tips-label">Stay safe online</p>
          <h3 className="tips-title">How to protect yourself from bad links</h3>
          <p className="tips-text">
            Most online scams begin with a single click, so the best defence is a moment of
            patience before you open a link. <strong>Read the address carefully</strong>, because
            fake websites often copy a real name with a small change, such as a swapped letter or
            an extra word. Be careful with links that arrive in emails, text messages or chat
            apps without you asking for them, especially when they create pressure with words like
            "urgent" or "your account will be closed". Instead of clicking, <strong>type the
            website's address yourself</strong> or use the app you already trust. The padlock and
            "https" only mean the connection is private, they do not prove the website is honest.
            Never download files or install programs you did not expect, and keep your phone and
            computer up to date so known weaknesses are closed. Protect your accounts with strong,
            different passwords and <strong>two-step verification</strong>, so one stolen password
            cannot open everything. When you are still unsure, paste the link above and let us
            check it before you decide.
          </p>
        </section>
      </div>
    </div>
  );
}

export default CheckUrl;