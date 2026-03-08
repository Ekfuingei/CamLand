/**
 * CamLand API - Express app (exported for testing)
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { authRouter } from './routes/auth.js';
import { parcelsRouter } from './routes/parcels.js';
import { usersRouter } from './routes/users.js';
import { transactionsRouter } from './routes/transactions.js';
import { paymentsRouter } from './routes/payments.js';
import { documentsRouter } from './routes/documents.js';
import { salesRouter } from './routes/sales.js';
import { disputesRouter } from './routes/disputes.js';
import { inheritanceRouter } from './routes/inheritance.js';
import { leasesRouter } from './routes/leases.js';
import { mortgagesRouter } from './routes/mortgages.js';
import { willsRouter } from './routes/wills.js';
import { taxRouter } from './routes/tax.js';
import { verificationRouter } from './routes/verification.js';
import { ussdRouter } from './routes/ussd.js';
import { healthRouter } from './routes/health.js';
import { communityMappingRouter } from './routes/community-mapping.js';
import { droneSurveysRouter } from './routes/drone-surveys.js';
import { witnessChainRouter } from './routes/witness-chain.js';
import { preDigitizationRouter } from './routes/pre-digitization.js';
import { diasporaRouter } from './routes/diaspora.js';
import { digitizationRouter } from './routes/digitization.js';
import { trustGradeRouter } from './routes/trust-grade.js';
import { whatsappRouter } from './routes/whatsapp.js';
import { satelliteRouter } from './routes/satellite.js';
import { assistantRouter } from './routes/assistant.js';
import { dgiRouter } from './routes/dgi.js';
import { whistleblowerRouter } from './routes/whistleblower.js';
import { gisExportRouter } from './routes/gis-export.js';
import { videoVerificationRouter } from './routes/video-verification.js';
import { graphqlHandler } from './graphql/index.js';
import { bankApiRouter } from './routes/bank-api.js';
import { landPriceIndexRouter } from './routes/land-price-index.js';
import { fieldSurveysRouter } from './routes/field-surveys.js';

export const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN ?? '*' }));
app.use(express.json());

app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/parcels', parcelsRouter);
app.use('/api/users', usersRouter);
app.use('/api/transactions', transactionsRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/sales', salesRouter);
app.use('/api/disputes', disputesRouter);
app.use('/api/inheritance', inheritanceRouter);
app.use('/api/leases', leasesRouter);
app.use('/api/mortgages', mortgagesRouter);
app.use('/api/wills', willsRouter);
app.use('/api/tax', taxRouter);
app.use('/api/verification', verificationRouter);
app.use('/api/ussd', ussdRouter);
app.use('/api/community-mapping', communityMappingRouter);
app.use('/api/drone-surveys', droneSurveysRouter);
app.use('/api/witness-chain', witnessChainRouter);
app.use('/api/pre-digitization', preDigitizationRouter);
app.use('/api/diaspora', diasporaRouter);
app.use('/api/digitization', digitizationRouter);
app.use('/api/trust-grade', trustGradeRouter);
app.use('/api/whatsapp', whatsappRouter);
app.use('/api/satellite', satelliteRouter);
app.use('/api/assistant', assistantRouter);
app.use('/api/dgi', dgiRouter);
app.use('/api/whistleblower', whistleblowerRouter);
app.use('/api/gis', gisExportRouter);
app.use('/api/video-verification', videoVerificationRouter);
app.use('/api/bank', bankApiRouter);
app.use('/api/land-price-index', landPriceIndexRouter);
app.use('/api/field-surveys', fieldSurveysRouter);
app.all('/graphql', graphqlHandler);

app.get('/', (_req, res) => {
  res.json({
    name: 'CamLand API',
    version: '1.0.0',
    docs: '/api/health',
  });
});
