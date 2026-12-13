require("dotenv").config();

const { GoogleGenAI } = require("@google/genai");

async function testGeminiWithRealTranscript() {
  try {
    console.log("========================================");
    console.log("YouTube AI Study Notes - Gemini Test");
    console.log("========================================");

    /*
      Step 1:
      Check whether the Gemini API key is available.
    */
    console.log("");
    console.log("Checking Gemini API key...");

    if (!process.env.GEMINI_API_KEY) {
      throw new Error(
        "GEMINI_API_KEY was not found in the .env file."
      );
    }

    console.log("Gemini API key found.");

    /*
      Step 2:
      Initialize Gemini.
    */
    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });

    /*
      Step 3:
      Use the same YouTube video whose transcript
      we already successfully extracted.
    */
    const youtubeUrl =
      "https://youtu.be/_8xWb-Ozx3k?si=RHsMsKUEdmQeaFno";

    console.log("");
    console.log("Fetching transcript from our backend...");
    console.log(`YouTube URL: ${youtubeUrl}`);

    /*
      Step 4:
      Ask our existing backend to extract the transcript.

      This means we are NOT manually copying the transcript.
      Our actual application pipeline is being tested.
    */
    const transcriptResponse = await fetch(
      "http://localhost:8000/api/analyze",
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          url: youtubeUrl,
        }),
      }
    );

    const transcriptData = await transcriptResponse.json();

    if (!transcriptResponse.ok) {
      throw new Error(
        transcriptData.message ||
          "The backend could not retrieve the transcript."
      );
    }

    /*
      Step 5:
      Verify that we actually received the transcript.
    */
    const fullTranscript = transcriptData.transcript;

    if (!fullTranscript || fullTranscript.length === 0) {
      throw new Error("The backend returned an empty transcript.");
    }

    console.log("");
    console.log("========== TRANSCRIPT RECEIVED ==========");
    console.log(
      `Transcript segments: ${transcriptData.segmentCount}`
    );
    console.log(
      `Transcript characters: ${fullTranscript.length}`
    );
    console.log("=========================================");

    /*
      Step 6:
      For this first Gemini test, we do NOT send the entire
      lecture.

      We select a section from the real transcript so that
      we can carefully inspect whether Gemini preserves the
      teacher's actual explanation.

      Later, the real application will process the complete
      lecture using a proper long-transcript strategy.
    */

    const testSectionLength = 12000;

    const lectureSection = fullTranscript.substring(
      0,
      testSectionLength
    );

    console.log("");
    console.log("========== GEMINI TEST SECTION ==========");
    console.log(
      `Characters sent to Gemini: ${lectureSection.length}`
    );
    console.log("=========================================");

    /*
      Step 7:
      Important prompt design.

      Gemini must ORGANIZE the teacher's content,
      not replace the teacher's explanation with
      generic textbook information.
    */
    const prompt = `
You are an expert academic study-notes generator.

Your job is to transform the following REAL lecture transcript
into detailed and systematic study notes.

The transcript is the PRIMARY SOURCE.

The teacher's explanations, reasoning, examples, comparisons,
definitions, facts, arguments, and conclusions must be preserved.

VERY IMPORTANT:

1. Do NOT replace the teacher's explanation with your own
   generic textbook explanation.

2. Do NOT assume what the teacher "probably meant."

3. Do NOT rewrite the lecture into a generic textbook chapter.

4. Organize and clarify the teacher's actual content while
   preserving its meaning and reasoning.

5. If the teacher explains WHY something is the case, preserve
   that reasoning.

6. If the teacher gives an example, preserve the example when
   it is relevant to the concept.

7. If the teacher makes a comparison, preserve the comparison.

8. If the teacher gives an important fact, constitutional
   provision, article number, definition, exception, cause,
   effect, or explanation, preserve it.

9. Do not remove important academic content merely because it
   appears conversational in the transcript.

10. Ignore greetings, repeated filler words, and unrelated
    conversational material.

11. Do not include unrelated personal stories.

12. If the teacher uses a personal incident specifically as an
    example to explain an academic concept, preserve that
    example.

13. NEVER present information generated independently by you as
    something the teacher said.

14. You MAY add supplementary information when it genuinely
    improves understanding or identifies an important omission.

15. EVERY piece of information that you add independently must
    be placed under a clearly labelled section:

    "AI-Generated Supplementary Information"

16. The AI-generated supplementary section must be separate
    from the teacher-derived notes.

17. If no supplementary information is necessary, do not invent
    any.

18. Do not fabricate facts, examples, explanations, quotations,
    or teacher statements.

19. The notes should be detailed, not a short summary.

20. The notes should be useful for serious exam preparation.

21. Use clear headings and subheadings.

22. Use bullet points where appropriate.

23. Preserve important English technical terms naturally.

24. The output must be clean Markdown.

25. The transcript may contain Hindi, English, and mixed
    Hindi-English speech. Preserve the original language style
    for this test.

CONTENT-PRESERVATION REQUIREMENT:

Before writing the final notes, mentally identify the important
claims and explanations made by the teacher.

For each important concept:

- What did the teacher say?
- What reason did the teacher give?
- What example did the teacher give?
- What conclusion did the teacher make?

Preserve these elements in the notes.

Do not substitute your own knowledge for the teacher's
explanation.

IMPORTANT:

If the teacher's explanation is incomplete, do NOT silently
complete it using your own knowledge.

Instead, preserve what the teacher actually explained.

If additional clarification is genuinely useful, put it only
under:

"AI-Generated Supplementary Information"

and clearly make it separate from the teacher-derived notes.

SOURCE TRANSCRIPT:

${lectureSection}
`;

    console.log("");
    console.log("Sending real transcript section to Gemini...");
    console.log("Please wait...");
    console.log("");

    /*
      Step 8:
      Generate study notes using Gemini.
    */
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
    });

    console.log("");
    console.log("========== GENERATED STUDY NOTES ==========");
    console.log("");
    console.log(response.text);
    console.log("");
    console.log("===========================================");

    console.log("");
    console.log("Gemini test completed successfully.");
  } catch (error) {
    console.error("");
    console.error("Gemini transcript test failed:");
    console.error(error);
  }
}

testGeminiWithRealTranscript();