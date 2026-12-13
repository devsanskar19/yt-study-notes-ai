import { useEffect, useState } from "react";

import "./App.css";

/*

  ========================================

  MARKDOWN RENDERING

  ========================================

*/

function formatInlineMarkdown(text) {

  const parts = [];

  const regex = /(\*\*[^*]+\*\*)/g;

  const splitText = text.split(regex);

  splitText.forEach((part, index) => {

    if (

      part.startsWith("**") &&

      part.endsWith("**")

    ) {

      parts.push(

        <strong key={"bold-" + index}>

          {part.slice(2, -2)}

        </strong>

      );

    } else if (part) {

      parts.push(

        <span key={"text-" + index}>

          {part}

        </span>

      );

    }

  });

  return parts;

}

/*

  Convert Gemini Markdown into properly

  formatted React elements.

*/

function renderMarkdown(markdown) {

  if (!markdown) {

    return null;

  }

  const lines = markdown

    .replace(/\r\n/g, "\n")

    .split("\n");

  const elements = [];

  let paragraphLines = [];

  let bulletItems = [];

  let numberedItems = [];

  const flushParagraph = () => {

    if (paragraphLines.length === 0) {

      return;

    }

    const paragraphText =

      paragraphLines.join(" ").trim();

    if (paragraphText) {

      elements.push(

        <p

          className="note-paragraph"

          key={"paragraph-" + elements.length}

        >

          {formatInlineMarkdown(paragraphText)}

        </p>

      );

    }

    paragraphLines = [];

  };

  const flushBullets = () => {

    if (bulletItems.length === 0) {

      return;

    }

    elements.push(

      <ul

        className="note-list"

        key={"bullets-" + elements.length}

      >

        {bulletItems.map((item, index) => (

          <li key={"bullet-" + index}>

            {formatInlineMarkdown(item)}

          </li>

        ))}

      </ul>

    );

    bulletItems = [];

  };

  const flushNumbered = () => {

    if (numberedItems.length === 0) {

      return;

    }

    elements.push(

      <ol

        className="note-numbered-list"

        key={"numbered-" + elements.length}

      >

        {numberedItems.map((item, index) => (

          <li key={"numbered-item-" + index}>

            {formatInlineMarkdown(item)}

          </li>

        ))}

      </ol>

    );

    numberedItems = [];

  };

  const flushAll = () => {

    flushParagraph();

    flushBullets();

    flushNumbered();

  };

  lines.forEach((line, index) => {

    const trimmedLine = line.trim();

    if (!trimmedLine) {

      flushAll();

      return;

    }

    if (/^[-*_]{3,}$/.test(trimmedLine)) {

      flushAll();

      elements.push(

        <hr

          className="note-divider"

          key={"divider-" + index}

        />

      );

      return;

    }

    if (/^#### /.test(trimmedLine)) {

      flushAll();

      elements.push(

        <h4

          className="note-small-heading"

          key={"h4-" + index}

        >

          {formatInlineMarkdown(

            trimmedLine.replace(/^#### /, "")

          )}

        </h4>

      );

      return;

    }

    if (/^### /.test(trimmedLine)) {

      flushAll();

      elements.push(

        <h3

          className="note-subheading"

          key={"h3-" + index}

        >

          {formatInlineMarkdown(

            trimmedLine.replace(/^### /, "")

          )}

        </h3>

      );

      return;

    }

    if (/^## /.test(trimmedLine)) {

      flushAll();

      elements.push(

        <h2

          className="note-heading"

          key={"h2-" + index}

        >

          {formatInlineMarkdown(

            trimmedLine.replace(/^## /, "")

          )}

        </h2>

      );

      return;

    }

    if (/^# /.test(trimmedLine)) {

      flushAll();

      elements.push(

        <h1

          className="note-title"

          key={"h1-" + index}

        >

          {formatInlineMarkdown(

            trimmedLine.replace(/^# /, "")

          )}

        </h1>

      );

      return;

    }

    /*

      Gemini often returns headings like:

      **Study Notes: Topic**

      **1. Introduction**

      Treat standalone bold lines as headings.

    */

    if (

      trimmedLine.startsWith("**") &&

      trimmedLine.endsWith("**") &&

      trimmedLine.length > 4

    ) {

      flushAll();

      const headingText = trimmedLine.slice(2, -2);

      const isMainTitle =

        elements.length === 0 ||

        /^study notes?/i.test(headingText);

      const isNumberedHeading =

        /^\d+[\.\)]\s+/.test(headingText);

      elements.push(

        isMainTitle ? (

          <h1

            className="note-title"

            key={"bold-title-" + index}

          >

            {headingText}

          </h1>

        ) : isNumberedHeading ? (

          <h2

            className="note-heading"

            key={"bold-heading-" + index}

          >

            {headingText}

          </h2>

        ) : (

          <h3

            className="note-subheading"

            key={"bold-subheading-" + index}

          >

            {headingText}

          </h3>

        )

      );

      return;

    }

    const numberedMatch = trimmedLine.match(

      /^\d+\.\s+(.+)$/

    );

    if (numberedMatch) {

      flushParagraph();

      flushBullets();

      numberedItems.push(numberedMatch[1]);

      return;

    }

    const bulletMatch = trimmedLine.match(

      /^[-*+]\s+(.+)$/

    );

    if (bulletMatch) {

      flushParagraph();

      flushNumbered();

      bulletItems.push(bulletMatch[1]);

      return;

    }

    const indentedBulletMatch = line.match(

      /^\s{2,}[-*+]\s+(.+)$/

    );

    if (indentedBulletMatch) {

      flushParagraph();

      flushNumbered();

      bulletItems.push(indentedBulletMatch[1]);

      return;

    }

    flushBullets();

    flushNumbered();

    paragraphLines.push(trimmedLine);

  });

  flushAll();

  return elements;

}

/*

  ========================================

  APP

  ========================================

*/

function App() {

  /*

    ========================================

    AUTHENTICATION STATE

    ========================================

  */

  const [authScreen, setAuthScreen] =

    useState("welcome");

  const [email, setEmail] = useState("");

  const [otp, setOtp] = useState("");

  const [authLoading, setAuthLoading] =

    useState(false);

  const [authMessage, setAuthMessage] =

    useState("");

  const [currentUser, setCurrentUser] =

    useState(null);

  /*

    ========================================

    SPLASH SCREEN

    ========================================

  */

  const [showSplash, setShowSplash] =

    useState(true);

  /*

    ========================================

    LECTURE ANALYZER

    ========================================

  */

  const [youtubeUrl, setYoutubeUrl] =

    useState("");

  const [outputLanguage, setOutputLanguage] =

    useState("same_as_video");

  const [studyNotes, setStudyNotes] =

    useState("");

  const [message, setMessage] =

    useState("");

  const [loading, setLoading] =

    useState(false);

  const [copied, setCopied] =

    useState(false);

  /*

    ========================================

    LECTURE HISTORY

    ========================================

  */

  const [lectureHistory, setLectureHistory] =

    useState([]);

  const [historyLoading, setHistoryLoading] =

    useState(false);

  const [showHistory, setShowHistory] =

    useState(false);

  const [selectedLectureId, setSelectedLectureId] =

    useState(null);

  const [savingLecture, setSavingLecture] =

    useState(false);

  const [lectureSaved, setLectureSaved] =

    useState(false);

  /*

    ========================================

    24-HOUR WARNING POPUP

    ========================================

  */

  const [showExpiryWarning, setShowExpiryWarning] =

    useState(false);

  /*

    ========================================

    SPLASH SCREEN TIMER

    ========================================

  */

  useEffect(() => {

    const timer = setTimeout(() => {

      setShowSplash(false);

    }, 2800);

    return () => clearTimeout(timer);

  }, []);

  /*

    ========================================

    VALIDATE EMAIL

    ========================================

  */

  const validateEmail = (value) => {

    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(

      value.trim()

    );

  };

  /*

    ========================================

    LOGIN

    ========================================

  */

  const handleLogin = async () => {

    setAuthMessage("");

    const trimmedEmail =

      email.trim().toLowerCase();

    if (!validateEmail(trimmedEmail)) {

      setAuthMessage(

        "Please enter a valid email address."

      );

      return;

    }

    setAuthLoading(true);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/auth/login`,

        {

          method: "POST",

          headers: {

            "Content-Type": "application/json",

          },

          body: JSON.stringify({

            email: trimmedEmail,

          }),

        }

      );

      const data = await response.json();

      if (!response.ok) {

        throw new Error(

          data.message || "Login failed."

        );

      }

      setCurrentUser(trimmedEmail);

      setAuthScreen("app");

      setAuthMessage("");

      setEmail("");

    } catch (error) {

      console.error(error);

      setAuthMessage(

        error.message ||

        "Could not connect to the Noteman AI server."

      );

    } finally {

      setAuthLoading(false);

    }

  };

  /*

    ========================================

    SIGNUP

    ========================================

  */

  const handleSignup = async () => {

    setAuthMessage("");

    const trimmedEmail =

      email.trim().toLowerCase();

    if (!validateEmail(trimmedEmail)) {

      setAuthMessage(

        "Please enter a valid email address."

      );

      return;

    }

    setAuthLoading(true);

    try {

      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/auth/signup`,
        {

          method: "POST",

          headers: {

            "Content-Type": "application/json",

          },

          body: JSON.stringify({

            email: trimmedEmail,

          }),

        }

      );

      const data = await response.json();

      if (!response.ok) {

        throw new Error(

          data.message || "Could not send OTP."

        );

      }

      setEmail(trimmedEmail);

      setOtp("");

      setAuthMessage(

        "OTP sent successfully. Check your email."

      );

      setAuthScreen("verify");

    } catch (error) {

      console.error(error);

      setAuthMessage(

        error.message ||

        "Could not send OTP."

      );

    } finally {

      setAuthLoading(false);

    }

  };

  /*

    ========================================

    VERIFY OTP

    ========================================

  */

  const handleVerifyOTP = async () => {

    setAuthMessage("");

    const trimmedEmail =

      email.trim().toLowerCase();

    const trimmedOtp = otp.trim();

    if (!validateEmail(trimmedEmail)) {

      setAuthMessage(

        "Please enter a valid email address."

      );

      return;

    }

    if (!/^\d{6}$/.test(trimmedOtp)) {

      setAuthMessage(

        "Please enter the 6-digit OTP."

      );

      return;

    }

    setAuthLoading(true);

    try {

      const response = await fetch(
  
        `${import.meta.env.VITE_API_URL}/api/auth/verify`,

        {

          method: "POST",

          headers: {

            "Content-Type": "application/json",

          },

          body: JSON.stringify({

            email: trimmedEmail,

            otp: trimmedOtp,

          }),

        }

      );

      const data = await response.json();

      if (!response.ok) {

        throw new Error(

          data.message ||

          "OTP verification failed."

        );

      }

      setCurrentUser(trimmedEmail);

      setAuthScreen("app");

      setAuthMessage("");

      setOtp("");

    } catch (error) {

      console.error(error);

      setAuthMessage(

        error.message ||

        "Could not verify the OTP."

      );

    } finally {

      setAuthLoading(false);

    }

  };

  /*

    ========================================

    GUEST MODE

    ========================================

  */

  const handleGuest = () => {

    setCurrentUser(null);

    setAuthScreen("app");

    setAuthMessage("");

  };

  /*

    ========================================

    LOAD LECTURE HISTORY

    ========================================

  */

  const loadLectureHistory = async () => {

    if (!currentUser) {

      return;

    }

    setHistoryLoading(true);

    try {

      const response = await fetch(

       `${import.meta.env.VITE_API_URL}/api/lectures/${encodeURIComponent(
          currentUser

        )}`

      );

      const data = await response.json();

      if (!response.ok) {

        throw new Error(

          data.message ||

          "Could not load lecture history."

        );

      }

      setLectureHistory(data.lectures || []);

    } catch (error) {

      console.error(error);

      setMessage(

        error.message ||

        "Could not load lecture history."

      );

    } finally {

      setHistoryLoading(false);

    }

  };

  /*

    Load history whenever a logged-in user

    enters the application.

  */

  useEffect(() => {

    if (currentUser) {

      loadLectureHistory();

    } else {

      setLectureHistory([]);

    }

  }, [currentUser]);

  /*

    ========================================

    LOGOUT

    ========================================

  */

  const handleLogout = () => {

    setCurrentUser(null);

    setAuthScreen("welcome");

    setEmail("");

    setOtp("");

    setStudyNotes("");

    setYoutubeUrl("");

    setMessage("");

    setCopied(false);

    setLectureHistory([]);

    setShowHistory(false);

    setSelectedLectureId(null);

    setLectureSaved(false);

    setShowExpiryWarning(false);

  };


  /*
    ========================================
    VALIDATE YOUTUBE URL
    ========================================
  */

  const validateYouTubeUrl = (url) => {
    try {
      const parsedUrl = new URL(url.trim());
      const hostname = parsedUrl.hostname.toLowerCase();

      const validHosts = [
        "youtube.com",
        "www.youtube.com",
        "m.youtube.com",
        "youtu.be",
      ];

      if (!validHosts.includes(hostname)) {
        return false;
      }

      // Short links: https://youtu.be/VIDEO_ID
      if (hostname === "youtu.be") {
        return /^\/[A-Za-z0-9_-]{11}\/?$/.test(
          parsedUrl.pathname
        );
      }

      // Standard links: youtube.com/watch?v=VIDEO_ID
      if (parsedUrl.pathname === "/watch") {
        return /^[A-Za-z0-9_-]{11}$/.test(
          parsedUrl.searchParams.get("v") || ""
        );
      }

      // Live, Shorts and embedded video links
      const pathMatch = parsedUrl.pathname.match(
        /^\/(?:live|shorts|embed)\/([A-Za-z0-9_-]{11})\/?$/
      );

      return Boolean(pathMatch);
    } catch {
      return false;
    }
  };
  /*
      ========================================
  
      ANALYZE YOUTUBE LECTURE
  
      ========================================
  
    */

  const handleAnalyze = async () => {

    setMessage("");

    setStudyNotes("");

    setCopied(false);

    setLectureSaved(false);

    setSelectedLectureId(null);

    setShowHistory(false);

    const trimmedUrl = youtubeUrl.trim();

    if (!trimmedUrl) {

      setMessage(

        "Please enter a YouTube video URL."

      );

      return;

    }

    if (!validateYouTubeUrl(trimmedUrl)) {

      setMessage(

        "Please enter a valid YouTube video URL."

      );

      return;

    }

    setLoading(true);

    try {

      const response = await fetch(
   
        `${import.meta.env.VITE_API_URL}/api/analyze`,
        {

          method: "POST",

          headers: {

            "Content-Type": "application/json",

          },

          body: JSON.stringify({

            url: trimmedUrl,

            outputLanguage,

          }),

        }

      );

      const data = await response.json();

      if (!response.ok) {

        throw new Error(

          data.message ||

          "Could not analyze the lecture."

        );

      }

      setStudyNotes(data.studyNotes || "");

      setMessage(

        "Lecture analyzed successfully • " +

        data.segmentCount +

        " transcript segments processed"

      );

      /*

        Show the 24-hour warning after

        notes have successfully been generated.

      */

      setShowExpiryWarning(true);

    } catch (error) {

      console.error(error);

      setMessage(

        error.message ||

        "Could not connect to the Noteman AI server."

      );

    } finally {

      setLoading(false);

    }

  };

  /*

    ========================================

    SAVE CURRENT LECTURE

    ========================================

  */

  const handleSaveLecture = async () => {

    if (!currentUser) {

      setMessage(

        "Please login or create an account to save lecture history."

      );

      return;

    }

    if (!studyNotes || !youtubeUrl) {

      setMessage(

        "There are no lecture notes available to save."

      );

      return;

    }

    setSavingLecture(true);

    try {

      const response = await fetch(
   
        `${import.meta.env.VITE_API_URL}/api/lectures`,

        {

          method: "POST",

          headers: {

            "Content-Type": "application/json",

          },

          body: JSON.stringify({

            userEmail: currentUser,

            youtubeUrl: youtubeUrl,

            studyNotes: studyNotes,

            outputLanguage: outputLanguage,

          }),

        }

      );

      const data = await response.json();

      if (!response.ok) {

        throw new Error(

          data.message ||

          "Could not save the lecture."

        );

      }

      setLectureSaved(true);

      setMessage(

        "Lecture saved successfully. It will be available for 24 hours."

      );

      /*

        Refresh My Lectures immediately.

      */

      await loadLectureHistory();

    } catch (error) {

      console.error(error);

      setMessage(

        error.message ||

        "Could not save the lecture."

      );

    } finally {

      setSavingLecture(false);

    }

  };

  /*

    ========================================

    OPEN SAVED LECTURE

    ========================================

  */

  const handleOpenLecture = (lecture) => {

    setStudyNotes(lecture.studyNotes);

    setYoutubeUrl(lecture.youtubeUrl);

    setOutputLanguage(

      lecture.outputLanguage ||

      "same_as_video"

    );

    setSelectedLectureId(lecture.id);

    setLectureSaved(true);

    setShowHistory(false);

    setCopied(false);

    setMessage(

      "Saved lecture opened. This lecture is available until " +

      formatDateTime(lecture.expiresAt) +

      "."

    );

    window.scrollTo({

      top: 0,

      behavior: "smooth",

    });

  };

  /*

    ========================================

    DELETE LECTURE

    ========================================

  */

  const handleDeleteLecture = async (

    lectureId

  ) => {

    if (!currentUser) {

      return;

    }

    const shouldDelete = window.confirm(

      "Delete this lecture from your temporary history?"

    );

    if (!shouldDelete) {

      return;

    }

    try {

      const response = await fetch(

        `${import.meta.env.VITE_API_URL}/api/lectures/${encodeURIComponent(

          currentUser

        )}/${lectureId}`,

        {

          method: "DELETE",

        }

      );

      const data = await response.json();

      if (!response.ok) {

        throw new Error(

          data.message ||

          "Could not delete the lecture."

        );

      }

      setLectureHistory((previous) =>

        previous.filter(

          (lecture) => lecture.id !== lectureId

        )

      );

      if (selectedLectureId === lectureId) {

        setSelectedLectureId(null);

        setStudyNotes("");

        setYoutubeUrl("");

        setLectureSaved(false);

      }

      setMessage(

        "Lecture deleted successfully."

      );

    } catch (error) {

      console.error(error);

      setMessage(

        error.message ||

        "Could not delete the lecture."

      );

    }

  };

  /*

    ========================================

    FORMAT DATE

    ========================================

  */

  const formatDateTime = (dateValue) => {

    if (!dateValue) {

      return "Unknown";

    }

    const date = new Date(dateValue);

    return date.toLocaleString();

  };

  /*

    ========================================

    COPY NOTES

    ========================================

  */

  const handleCopyNotes = async () => {

    if (!studyNotes) {

      return;

    }

    try {

      await navigator.clipboard.writeText(

        studyNotes

      );

      setCopied(true);

      setTimeout(() => {

        setCopied(false);

      }, 2000);

    } catch (error) {

      console.error(error);

      setMessage(

        "Could not copy the notes."

      );

    }

  };

  /*

    ========================================

    ENTER KEY

    ========================================

  */

  const handleKeyDown = (event) => {

    if (

      event.key === "Enter" &&

      !loading

    ) {

      handleAnalyze();

    }

  };

  /*

    ========================================

    SPLASH SCREEN

    ========================================

  */

  if (showSplash) {

    return (

      <div className="splash-screen">

        <div className="splash-content">

          <div className="brand-animation">

            <span className="brand-word brand-word-one">

              Noteman

            </span>

            <span className="brand-word brand-word-two">

              AI

            </span>

          </div>

          <p className="splash-tagline">

            Note making just got easier.

          </p>

          <div className="splash-loader">

            <span></span>

            <span></span>

            <span></span>

          </div>

        </div>

      </div>

    );

  }

  /*

    ========================================

    AUTHENTICATION SCREEN

    ========================================

  */

  if (authScreen !== "app") {

    return (

      <div className="auth-screen">

        <div className="auth-card">

          <div className="auth-brand">

            <div className="brand-icon">

              N

            </div>

            <div>

              <h1>Noteman AI</h1>

              <span>

                AI Study Notes

              </span>

            </div>

          </div>

          {authScreen === "welcome" && (

            <>

              <div className="auth-heading">

                <h2>

                  Study smarter with

                  <span>

                    {" "}

                    Noteman AI.

                  </span>

                </h2>

                <p>

                  Turn YouTube lectures into

                  detailed, organized study notes.

                </p>

              </div>

              <div className="auth-buttons">

                <button

                  className="auth-primary-button"

                  onClick={() => {

                    setAuthMessage("");

                    setAuthScreen("login");

                  }}

                >

                  Login

                </button>

                <button

                  className="auth-secondary-button"

                  onClick={() => {

                    setAuthMessage("");

                    setAuthScreen("signup");

                  }}

                >

                  Create Account

                </button>

                <button

                  className="guest-button"

                  onClick={handleGuest}

                >

                  Continue as Guest

                </button>

              </div>

              <p className="guest-info">

                You can use Noteman AI without an

                account. Guest notes won't be saved

                for future visits.

              </p>

            </>

          )}

          {authScreen === "login" && (

            <>

              <div className="auth-heading">

                <h2>

                  Welcome back.

                </h2>

                <p>

                  Enter your registered email to

                  continue.

                </p>

              </div>

              <div className="auth-form">

                <label htmlFor="login-email">

                  Email Address

                </label>

                <input

                  id="login-email"

                  type="email"

                  placeholder="you@example.com"

                  value={email}

                  onChange={(event) =>

                    setEmail(

                      event.target.value

                    )

                  }

                  onKeyDown={(event) => {

                    if (

                      event.key === "Enter" &&

                      !authLoading

                    ) {

                      handleLogin();

                    }

                  }}

                  disabled={authLoading}

                />

                <button

                  className="auth-primary-button"

                  onClick={handleLogin}

                  disabled={authLoading}

                >

                  {authLoading

                    ? "Logging in..."

                    : "Login"}

                </button>

              </div>

              {authMessage && (

                <div className="auth-message">

                  {authMessage}

                </div>

              )}

              <div className="auth-links">

                <button

                  onClick={() => {

                    setAuthMessage("");

                    setAuthScreen("signup");

                  }}

                >

                  Create an account

                </button>

                <button

                  onClick={handleGuest}

                >

                  Continue as Guest

                </button>

              </div>

            </>

          )}

          {authScreen === "signup" && (

            <>

              <div className="auth-heading">

                <h2>

                  Create your account.

                </h2>

                <p>

                  We'll send a verification OTP to

                  your email.

                </p>

              </div>

              <div className="auth-form">

                <label htmlFor="signup-email">

                  Email Address

                </label>

                <input

                  id="signup-email"

                  type="email"

                  placeholder="you@example.com"

                  value={email}

                  onChange={(event) =>

                    setEmail(

                      event.target.value

                    )

                  }

                  onKeyDown={(event) => {

                    if (

                      event.key === "Enter" &&

                      !authLoading

                    ) {

                      handleSignup();

                    }

                  }}

                  disabled={authLoading}

                />

                <button

                  className="auth-primary-button"

                  onClick={handleSignup}

                  disabled={authLoading}

                >

                  {authLoading

                    ? "Sending OTP..."

                    : "Send OTP"}

                </button>

              </div>

              {authMessage && (

                <div className="auth-message">

                  {authMessage}

                </div>

              )}

              <div className="auth-links">

                <button

                  onClick={() => {

                    setAuthMessage("");

                    setAuthScreen("login");

                  }}

                >

                  Already have an account?

                </button>

                <button

                  onClick={handleGuest}

                >

                  Continue as Guest

                </button>

              </div>

            </>

          )}

          {authScreen === "verify" && (

            <>

              <div className="auth-heading">

                <h2>

                  Verify your email.

                </h2>

                <p>

                  Enter the 6-digit OTP sent to:

                </p>

                <strong className="otp-email">

                  {email}

                </strong>

              </div>

              <div className="auth-form">

                <label htmlFor="signup-otp">

                  Verification OTP

                </label>

                <input

                  id="signup-otp"

                  type="text"

                  inputMode="numeric"

                  maxLength="6"

                  placeholder="000000"

                  value={otp}

                  onChange={(event) =>

                    setOtp(

                      event.target.value.replace(

                        /\D/g,

                        ""

                      )

                    )

                  }

                  onKeyDown={(event) => {

                    if (

                      event.key === "Enter" &&

                      !authLoading

                    ) {

                      handleVerifyOTP();

                    }

                  }}

                  disabled={authLoading}

                />

                <button

                  className="auth-primary-button"

                  onClick={handleVerifyOTP}

                  disabled={authLoading}

                >

                  {authLoading

                    ? "Verifying..."

                    : "Verify & Continue"}

                </button>

              </div>

              {authMessage && (

                <div className="auth-message">

                  {authMessage}

                </div>

              )}

              <div className="auth-links">

                <button

                  onClick={() => {

                    setOtp("");

                    setAuthMessage("");

                    setAuthScreen("signup");

                  }}

                >

                  Change Email

                </button>

                <button

                  onClick={handleGuest}

                >

                  Continue as Guest

                </button>

              </div>

            </>

          )}

        </div>

      </div>

    );

  }

  /*

    ========================================

    MAIN APPLICATION

    ========================================

  */

  return (

    <div className="app">

      {/*

        ====================================

        NAVBAR

        ====================================

      */}

      <header className="navbar">

        <div className="navbar-brand">

          <span className="brand-icon">

            N

          </span>

          <div>

            <h1>

              Noteman AI

            </h1>

            <span className="brand-subtitle">

              AI Study Notes

            </span>

          </div>

        </div>

        <div className="navbar-status">

          <span className="status-dot"></span>

          {currentUser ? (

            <>

              <span>

                {currentUser}

              </span>

              <button

                className="history-navbar-button"

                onClick={() => {

                  setShowHistory(

                    (previous) => !previous

                  );

                  if (!showHistory) {

                    loadLectureHistory();

                  }

                }}

              >

                My Lectures

              </button>

              <button

                className="logout-button"

                onClick={handleLogout}

              >

                Logout

              </button>

            </>

          ) : (

            <>

              <span>

                Guest Mode

              </span>

              <button

                className="login-navbar-button"

                onClick={() => {

                  setAuthMessage("");

                  setAuthScreen("welcome");

                }}

              >

                Login / Sign Up

              </button>

            </>

          )}

        </div>

      </header>

      {/*

        ====================================

        24-HOUR WARNING POPUP

        ====================================

      */}

      {showExpiryWarning && (

        <div className="expiry-overlay">

          <div className="expiry-modal">

            <div className="expiry-icon">

              ⚠

            </div>

            <h2>

              Your lecture notes are temporary

            </h2>

            <p>

              These lecture notes will only be

              available for <strong>24 hours</strong>.

            </p>

            <p>

              Please copy or download them somewhere

              else if you want to keep them

              permanently.

            </p>

            <button

              className="expiry-close-button"

              onClick={() => {

                setShowExpiryWarning(false);

              }}

            >

              Close

            </button>

          </div>

        </div>

      )}

      <main className="main-content">

        {/*

          ==================================

          MY LECTURES

          ==================================

        */}

        {showHistory && currentUser && (

          <section className="history-section">

            <div className="history-header">

              <div>

                <div className="notes-label">

                  TEMPORARY HISTORY

                </div>

                <h2>

                  My Lectures

                </h2>

                <p>

                  Saved lectures remain available

                  for 24 hours only.

                </p>

              </div>

              <button

                className="history-refresh-button"

                onClick={loadLectureHistory}

                disabled={historyLoading}

              >

                {historyLoading

                  ? "Refreshing..."

                  : "Refresh"}

              </button>

            </div>

            {historyLoading ? (

              <div className="history-empty">

                Loading your lectures...

              </div>

            ) : lectureHistory.length === 0 ? (

              <div className="history-empty">

                <div className="history-empty-icon">

                  ◫

                </div>

                <h3>

                  No saved lectures

                </h3>

                <p>

                  Your saved lectures will appear

                  here and remain available for

                  24 hours.

                </p>

              </div>

            ) : (

              <div className="history-list">

                {lectureHistory.map(

                  (lecture) => (

                    <div

                      className={

                        selectedLectureId ===

                          lecture.id

                          ? "history-item history-item-selected"

                          : "history-item"

                      }

                      key={lecture.id}

                    >

                      <div className="history-item-main">

                        <div className="history-item-icon">

                          ▶

                        </div>

                        <div className="history-item-info">

                          <h3>

                            YouTube Lecture

                          </h3>

                          <p className="history-url">

                            {lecture.youtubeUrl}

                          </p>

                          <div className="history-meta">

                            <span>

                              Saved:{" "}

                              {formatDateTime(

                                lecture.createdAt

                              )}

                            </span>

                            <span>

                              Expires:{" "}

                              {formatDateTime(

                                lecture.expiresAt

                              )}

                            </span>

                          </div>

                        </div>

                      </div>

                      <div className="history-item-actions">

                        <button

                          className="history-open-button"

                          onClick={() =>

                            handleOpenLecture(

                              lecture

                            )

                          }

                        >

                          Open

                        </button>

                        <button

                          className="history-delete-button"

                          onClick={() =>

                            handleDeleteLecture(

                              lecture.id

                            )

                          }

                        >

                          Delete

                        </button>

                      </div>

                    </div>

                  )

                )}

              </div>

            )}

          </section>

        )}

        {/*

          ==================================

          HERO

          ==================================

        */}

        <section className="hero-section">

          <div className="hero-badge">

            <span>✦</span>

            AI-POWERED STUDY ASSISTANT

          </div>

          <h2>

            Turn lectures into

            <span>

              {" "}

              smart study notes.

            </span>

          </h2>

          <p className="hero-description">

            Paste a YouTube lecture and let

            Noteman AI organize its transcript

            into detailed, exam-ready study notes.

          </p>

        </section>

        {/*

          ==================================

          ANALYZER

          ==================================

        */}

        <section className="analyzer-card">

          <div className="card-heading">

            <div>

              <h3>

                Analyze a Lecture

              </h3>

              <p>

                Enter a YouTube video to generate

                your notes.

              </p>

            </div>

            <div className="step-number">

              01

            </div>

          </div>

          <label htmlFor="youtube-url">

            YouTube Video URL

          </label>

          <div className="url-input-wrapper">

            <span className="url-icon">

              ▶

            </span>

            <input

              id="youtube-url"

              type="text"

              placeholder="https://www.youtube.com/watch?v=..."

              value={youtubeUrl}

              onChange={(event) =>

                setYoutubeUrl(

                  event.target.value

                )

              }

              onKeyDown={handleKeyDown}

              disabled={loading}

            />

          </div>

          {/*

            CONTROLS

          */}

          <div className="controls-row">

            <div className="language-control">

              <label htmlFor="language">

                Notes Language

              </label>

              <select

                id="language"

                value={outputLanguage}

                onChange={(event) =>

                  setOutputLanguage(

                    event.target.value

                  )

                }

                disabled={loading}

              >

                <option value="same_as_video">

                  Same as Video

                </option>

                <option value="english">

                  English

                </option>

                <option value="hindi">

                  Hindi (देवनागरी)

                </option>

              </select>

            </div>

            <button

              className="analyze-button"

              onClick={handleAnalyze}

              disabled={loading}

            >

              {loading ? (

                <>

                  <span className="button-spinner"></span>

                  Analyzing...

                </>

              ) : (

                <>

                  Analyze Lecture

                  <span className="button-arrow">

                    →

                  </span>

                </>

              )}

            </button>

          </div>

          {/*

            MESSAGE

          */}

          {message && (

            <div

              className={

                studyNotes

                  ? "message success-message"

                  : "message error-message"

              }

            >

              <span>

                {studyNotes ? "✓" : "!"}

              </span>

              {message}

            </div>

          )}

        </section>

        {/*

          ==================================

          PROCESSING

          ==================================

        */}

        {loading && (

          <section className="processing-card">

            <div className="processing-animation">

              <span></span>

              <span></span>

              <span></span>

            </div>

            <div>

              <h3>

                Noteman AI is preparing your notes...

              </h3>

              <p>

                Fetching the lecture transcript and

                organizing the content.

              </p>

            </div>

          </section>

        )}

        {/*

          ==================================

          GENERATED NOTES

          ==================================

        */}

        {studyNotes && !loading && (

          <section className="notes-section">

            <div className="notes-header">

              <div>

                <div className="notes-label">

                  GENERATED NOTES

                </div>

                <h3>

                  Your Study Notes

                </h3>

                <p>

                  Your lecture has been organized

                  into structured study material.

                </p>

              </div>

              <div className="notes-actions">

                <button

                  className="copy-button"

                  onClick={handleCopyNotes}

                >

                  {copied

                    ? "✓ Copied"

                    : "Copy Notes"}

                </button>

                {currentUser && (

                  <button

                    className={

                      lectureSaved

                        ? "save-lecture-button saved"

                        : "save-lecture-button"

                    }

                    onClick={handleSaveLecture}

                    disabled={

                      savingLecture ||

                      lectureSaved

                    }

                  >

                    {savingLecture

                      ? "Saving..."

                      : lectureSaved

                        ? "✓ Saved"

                        : "Save Lecture"}

                  </button>

                )}

              </div>

            </div>

            <div className="notes-container">

              <div className="notes-content">

                {renderMarkdown(studyNotes)}

              </div>

            </div>

            <div className="notes-footer">

              <span>

                Noteman AI organizes the supplied

                lecture transcript into study notes.

              </span>

              <span>

                {currentUser

                  ? "Saved lectures remain available for 24 hours."

                  : "Login to temporarily save this lecture for 24 hours."}

              </span>

            </div>

          </section>

        )}

        {/*

          ==================================

          FEATURES

          ==================================

        */}

        {!studyNotes && !loading && (

          <section className="features-section">

            <div className="feature-card">

              <div className="feature-icon">

                ▤

              </div>

              <h3>

                Detailed Notes

              </h3>

              <p>

                Get structured notes instead of a

                simple lecture summary.

              </p>

            </div>

            <div className="feature-card">

              <div className="feature-icon">

                ◎

              </div>

              <h3>

                Multiple Languages

              </h3>

              <p>

                Generate notes in English, Hindi

                or the lecture's language.

              </p>

            </div>

            <div className="feature-card">

              <div className="feature-icon">

                ✦

              </div>

              <h3>

                Study Smarter

              </h3>

              <p>

                Turn long lectures into organized

                material that is easier to revise.

              </p>

            </div>

          </section>

        )}

      </main>

      {/*

        ====================================

        FOOTER

        ====================================

      */}

      <footer className="footer">

        <span>

          Noteman AI

        </span>

        <span>

          AI-powered lecture note generation

        </span>

      </footer>

    </div>

  );

}

export default App;