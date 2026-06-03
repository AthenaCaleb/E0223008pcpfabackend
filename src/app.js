import express from 'express';
import cors from 'cors';
import router from './routes/routes.js';

const app = express();

app.use(cors());
app.use(express.json());

// Mount routes under both root and /api for compatibility with any client base URL
app.use('/api', router);
app.use('/', router);

export default app;