import express from 'express';
import serverless from 'serverless-http';
import { apiRouter } from '../../server/apiRouter.ts';

const app = express();
app.use(express.json({ limit: '5mb' }));

// Mount on all possible path prefixes forwarded by Netlify redirects
app.use('/api', apiRouter);
app.use('/.netlify/functions/api', apiRouter);
app.use('/', apiRouter);

export const handler = serverless(app);
