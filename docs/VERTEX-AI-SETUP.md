# Vertex AI & Gemini Fine-Tuning Setup

CamLand uses Google Gemini for document OCR, citizen assistant, fraud detection, and land valuation. For production, Vertex AI provides enterprise SLA, fine-tuning, and regional deployment.

## Option 1: Gemini API (Current)

- Set `GEMINI_API_KEY` in `.env`
- Uses `@google/generative-ai` package
- Suitable for MVP and development

## Option 2: Vertex AI (Production)

### Prerequisites

- Google Cloud project with Vertex AI API enabled
- Service account with `roles/aiplatform.user`
- `gcloud auth application-default login` or `GOOGLE_APPLICATION_CREDENTIALS`

### Environment Variables

```bash
# Vertex AI
VERTEX_AI_PROJECT="your-gcp-project"
VERTEX_AI_LOCATION="us-central1"
GOOGLE_APPLICATION_CREDENTIALS="/path/to/service-account.json"
```

### Code Integration

```typescript
// packages/ai/src/vertex.ts
import { VertexAI } from '@google-cloud/vertexai';

const vertex = new VertexAI({
  project: process.env.VERTEX_AI_PROJECT,
  location: process.env.VERTEX_AI_LOCATION,
});

const model = vertex.getGenerativeModel({ model: 'gemini-1.5-flash' });
const result = await model.generateContent(prompt);
```

### Fine-Tuning for Cameroonian Documents

1. **Prepare dataset**: Export Cameroonian land documents (Titres Fonciers, Lettres d'Attribution) with ground-truth JSON
2. **Upload to GCS**: `gsutil cp dataset.jsonl gs://camland-finetune/`
3. **Create tuning job**:
   ```bash
   gcloud ai models upload \
     --region=us-central1 \
     --display-name=camland-docs \
     --container-image-uri=us-docker.pkg.dev/vertex-ai/training/pytorch-gpu.1-13:latest
   ```
4. **Fine-tune Gemini** (when supported): Use Vertex AI Model Garden for custom model tuning

### Switching Between Gemini API and Vertex AI

Set `AI_PROVIDER=vertex` to use Vertex AI; otherwise defaults to Gemini API.
