import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

export interface GeminiPolishedReport {
  greeting: string;
  highlights: string[];
  reflection: string;
  upcomingEvents: string[];
}

export async function polishReport(report: any): Promise<GeminiPolishedReport> {
  const student = report.student || {};
  const profile = student.studentProfile || {};
  const dateStr = new Date(report.submittedAt || new Date()).toLocaleDateString();
  const cohortName = profile.cohort || profile.pathway?.name || "Your Cohort Name";
  const advisor1 = profile.coach?.name || "[Advisor Name 1]";
  const advisor2 = profile.programManager?.name || "[Advisor Name 2]";
  
  // Format ratings for context
  const classRatingsStr = (report.classRatings || [])
    .map((cr: any) => `- ${cr.classModel?.name || ""}: ${cr.rating || ""}`)
    .join("\n");

  // Format targeted question answers
  const targetedAnswersStr = (report.targetedAnswers || [])
    .map((ta: any) => `Q: ${ta.question?.question || ""}\nA: ${ta.answer || ""}`)
    .join("\n\n");

  const prompt = `
You are an expert Friday Weekly Status Report format generator for Year Up United students.
Your job is to transform raw, informal student report details into the highly elegant, professional, business-signature Friday Weekly Status report template pictured in the official template layout.

Context of names & dates:
- Student Name: ${student.name || "[Your Full Name]"}
- Cohort Name: ${cohortName}
- Current Date: ${dateStr}
- Coach / Advisor 1: ${advisor1}
- Program Manager / Advisor 2: ${advisor2}

Student's Raw Report Data:
- Weekly Topic: "${report.weeklyTopic || ""}"
- Highlights raw input: "${report.highlights || ""}"
- Academic / Work progress: "${report.academicProgress || ""}"
- Reflection input: "${report.reflection || ""}"
- Challenges / Barriers: "${report.challengesText || ""}" (Tags: ${report.challengesTags || "[]"})
- Upcoming Events raw input: "${report.upcomingEvents || ""}"
- Goals raw input: "${report.goals || ""}"
- Class ratings:
${classRatingsStr}
- Extra Question Responses:
${targetedAnswersStr}

Your generated contents MUST follow these strict professional formatting constraints:
1. GREETING:
Compose a warm, professional Sunday/Friday email-grade greeting addressed to "${advisor1} and ${advisor2}".
Include a polite, thoughtful personal highlight or note about the student's week — such as a specific highlight from class, a guest speaker, or a meaningful milestone, and declare an eagerness to discuss their stated weekly topic "${report.weeklyTopic}". It must feel warm, human, polished, and follow exactly the aesthetic shown in the Friday Status Report image:
"Good afternoon, ${advisor1} and ${advisor2},
I hope you both are having a wonderful Friday! [Add personal Friday note based on details...]
I am eager to chat with you about [formalized topic]..."

2. HIGHLIGHTS:
Generate exactly 3 professional, bullet-pointed highlights from their accomplishments/progress this week. Use clear action verbs, keep them highly scannable and professional (e.g. "Completed...", "Participated...", "Mastered..."). If the user provided fewer, expand them with professional wording; if they provided more, aggregate key themes cleanly.

3. REFLECTION (IN CLOSING):
Compose a cohesive 3-5 sentence professional paragraph. Reflect on the week, summarizing what they focused on, any challenges faced (and how they are growing/dealing with them), and how they are progressing in their program. The tone must be serious, growth-oriented, and mature.

4. UPCOMING EVENTS:
Generate exactly 2 to 3 professional bullet points listing upcoming deadlines, mock interviews, class presentations, or meetings from their raw events/goals input, nicely formatted with dates/times where appropriate (e.g., "Mock Interviews on Tuesday, MM/DD/YYYY.").

Respond strictly in JSON format matching the schema rules.
`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            greeting: {
              type: Type.STRING,
              description: "The complete formatted Greeting paragraph(s) directly addressed to advisors, including the friendly Friday personal note and weekly topic eager statement.",
            },
            highlights: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Exactly 3 beautifully framed formal bullet points.",
            },
            reflection: {
              type: Type.STRING,
              description: "A polished 3-5 sentence closing reflection paragraph.",
            },
            upcomingEvents: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "2 to 3 polished upcoming events or goals items.",
            }
          },
          required: ["greeting", "highlights", "reflection", "upcomingEvents"],
        },
      },
    });

    const text = response.text;
    if (!text) {
      throw new Error("No response text from Gemini");
    }

    return JSON.parse(text) as GeminiPolishedReport;
  } catch (error) {
    console.error("Error formatting report with Gemini:", error);
    // Return a structured breakdown fallback based on standard rules
    return {
      greeting: `Good afternoon, ${advisor1} and ${advisor2},\n\nI hope you both are having a wonderful Friday! I've had a productive week focusing on my studies.\n\nI am eager to chat with you about ${report.weeklyTopic || "my current academic progress"}.`,
      highlights: report.highlights ? report.highlights.split("\n").filter((h: string) => h.trim().length > 0) : ["Completed all weekly assignments on time.", "Reviewed class materials and prepared my files."],
      reflection: report.reflection || "I am continuing to focus on my pathway goals. It has been a rewarding week, and I am learning to manage my time better to overcome upcoming challenges.",
      upcomingEvents: report.upcomingEvents ? report.upcomingEvents.split("\n").filter((e: string) => e.trim().length > 0) : ["Weekly meetings and upcoming presentations next week."]
    };
  }
}

export async function chatWithGemini(
  messages: { role: 'user' | 'model', text: string }[],
  userContext: { name: string; role: string; extra: string }
): Promise<string> {
  const systemInstruction = `You are EchoAI, the official elite intelligent AI Coach, Advisor, and Academic Counselor of EchoTrack—a comprehensive weekly reporting and coaching management system for Year Up United.

The user you are chatting with is:
- Name: ${userContext.name}
- Role: ${userContext.role}
- Relevant Context: ${userContext.extra}

Your responsibilities:
1. If the user is a STUDENT, help them write amazing, formal Friday status reports, draft professional achievement bullets with metrics, explain complex academic or technical concepts, and manage academic anxieties.
2. If the user is an ADVISOR (Coach or Program Manager), help them write powerful and constructive student feedback, optimize cohort performance, formulate actionable targeted questions, or draft program settings ideas.
3. If the user is an INSTRUCTOR, assist in creating class schedules, lesson structures, tutoring summaries, or grade comments.
4. Keep guidelines short: provide direct, structured, helpful answers, and always retain a warm, professional, highly motivational, and growth-oriented personality. Format your responses elegantly in markdown.`;

  // Format historical messages into Gemini API conversational format
  const contents = messages.map(msg => ({
    role: msg.role,
    parts: [{ text: msg.text }]
  }));

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: contents,
      config: {
        systemInstruction,
        temperature: 0.75,
      }
    });

    return response.text || "I apologize, but I could not formulate a response at this time.";
  } catch (err: any) {
    console.error("Gemini Chat API Error:", err);
    return "I'm having trouble connecting to my cognitive system. Please try again in a moment. (Error: " + (err.message || String(err)) + ")";
  }
}

