const express = require('express');
const { VM } = require('vm2');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const authMiddleware = require('../middleware/authMiddleware');
const CodingProblem = require('../models/CodingProblem');
const CodeSubmission = require('../models/CodeSubmission');
const User = require('../models/User');

const router = express.Router();
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// ========== SECURE EVALUATE FUNCTION ==========
function evaluateCode(code, testCases) {
    const results = [];
    let allPassed = true;
    let totalExecutionTime = 0;

    // Secure Sandbox Configuration
    const vm = new VM({
        timeout: 2000, // Prevents infinite loops
        sandbox: {},
        fixAsync: false
    });

    for (let i = 0; i < testCases.length; i++) {
        const testCase = testCases[i];
        const startTime = Date.now();
        
        try {
            // Prepare the script: Code + Input + Call to 'solution' function
            const script = `
                ${code}
                const input = ${testCase.input};
                JSON.stringify(solution(input));
            `;

            const rawResult = vm.run(script);
            const actualOutput = JSON.parse(rawResult);
            
            // Handle expected output comparison
            let expectedOutput;
            try {
                expectedOutput = JSON.parse(testCase.expectedOutput);
            } catch {
                expectedOutput = testCase.expectedOutput;
            }

            const passed = JSON.stringify(actualOutput) === JSON.stringify(expectedOutput);
            
            results.push({
                testCaseId: i,
                passed,
                actualOutput: rawResult,
                expectedOutput: testCase.expectedOutput
            });

            if (!passed) allPassed = false;

        } catch (error) {
            results.push({
                testCaseId: i,
                passed: false,
                actualOutput: null,
                error: error.message
            });
            allPassed = false;
        }
        totalExecutionTime += (Date.now() - startTime);
    }
    
    return { allPassed, results, executionTime: totalExecutionTime };
}

// ========== AI CODE ANALYSIS ROUTE ==========
router.post('/analyze', authMiddleware, async (req, res) => {
    const { code, problemTitle, problemDescription } = req.body;

    try {
        const model = genAI.getGenerativeModel({ model: "gemini-pro" });
        const prompt = `
            You are a Senior Technical Interviewer.
            Problem: ${problemTitle}
            Description: ${problemDescription}
            User's Code: ${code}

            Provide a brief review:
            1. Logic Check: Is the approach correct?
            2. Efficiency: Mention Time Complexity (Big O).
            3. Hint: If there is a bug, give a subtle hint without giving the full code.
            Keep it under 150 words.
        `;

        const result = await model.generateContent(prompt);
        res.json({ analysis: result.response.text() });
    } catch (error) {
        res.status(500).json({ message: "AI Analysis failed", error: error.message });
    }
});

// ========== SUBMIT CODE SOLUTION ==========
router.post('/submit/:problemId', authMiddleware, async (req, res) => {
    try {
        const { code, language = 'javascript' } = req.body;
        
        if (!code || code.trim() === '') {
            return res.status(400).json({ message: 'Code cannot be empty' });
        }
        
        const problem = await CodingProblem.findById(req.params.problemId);
        if (!problem) return res.status(404).json({ message: 'Problem not found' });
        
        const { allPassed, results, executionTime } = evaluateCode(code, problem.testCases);
        const score = allPassed ? problem.points : 0;
        
        const submission = new CodeSubmission({
            userId: req.user.id,
            problemId: problem._id,
            code,
            language,
            status: allPassed ? 'accepted' : 'wrong_answer',
            score,
            executionTime,
            testResults: results
        });
        await submission.save();
        
        if (allPassed) {
            const user = await User.findById(req.user.id);
            user.xp = (user.xp || 0) + score;
            user.level = Math.floor(user.xp / 100) + 1;
            await user.save();
        }
        
        res.json({
            status: allPassed ? 'accepted' : 'wrong_answer',
            score,
            results,
            message: allPassed ? "✅ Correct!" : "❌ Failed test cases."
        });
        
    } catch (error) {
        res.status(500).json({ message: 'Submission failed', error: error.message });
    }
});

// ========== GET ALL PROBLEMS ==========
router.get('/problems', authMiddleware, async (req, res) => {
    try {
        const problems = await CodingProblem.find().select('-testCases');
        res.json(problems);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching problems' });
    }
});

module.exports = router;