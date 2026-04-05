const Groq = require('groq-sdk');

// Initialize Groq
const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY,
});

// Generate Question using Groq - NO FALLBACK, ONLY AI
async function generateQuestion(role, difficulty) {
    const prompt = `You are a technical interviewer at a top tech company (Google, Meta, Amazon). 
Generate ONE unique, challenging, ${difficulty} level interview question for a ${role} developer position.

Requirements:
- Make it practical and job-relevant
- Focus on real-world problem solving
- Keep it concise (under 150 characters)
- Do NOT include any explanations, labels, or markdown
- Output ONLY the question text

Question:`;

    try {
        const completion = await groq.chat.completions.create({
            messages: [{ role: "user", content: prompt }],
            model: "llama-3.3-70b-versatile",
            temperature: 0.8,
            max_tokens: 200,
        });

        let questionText = completion.choices[0]?.message?.content?.trim() || "";

        // Clean up
        questionText = questionText
            .replace(/^["']|["']$/g, '')
            .replace(/\n/g, ' ');

        if (!questionText || questionText.length < 10) {
            throw new Error('Invalid question generated');
        }

        console.log(`✅ Groq AI generated question for ${role}`);

        return {
            type: 'text',
            question: questionText,
            skill: role,
            difficulty: difficulty,
            hint: `Think about ${role} best practices and real-world scenarios.`
        };

    } catch (error) {
        console.error('❌ Groq API Error:', error.message);
        throw new Error(`Failed to generate question: ${error.message}`);
    }
}

// Evaluate Answer using Groq - NO FALLBACK
async function evaluateAnswer(question, answer) {
    const prompt = `You are a strict technical interviewer. Evaluate this candidate's answer.

Question: "${question}"
Candidate's Answer: "${answer}"

Rate from 1 to 10 (10 being perfect, 1 being completely wrong).
Provide specific, actionable feedback.

Return ONLY valid JSON in this exact format (no other text):
{
  "score": number,
  "feedback": "specific constructive feedback (max 100 words)"
}`;

    try {
        const completion = await groq.chat.completions.create({
            messages: [{ role: "user", content: prompt }],
            model: "llama-3.3-70b-versatile",
            temperature: 0.5,
            max_tokens: 300,
        });

        const raw = completion.choices[0]?.message?.content?.trim() || "";
        const jsonMatch = raw.match(/\{[\s\S]*\}/);

        if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            return {
                score: Math.min(10, Math.max(1, parsed.score || 5)),
                feedback: parsed.feedback || "Answer evaluated."
            };
        }

        throw new Error('Invalid JSON response');

    } catch (error) {
        console.error('❌ Groq Evaluation Error:', error.message);
        throw new Error(`Failed to evaluate answer: ${error.message}`);
    }
}

// Evaluate Code using Groq - NO FALLBACK
async function evaluateCode(question, code) {
    const prompt = `You are a senior code reviewer. Evaluate this code solution.

Problem: "${question}"
Code:
\`\`\`
${code.substring(0, 1000)}
\`\`\`

Rate from 1 to 10 based on:
- Correctness (does it solve the problem?)
- Efficiency (time/space complexity)
- Code quality (readability, naming, structure)
- Edge cases (does it handle them?)

Return ONLY valid JSON:
{
  "score": number,
  "feedback": "specific feedback (max 100 words)"
}`;

    try {
        const completion = await groq.chat.completions.create({
            messages: [{ role: "user", content: prompt }],
            model: "llama-3.3-70b-versatile",
            temperature: 0.3,
            max_tokens: 300,
        });

        const raw = completion.choices[0]?.message?.content?.trim() || "";
        const jsonMatch = raw.match(/\{[\s\S]*\}/);

        if (jsonMatch) {
            return JSON.parse(jsonMatch[0]);
        }

        throw new Error('Invalid JSON response');

    } catch (error) {
        console.error('❌ Groq Code Evaluation Error:', error.message);
        throw new Error(`Failed to evaluate code: ${error.message}`);
    }
}

module.exports = { generateQuestion, evaluateAnswer, evaluateCode };