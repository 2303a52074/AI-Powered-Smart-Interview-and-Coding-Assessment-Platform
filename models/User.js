/*Design a Mongoose schema for user authentication including name, email, password, and role*/

const mongoose = require('mongoose');
const UserSchema = new mongoose.Schema({
    name: String,
    email: { type: String, unique: true },
    password: String,
    role: { type: String, default: "user" },
    xp: { type: Number, default: 0 },
    level: { type: Number, default: 1 },
    streak: { type: Number, default: 0 },
    lastPractice: Date,
    theme: { type: String, default: 'dark' },        
    publicProfile: { type: Boolean, default: false },  
    github: {                                           
        username: String,
        repos: Array,
        languages: Object
    },
    googleCalendarConnected: Boolean,                  // for calendar integration
    calendarRefreshToken: String
});

module.exports = mongoose.model('User', UserSchema);