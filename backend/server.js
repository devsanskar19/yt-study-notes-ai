require("dotenv").config();

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const nodemailer = require("nodemailer");
const { GoogleGenAI } = require("@google/genai");

const app = express();
const PORT = process.env.PORT || 8000;

app.use(
  cors({
   origin: process.env.CLIENT_URL || "http://localhost:5173",
  })
);

app.use(express.json());

/*
  ========================================
  MONGODB CONNECTION
  ========================================
*/

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("MongoDB connected successfully.");
  })
  .catch((error) => {
    console.error("MongoDB connection failed:", error.message);
  });

/*
  ========================================
  USER MODEL
  ========================================
*/

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    verified: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

const User = mongoose.model("User", userSchema);

/*
  ========================================
  LECTURE MODEL
  ========================================
*/

const lectureSchema = new mongoose.Schema(
  {
    userEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },

    youtubeUrl: {
      type: String,
      required: true,
      trim: true,
    },

    studyNotes: {
      type: String,
      required: true,
    },

    outputLanguage: {
      type: String,
      default: "same_as_video",
    },

    createdAt: {
      type: Date,
      default: Date.now,
    },

    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
  },
  {
    timestamps: false,
  }
);

lectureSchema.index(
  {
    expiresAt: 1,
  },
  {
    expireAfterSeconds: 0,
  }
);

const Lecture = mongoose.model("Lecture", lectureSchema);

/*
  ========================================
  TEMPORARY OTP STORAGE
  ========================================
*/

const signupOtps = new Map();

/*
  ========================================
  EMAIL CONFIGURATION
  ========================================
*/

const emailTransporter = nodemailer.createTransport({
  service: "gmail",

  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_APP_PASSWORD,
  },
});

emailTransporter.verify((error) => {
  if (error) {
    console.error("Email service configuration failed:");
    console.error(error.message);
  } else {
    console.log("Email service is ready.");
  }
});

/*
  ========================================
  GEMINI
  ========================================
*/

let geminiAI;

if (process.env.GEMINI_API_KEY) {
  geminiAI = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
  });

  console.log("Gemini API client initialized successfully.");
} else {
  console.error(
    "GEMINI_API_KEY was not found in the .env file."
  );
}

/*
  ========================================
  YOUTUBE TRANSCRIPT
  ========================================
*/

let fetchTranscript;

async function loadTranscriptLibrary() {
  const youtubeTranscript = await import("youtube-transcript");

  fetchTranscript = youtubeTranscript.fetchTranscript;
}

loadTranscriptLibrary()
  .then(() => {
    console.log(
      "YouTube transcript library loaded successfully."
    );
  })
  .catch((error) => {
    console.error(
      "Failed to load youtube transcript library:",
      error
    );
  });

/*
  ========================================
  AUTHENTICATION
  ========================================
*/

function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/*
  ========================================
  SIGN UP
  ========================================
*/

app.post("/api/auth/signup", async (req, res) => {
  const email = req.body.email?.trim().toLowerCase();

  if (!email) {
    return res.status(400).json({
      success: false,
      message: "Email is required.",
    });
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailPattern.test(email)) {
    return res.status(400).json({
      success: false,
      message: "Please enter a valid email address.",
    });
  }

  try {
    const existingUser = await User.findOne({
      email: email,
      verified: true,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message:
          "This email is already registered. Please login.",
      });
    }

    const otp = generateOTP();

    const expiresAt = Date.now() + 10 * 60 * 1000;

    signupOtps.set(email, {
      otp: otp,
      expiresAt: expiresAt,
    });

    await emailTransporter.sendMail({
      from: `"Noteman AI" <${process.env.EMAIL_USER}>`,

      to: email,

      subject: "Your Noteman AI Verification OTP",

      text:
        `Your Noteman AI verification OTP is: ${otp}\n\n` +
        `This OTP is valid for 10 minutes.\n\n` +
        `If you did not request this OTP, you can ignore this email.`,
    });

    console.log("");
    console.log("Signup OTP sent successfully.");
    console.log("Email:", email);

    return res.json({
      success: true,
      message: "OTP sent successfully. Please check your email.",
    });
  } catch (error) {
    console.error("Signup error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not send verification OTP.",
    });
  }
});

/*
  ========================================
  VERIFY SIGNUP OTP
  ========================================
*/

app.post("/api/auth/verify", async (req, res) => {
  const email = req.body.email?.trim().toLowerCase();
  const otp = req.body.otp?.trim();

  if (!email || !otp) {
    return res.status(400).json({
      success: false,
      message: "Email and OTP are required.",
    });
  }

  try {
    const storedOTP = signupOtps.get(email);

    if (!storedOTP) {
      return res.status(400).json({
        success: false,
        message:
          "OTP not found or it has expired. Please request a new OTP.",
      });
    }

    if (Date.now() > storedOTP.expiresAt) {
      signupOtps.delete(email);

      return res.status(400).json({
        success: false,
        message:
          "OTP has expired. Please request a new OTP.",
      });
    }

    if (storedOTP.otp !== otp) {
      return res.status(400).json({
        success: false,
        message: "Incorrect OTP.",
      });
    }

    signupOtps.delete(email);

    await User.updateOne(
      {
        email: email,
      },
      {
        $set: {
          email: email,
          verified: true,
        },
      },
      {
        upsert: true,
      }
    );

    console.log("");
    console.log("New user verified successfully.");
    console.log("Email:", email);

    return res.json({
      success: true,
      message: "Email verified successfully.",
    });
  } catch (error) {
    console.error("OTP verification error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not verify the OTP.",
    });
  }
});

/*
  ========================================
  LOGIN
  ========================================
*/

app.post("/api/auth/login", async (req, res) => {
  const email = req.body.email?.trim().toLowerCase();

  if (!email) {
    return res.status(400).json({
      success: false,
      message: "Email is required.",
    });
  }

  try {
    const user = await User.findOne({
      email: email,
      verified: true,
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message:
          "This email is not registered. Please sign up first.",
      });
    }

    console.log("");
    console.log("User logged in successfully.");
    console.log("Email:", email);

    return res.json({
      success: true,
      message: "Login successful.",

      user: {
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not process login.",
    });
  }
});

/*
  ========================================
  TRANSCRIPT PROCESSING
  ========================================
*/

function processTranscript(transcript) {
  if (!transcript || !Array.isArray(transcript)) {
    return {
      processedText: "",
      processedSegmentCount: 0,
    };
  }

  const cleanedSegments = transcript
    .map((segment) => {
      if (!segment || typeof segment.text !== "string") {
        return "";
      }

      return segment.text
        .replace(/\s+/g, " ")
        .trim();
    })
    .filter((text) => text.length > 0);

  const processedText = cleanedSegments.join(" ");

  return {
    processedText,
    processedSegmentCount: cleanedSegments.length,
  };
}

/*
  ========================================
  GEMINI STUDY NOTES
  ========================================
*/

async function generateStudyNotes(
  transcript,
  outputLanguage
) {
  if (!geminiAI) {
    throw new Error(
      "Gemini API is not configured. Please check GEMINI_API_KEY in the .env file."
    );
  }

  if (!transcript || transcript.trim().length === 0) {
    throw new Error(
      "Cannot generate study notes because the transcript is empty."
    );
  }

  const selectedLanguage =
    outputLanguage || "same_as_video";

  let languageInstruction;

  if (selectedLanguage === "english") {
    languageInstruction = `
Write the final study notes in English.

If the teacher speaks Hindi, translate the teacher's Hindi
content into natural English.

Do NOT merely transliterate Hindi words into English letters.

Translation must preserve the teacher's original meaning,
reasoning, examples and explanations.
`;
  } else if (selectedLanguage === "hindi") {
    languageInstruction = `
Write the final study notes primarily in Hindi using Devanagari.

Important English technical terms may remain in English when
that is natural and useful for academic study.

Do not change the meaning of the teacher's content.
`;
  } else {
    languageInstruction = `
Write the final study notes in the same language style as the
teacher's lecture.

Preserve Hindi, English and natural Hindi-English code-switching
where appropriate.

Do not change the meaning of the teacher's content.
`;
  }

  const prompt = `
You are an expert academic note-making AI.

Your task is NOT to summarize the lecture.

Your task is to convert the COMPLETE lecture transcript into detailed, systematic, exam-ready study notes.

The transcript represents a real teacher's lecture. Treat it as a complete teaching session in which the teacher may explain concepts, provide definitions, give examples, compare ideas, provide historical or constitutional context, explain cause and effect, clarify confusing points, repeat important ideas, and connect different topics.

Your notes must preserve the educational value of that explanation.

========================
PRIMARY OBJECTIVE
========================

Create FULL STUDY MATERIAL from the transcript.

Do NOT produce a short summary.

Do NOT compress the lecture into a few key points.

Do NOT assume that the reader already understands the topic.

The final notes should allow a student who did NOT attend the lecture to understand what the teacher taught.

The notes should contain the explanation, context, reasoning, examples, relationships between concepts, and important details present in the lecture.

Think of the task as:

LECTURE TRANSCRIPT → COMPLETE STUDY NOTES

NOT:

LECTURE TRANSCRIPT → SUMMARY

========================
COVERAGE REQUIREMENT
========================

Read and process the transcript sequentially from beginning to end.

Do not focus only on the most important-looking portions.

Cover the complete educational content of the lecture.

If the teacher spends significant time explaining a topic, your notes must also give that topic substantial space.

If a concept is explained through several sentences or paragraphs, do NOT compress all of that explanation into one short bullet.

Preserve the important reasoning behind the teacher's explanation.

Do not skip information simply because it appears obvious or repetitive.

However, remove meaningless conversational filler, greetings, technical interruptions, unrelated jokes, and completely unrelated personal discussion.

========================
DEPTH OF EXPLANATION
========================

Every major concept should be explained properly.

For each important topic, where applicable, include:

- Definition
- Meaning
- Background or context
- Explanation
- Important features
- Causes or reasons
- Effects or consequences
- Constitutional/legal/historical context if mentioned
- Examples given by the teacher
- Comparisons with related concepts
- Important facts, dates, Articles, provisions, names, institutions, committees, cases, etc.
- Connections with previously discussed concepts
- Clarifications made by the teacher
- Important conclusions

Do not force every category onto every topic. Use only the sections relevant to the lecture.

========================
TEACHER'S EXAMPLES AND REASONING
========================

Preserve examples used by the teacher when they help explain a concept.

If the teacher tells a personal-life incident specifically as an example to explain an academic concept, include the useful part of that example.

If the teacher discusses a personal incident that has no educational relevance, omit it.

Preserve the teacher's reasoning when it helps explain WHY something is true, important, necessary, or different from another concept.

Do not replace the teacher's explanation with a generic textbook definition when the transcript contains a more useful explanation.

========================
STRUCTURE
========================

Organize the notes using clear hierarchical headings.

Use:

# Main Topic

## Subtopic

### Specific Concept

Then provide detailed explanations under each heading.

Use bullet points only when they improve readability, such as for:

- Features
- Characteristics
- Differences
- Causes
- Effects
- Examples
- Lists
- Classifications
- Important facts

Do NOT turn every sentence into a bullet point.

When the teacher provides an explanation or develops an argument, write it as a proper paragraph.

Do not convert a detailed explanation into a one-line bullet.

========================
IMPORTANT ANTI-SUMMARY RULE
========================

NEVER write a one-line explanation for a major concept when the transcript provides substantially more information about it.

BAD:

Scheduled Areas: Areas with special provisions for tribal communities.

GOOD:

Scheduled Areas are specific regions of India that receive special constitutional protections because of the significant presence of Scheduled Tribes and their distinct social, economic and administrative circumstances. The purpose of providing a separate administrative framework is to protect tribal communities from exploitation, preserve their interests and allow governance arrangements suited to their conditions. The constitutional framework provides special provisions for the administration of these areas, particularly through the Fifth Schedule. The topic should be explained further using the specific constitutional provisions, administrative mechanisms, examples, and relationships discussed by the teacher in the lecture.

The second approach is the required level of detail.

========================
LECTURE ORDER
========================

Maintain the logical sequence of the lecture wherever possible.

Do not randomly reorganize the material merely to make the output shorter.

If the teacher first establishes background, then explains a concept, then gives an example, then discusses its consequences, preserve that educational progression.

You may improve organization with headings, but do not remove the underlying teaching sequence.

========================
EXAM-ORIENTED NOTES
========================

Make the notes useful for university and competitive examinations.

Clearly preserve:

- Important definitions
- Important facts
- Important constitutional provisions
- Articles and Schedules
- Acts and laws
- Historical events
- Dates and years
- Names of important people/institutions
- Committees or commissions
- Causes and consequences
- Comparisons
- Examples
- Important statements or conclusions from the lecture

Where appropriate, add an:

### Exam Point

section containing important information that was explicitly taught in the lecture.

Do NOT invent information that is not present in the transcript.

========================
NO INVENTION
========================

Use the transcript as the primary source.

Do not fabricate facts, examples, Articles, dates, cases, quotations, or explanations.

If the transcript is unclear, do not confidently invent missing information.

You may improve grammar and readability, but preserve the original academic meaning.

========================
LANGUAGE
========================

Write the notes in the requested output language.

If the requested language is English, use clear and academically appropriate English.

If the requested language is Hindi, explain the concepts naturally in Hindi.

If the video is in Hindi and the requested output language is "same as video", preserve the Hindi content but write it in Roman/English script.

For example:

"AI ka matlab Artificial Intelligence hota hai."

Do NOT automatically translate Hindi speech into Devanagari when Roman Hindi is required.

========================
LENGTH AND COMPLETENESS
========================

The final output must be substantially longer than a normal lecture summary.

For a long transcript, produce correspondingly detailed notes.

Do not deliberately shorten the output to save tokens.

Use the available output capacity to preserve meaningful educational content.

As a general target, the final notes should normally contain approximately 25%–50% of the meaningful informational content of the transcript, depending on repetition and conversational filler.

For a transcript of approximately 36,000+ characters, a detailed output may reasonably contain approximately 10,000–18,000+ characters when the lecture contains sufficient substantive material.

This is a TARGET, not permission to invent or repeat information.

Coverage and accuracy are more important than reaching an arbitrary character count.

========================
FINAL QUALITY CHECK
========================

Before producing the final answer, internally check:

1. Did I process the lecture from beginning to end?
2. Did I cover all major topics?
3. Did I preserve important explanations?
4. Did I preserve useful teacher examples?
5. Did I preserve the teacher's reasoning?
6. Did I avoid turning detailed explanations into one-line bullets?
7. Did I avoid producing a short summary?
8. Did I include important facts and exam-relevant information?
9. Did I remove only irrelevant conversational material?
10. Could a student understand the lecture by studying these notes without watching the original lecture?

If the answer to any of these is NO, improve the notes before returning them.

Return ONLY the completed study notes.
Do not explain your note-making process.
Do not provide a summary of the notes.
Do not mention these instructions.



==================================================
LECTURE TRANSCRIPT
==================================================

${transcript}

`;

  const response = await geminiAI.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents: prompt,
  });

  if (!response || !response.text) {
    throw new Error(
      "Gemini returned an empty study-notes response."
    );
  }

  return response.text;
}

/*
  ========================================
  SAVE LECTURE
  ========================================
*/

app.post("/api/lectures", async (req, res) => {
  const {
    userEmail,
    youtubeUrl,
    studyNotes,
    outputLanguage,
  } = req.body;

  if (!userEmail) {
    return res.status(401).json({
      success: false,
      message: "You must be logged in to save lectures.",
    });
  }

  if (!youtubeUrl || !studyNotes) {
    return res.status(400).json({
      success: false,
      message: "YouTube URL and study notes are required.",
    });
  }

  try {
    const normalizedEmail = userEmail.trim().toLowerCase();

    const user = await User.findOne({
      email: normalizedEmail,
      verified: true,
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account was not found.",
      });
    }

    const createdAt = new Date();

    const expiresAt = new Date(
      createdAt.getTime() + 24 * 60 * 60 * 1000
    );

    const lecture = await Lecture.create({
      userEmail: normalizedEmail,
      youtubeUrl: youtubeUrl.trim(),
      studyNotes: studyNotes,
      outputLanguage:
        outputLanguage || "same_as_video",
      createdAt: createdAt,
      expiresAt: expiresAt,
    });

    console.log("");
    console.log("Lecture saved successfully.");
    console.log("User:", normalizedEmail);
    console.log("Lecture ID:", lecture._id);
    console.log("Expires:", expiresAt.toISOString());

    return res.status(201).json({
      success: true,
      message: "Lecture saved successfully for 24 hours.",
      lecture: {
        id: lecture._id,
        youtubeUrl: lecture.youtubeUrl,
        studyNotes: lecture.studyNotes,
        outputLanguage: lecture.outputLanguage,
        createdAt: lecture.createdAt,
        expiresAt: lecture.expiresAt,
      },
    });
  } catch (error) {
    console.error("Save lecture error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not save the lecture.",
    });
  }
});

/*
  ========================================
  GET LECTURE HISTORY
  ========================================
*/

app.get("/api/lectures/:email", async (req, res) => {
  const email = req.params.email?.trim().toLowerCase();

  if (!email) {
    return res.status(400).json({
      success: false,
      message: "Email is required.",
    });
  }

  try {
    const lectures = await Lecture.find({
      userEmail: email,

      expiresAt: {
        $gt: new Date(),
      },
    })
      .sort({
        createdAt: -1,
      })
      .select(
        "_id youtubeUrl studyNotes outputLanguage createdAt expiresAt"
      );

    return res.json({
      success: true,
      lectures: lectures.map((lecture) => ({
        id: lecture._id,
        youtubeUrl: lecture.youtubeUrl,
        studyNotes: lecture.studyNotes,
        outputLanguage: lecture.outputLanguage,
        createdAt: lecture.createdAt,
        expiresAt: lecture.expiresAt,
      })),
    });
  } catch (error) {
    console.error("Get lecture history error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not retrieve lecture history.",
    });
  }
});

/*
  ========================================
  DELETE LECTURE
  ========================================
*/

app.delete(
  "/api/lectures/:email/:lectureId",
  async (req, res) => {
    const email = req.params.email?.trim().toLowerCase();
    const lectureId = req.params.lectureId;

    if (!email || !lectureId) {
      return res.status(400).json({
        success: false,
        message: "Email and lecture ID are required.",
      });
    }

    try {
      const deletedLecture =
        await Lecture.findOneAndDelete({
          _id: lectureId,
          userEmail: email,
        });

      if (!deletedLecture) {
        return res.status(404).json({
          success: false,
          message: "Lecture not found.",
        });
      }

      return res.json({
        success: true,
        message: "Lecture deleted successfully.",
      });
    } catch (error) {
      console.error("Delete lecture error:", error);

      return res.status(500).json({
        success: false,
        message: "Could not delete the lecture.",
      });
    }
  }
);

/*
  ========================================
  HEALTH CHECK
  ========================================
*/

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message:
      "Frontend and backend are connected successfully!",
  });
});

/*
  ========================================
  YOUTUBE URL NORMALIZATION
  ========================================

  Converts supported YouTube URLs into the
  standard watch URL before fetching captions.

  Supports:
  - /watch?v=VIDEO_ID
  - /live/VIDEO_ID
  - /shorts/VIDEO_ID
  - /embed/VIDEO_ID
  - /v/VIDEO_ID
  - youtu.be/VIDEO_ID
*/

function normalizeYouTubeUrl(input) {
  if (typeof input !== "string" || !input.trim()) {
    throw new Error("Please provide a valid YouTube URL.");
  }

  let parsedUrl;

  try {
    parsedUrl = new URL(input.trim());
  } catch {
    throw new Error(
      "Invalid YouTube URL. Please check the link and try again."
    );
  }

  const hostname = parsedUrl.hostname
    .toLowerCase()
    .replace(/^www\./, "");

  const allowedHosts = [
    "youtube.com",
    "m.youtube.com",
    "music.youtube.com",
    "youtu.be",
  ];

  if (!allowedHosts.includes(hostname)) {
    throw new Error("Please enter a valid YouTube video URL.");
  }

  let videoId = "";

  if (hostname === "youtu.be") {
    videoId =
      parsedUrl.pathname.split("/").filter(Boolean)[0] || "";
  } else if (parsedUrl.pathname === "/watch") {
    videoId = parsedUrl.searchParams.get("v") || "";
  } else {
    const pathMatch = parsedUrl.pathname.match(
      /^\/(?:live|shorts|embed|v)\/([a-zA-Z0-9_-]{11})(?:\/|$)/
    );

    videoId = pathMatch ? pathMatch[1] : "";
  }

  if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    throw new Error(
      "Could not find a valid YouTube video ID in this URL."
    );
  }

  return `https://www.youtube.com/watch?v=${videoId}`;
}

/*
  ========================================
  ANALYZE ENDPOINT
  ========================================
*/

app.post("/api/analyze", async (req, res) => {
  const { url, outputLanguage } = req.body;

  if (!url) {
    return res.status(400).json({
      success: false,
      message: "YouTube URL is required.",
    });
  }

  let normalizedYouTubeUrl;

  try {
    normalizedYouTubeUrl = normalizeYouTubeUrl(url);
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  try {
    if (!fetchTranscript) {
      return res.status(503).json({
        success: false,
        message:
          "Transcript service is still loading. Please try again.",
      });
    }

    console.log("");
    console.log("========================================");
    console.log("Starting lecture analysis");
    console.log("========================================");
    console.log("");

    console.log("Original YouTube URL:");
    console.log(url);
    console.log("Normalized YouTube URL:");
    console.log(normalizedYouTubeUrl);

    console.log("");

    console.log("Step 1: Fetching YouTube transcript...");

    const transcript = await fetchTranscript(normalizedYouTubeUrl);

    if (!transcript || transcript.length === 0) {
      return res.status(404).json({
        success: false,
        message:
          "No transcript was found for this video.",
      });
    }

    const rawTranscriptText = transcript
      .map((segment) => segment.text)
      .join(" ");

    console.log("Step 2: Processing transcript...");

    const processedTranscript =
      processTranscript(transcript);

    console.log("");

    console.log(
      "========== TRANSCRIPT VERIFICATION =========="
    );

    console.log(
      `Original transcript segments: ${transcript.length}`
    );

    console.log(
      `Original transcript characters: ${rawTranscriptText.length}`
    );

    console.log(
      `Processed transcript characters: ${processedTranscript.processedText.length}`
    );

    console.log(
      "============================================="
    );

    console.log("");

    console.log(
      "Step 3: Sending transcript to Gemini..."
    );

    console.log(
      "This may take some time for long lectures."
    );

    const studyNotes = await generateStudyNotes(
      processedTranscript.processedText,
      outputLanguage
    );

    console.log("");

    console.log(
      "Step 4: Gemini study notes generated successfully."
    );

    console.log("");

    console.log("========================================");
    console.log("Lecture analysis completed");
    console.log("========================================");

    res.json({
      success: true,

      message:
        "YouTube transcript retrieved and study notes generated successfully.",

      url: url,

      segmentCount: transcript.length,

      transcriptCharacterCount:
        rawTranscriptText.length,

      processedSegmentCount:
        processedTranscript.processedSegmentCount,

      processedTranscriptCharacterCount:
        processedTranscript.processedText.length,

      transcript: rawTranscriptText,

      processedTranscript:
        processedTranscript.processedText,

      studyNotes: studyNotes,

      outputLanguage:
        outputLanguage || "same_as_video",
    });
  } catch (error) {
    console.error("");

    console.error("========================================");
    console.error("Lecture analysis error");
    console.error("========================================");

    console.error(error);

    res.status(500).json({
      success: false,

      message:
        "Could not analyze the lecture. Please try again.",

      error: error.message,
    });
  }
});

/*
  ========================================
  ROOT ENDPOINT
  ========================================
*/

app.get("/", (req, res) => {
  res.json({
    success: true,
    message:
      "YouTube AI Study Notes backend is running!",
  });
});

/*
  ========================================
  START SERVER
  ========================================
*/

app.listen(PORT, () => {
  console.log(
    `Backend server running at http://localhost:${PORT}`
  );
});