/*Create a Node.js Express server for an AI-powered interview platform 
with middleware, routes, and MongoDB connection.*/
require('dotenv').config();
console.log('HF_TOKEN present?', process.env.HF_TOKEN ? '✅ YES' : '❌ NO');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const authRoutes = require('./routes/authRoutes');
const interviewRoutes = require('./routes/interviewRoutes');
const resumeRoutes = require('./routes/resumeRoutes');
const videoRoutes = require('./routes/videoRoutes');
const userRoutes = require('./routes/userRoutes');      // new: profile, export, leaderboard
const challengeRoutes = require('./routes/challengeRoutes'); // new: daily challenges
const codingRoutes = require('./routes/codingRoutes'); // ADD THIS LINE HERE (before app is used)

const app = express(); // THIS MUST COME FIRST

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend
app.use(express.static(path.join(__dirname, 'public')));

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/interview', interviewRoutes);
app.use('/api/resume', resumeRoutes);
app.use('/api/video', videoRoutes);
app.use('/api/user', userRoutes);
app.use('/api/challenge', challengeRoutes);
app.use('/api/coding', codingRoutes); // ADD THIS LINE HERE (after app is defined)

// MongoDB connection
if (!process.env.MONGO_URI) {
    console.log("MONGO_URI not found!");
    process.exit(1);
}
mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log("MongoDB Connected"))
    .catch(err => console.log(err));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});