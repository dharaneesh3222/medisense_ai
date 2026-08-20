require('dotenv').config();
const express = require('express');
const path = require('path');
const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Routes
const diagnosisRouter = require('./routes/diagnosis');
app.use('/api', diagnosisRouter);

app.listen(port, () => {
    console.log(`MediSense AI server running at http://localhost:${port}`);
});
