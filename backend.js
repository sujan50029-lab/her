const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true
})
.then(() => console.log('✅ Connected to MongoDB'))
.catch((err) => console.error('❌ MongoDB connection error:', err));

// ========== SCHEMAS ==========

// Visit Counter Schema
const visitSchema = new mongoose.Schema({
    count: {
        type: Number,
        default: 0
    },
    sessions: [{
        entryTime: {
            type: Date,
            required: true
        },
        exitTime: {
            type: Date,
            default: null
        },
        duration: {
            type: Number, // in seconds
            default: null
        }
    }],
    lastUpdated: {
        type: Date,
        default: Date.now
    }
});

// Response Schema
const responseSchema = new mongoose.Schema({
    message: {
        type: String,
        required: true
    },
    timestamp: {
        type: Date,
        default: Date.now
    },
    ipAddress: String,
    userAgent: String
});

const Visit = mongoose.model('Visit', visitSchema);
const Response = mongoose.model('Response', responseSchema);

// ========== ROUTES ==========

// Health check
app.get('/', (req, res) => {
    res.render('index.html');
});

// Track entry
app.post('/api/visit/entry', async (req, res) => {
    try {
        let visit = await Visit.findOne();
        
        if (!visit) {
            visit = new Visit();
        }
        
        visit.count += 1;
        visit.sessions.push({
            entryTime: new Date(new Date().getTime() + (5.5 * 60 * 60 * 1000))
        });
        visit.lastUpdated = new Date(new Date().getTime() + (5.5 * 60 * 60 * 1000));
        
        await visit.save();
        
        // Return session index to track this specific session
        const sessionIndex = visit.sessions.length - 1;
        
        res.json({ 
            success: true, 
            sessionId: sessionIndex,
            entryTime: visit.sessions[sessionIndex].entryTime
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Track exit
app.post('/api/visit/exit', async (req, res) => {
    try {
        const { sessionId } = req.body;
        
        const visit = await Visit.findOne();
        
        if (!visit || !visit.sessions[sessionId]) {
            return res.status(404).json({ error: 'Session not found' });
        }
        
        const session = visit.sessions[sessionId];
        const exitTime = new Date(new Date().getTime() + (5.5 * 60 * 60 * 1000));
        const duration = Math.floor((exitTime - session.entryTime) / 1000); // in seconds
        
        session.exitTime = exitTime;
        session.duration = duration;
        visit.lastUpdated = new Date(new Date().getTime() + (5.5 * 60 * 60 * 1000));
        
        await visit.save();
        
        res.json({ 
            success: true, 
            duration,
            exitTime 
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get visit count (optional - for viewing stats)
app.get('/api/visit', async (req, res) => {
    try {
        const visit = await Visit.findOne();
        res.json({ 
            success: true,
            count: visit ? visit.count : 0,
            sessions: visit ? visit.sessions : [],
            lastUpdated: visit ? visit.lastUpdated : null
        });
    } catch (error) {
        console.error('Error fetching visit count:', error);
        res.status(500).json({ 
            success: false,
            error: 'Failed to fetch visit count'
        });
    }
});

// Save response
app.post('/api/response', async (req, res) => {
    try {
        var { message, timestamp } = req.body;
        console.log(req.body);
        if (!message) {
            return res.status(400).json({ 
                success: false,
                error: 'Message is required'
            });
        }

        const now = new Date();
        timestamp = new Date(now.getTime() + (5.5 * 60 * 60 * 1000));
        const newResponse = new Response({
            message: message,
            timestamp: timestamp || Date.now(),
            ipAddress: req.ip || req.connection.remoteAddress,
            userAgent: req.get('user-agent')
        });

        await newResponse.save();

        res.json({ 
            success: true,
            id: newResponse._id
        });
    } catch (error) {
        console.error('Error saving response:', error);
        res.status(500).json({ 
            success: false,
            error: 'Failed to save response'
        });
    }
});

// Get all responses (protected route - for you to view)
app.get('/api/responses', async (req, res) => {
    try {
        const responses = await Response.find().sort({ timestamp: -1 });
        res.json({ 
            success: true,
            count: responses.length,
            responses: responses
        });
    } catch (error) {
        console.error('Error fetching responses:', error);
        res.status(500).json({ 
            success: false,
            error: 'Failed to fetch responses'
        });
    }
});

// Delete a response (optional - for management)
app.delete('/api/response/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await Response.findByIdAndDelete(id);
        res.json({ 
            success: true,
            message: 'Response deleted successfully'
        });
    } catch (error) {
        console.error('Error deleting response:', error);
        res.status(500).json({ 
            success: false,
            error: 'Failed to delete response'
        });
    }
});

// ========== SERVER START ==========
app.listen(PORT, () => {
    console.log(`🚀 Server is running on port ${PORT}`);
    console.log(`📍 API URL: http://localhost:${PORT}`);
});