const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const Interview = require('../models/Interview');
const { generateQuestion, evaluateAnswer } = require('../utils/aiService');

const router = express.Router();

// Helper: Delay between requests (avoid rate limits)
function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ================= STANDARD INTERVIEW =================
router.post('/generate', authMiddleware, async (req, res) => {
    const { role, difficulty = 'medium' } = req.body;
    
    try {
        const questions = [];
        
        // Generate 5 questions with 2-second delay between each
        for (let i = 0; i < 5; i++) {
            const q = await generateQuestion(role, difficulty);
            questions.push(q);
            if (i < 4) await delay(2000); // Wait 2 seconds between questions
        }
        
        res.json({ questions });
        
    } catch (error) {
        console.error('Generate error:', error);
        res.status(500).json({ 
            message: 'Failed to generate questions. Please try again.', 
            error: error.message 
        });
    }
});

// ================= EVALUATE SINGLE ANSWER =================
router.post('/evaluate', authMiddleware, async (req, res) => {
    const { answer, questionObj } = req.body;
    
    try {
        const result = await evaluateAnswer(questionObj.question, answer);
        res.json(result);
    } catch (error) {
        console.error('Evaluate error:', error);
        res.status(500).json({ 
            message: 'Failed to evaluate answer. Please try again.',
            error: error.message 
        });
    }
});

// ================= SAVE INTERVIEW =================
router.post('/save', authMiddleware, async (req, res) => {
    const { role, difficulty, totalScore, answers } = req.body;
    
    try {
        const newInterview = new Interview({
            userId: req.user.id,
            role: role || 'general',
            difficulty: difficulty || 'medium',
            totalScore: totalScore || 0,
            answers: answers || []
        });
        
        await newInterview.save();
        res.json({ message: 'Interview saved successfully', score: totalScore });
    } catch (error) {
        console.error('Save error:', error);
        res.status(500).json({ message: 'Failed to save interview', error: error.message });
    }
});

// ================= GET HISTORY =================
router.get('/history', authMiddleware, async (req, res) => {
    try {
        const history = await Interview.find({ userId: req.user.id }).sort({ createdAt: -1 });
        res.json(history);
    } catch (error) {
        res.status(500).json({ message: 'Failed to fetch history', error: error.message });
    }
});

// ================= EXAM MODE =================
router.post('/exam', authMiddleware, async (req, res) => {
    const { role, difficulty = 'medium' } = req.body;
    
    try {
        const mcqQuestions = [
            { type: 'mcq', question: 'What does HTML stand for?', options: ['Hyper Text Markup Language', 'High Tech Modern Language', 'Hyper Transfer Markup Language', 'Home Tool Markup Language'], answer: 'A' },
            { type: 'mcq', question: 'Which of the following is a JavaScript framework?', options: ['React', 'Django', 'Flask', 'Laravel'], answer: 'A' },
            { type: 'mcq', question: 'What does CSS stand for?', options: ['Creative Style Sheets', 'Computer Style Sheets', 'Cascading Style Sheets', 'Colorful Style Sheets'], answer: 'C' },
            { type: 'mcq', question: 'Which symbol is used for comments in JavaScript?', options: ['<!-- -->', '//', '#', '/* */'], answer: 'B' },
            { type: 'mcq', question: 'What is the correct way to write a JavaScript array?', options: ['var colors = (1: "red", 2: "green")', 'var colors = ["red", "green"]', 'var colors = "red", "green"', 'var colors = 1 = ("red"), 2 = ("green")'], answer: 'B' },
            { type: 'mcq', question: 'How do you create a function in JavaScript?', options: ['function myFunction()', 'def myFunction()', 'create myFunction()', 'function:myFunction()'], answer: 'A' },
            { type: 'mcq', question: 'What does API stand for?', options: ['Application Programming Interface', 'Applied Programming Interface', 'Application Process Interface', 'Applied Process Interface'], answer: 'A' }
        ];
        
        const theoryQuestions = [];
        for (let i = 0; i < 2; i++) {
            const q = await generateQuestion(role, difficulty);
            theoryQuestions.push({ ...q, type: 'text' });
            await delay(2000);
        }
        
        res.json({ questions: [...mcqQuestions, ...theoryQuestions] });
        
    } catch (error) {
        console.error('Exam generation error:', error);
        res.status(500).json({ message: 'Failed to generate exam', error: error.message });
    }
});

// ================= EVALUATE EXAM =================
router.post('/exam/evaluate', authMiddleware, async (req, res) => {
    const { questions, answers } = req.body;
    
    let totalScore = 0;
    const results = [];
    
    for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        const userAnswer = answers[i];
        
        if (q.type === 'mcq') {
            const correct = userAnswer === q.answer;
            const score = correct ? 10 : 0;
            totalScore += score;
            results.push({ correct, score, feedback: correct ? '✅ Correct!' : '❌ Wrong answer' });
        } else {
            try {
                const { score, feedback } = await evaluateAnswer(q.question, userAnswer);
                totalScore += score;
                results.push({ score, feedback });
                await delay(1000);
            } catch (error) {
                results.push({ score: 5, feedback: "Evaluation failed. Please try again." });
            }
        }
    }
    
    const finalScore = Math.round((totalScore / (questions.length * 10)) * 100);
    
    const newInterview = new Interview({
        userId: req.user.id,
        role: 'Exam Mode',
        difficulty: 'medium',
        totalScore: finalScore,
        answers: questions.map((q, i) => ({
            question: q.question,
            answer: answers[i] || '',
            score: results[i].score,
            skill: 'general'
        }))
    });
    
    await newInterview.save();
    res.json({ totalScore: finalScore, results });
});

module.exports = router;