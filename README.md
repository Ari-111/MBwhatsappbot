# whatsapp-bot

Self-contained Node.js + Express backend that receives WhatsApp messages via the Meta Cloud API and replies using the same AI model and system prompt as the Moneybh.ai web app.

## Architecture

```
WhatsApp User
     │
     ▼
Meta Cloud API
     │  POST /webhook  (X-Hub-Signature-256 verified)
     ▼
Express Server (this service)
     │
     ├─► 200 OK immediately (< 100 ms, within Meta's 2-second SLA)
     │
     └─► async:
          │
          ├─ Dedup by wa_message_id (MongoDB)
          ├─ Upsert user in wa_users
          ├─ Load last 20 messages from wa_messages
          ├─ Call OpenAI gpt-4.1-mini
          ├─ Save assistant reply to wa_messages
          └─ POST reply to Meta Cloud API → WhatsApp User
```

## Setup

### 1. Install dependencies

```bash
cd whatsapp-bot
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Fill in all values in `.env`:

| Variable | Where to find it |
|---|---|
| `MONGODB_URI` | Same connection string used by the web app |
| `OPENAI_API_KEY` | Same key used by the web app |
| `META_VERIFY_TOKEN` | Any string you choose — you'll enter this in the Meta dashboard |
| `META_APP_SECRET` | Meta App Dashboard → App Settings → Basic → App Secret |
| `META_PHONE_NUMBER_ID` | Meta App Dashboard → WhatsApp → API Setup → Phone Number ID |
| `META_ACCESS_TOKEN` | Generate a permanent System User token (see below) |

### 3. Generate a permanent Meta access token

1. Go to [Meta Business Manager](https://business.facebook.com) → Settings → System Users
2. Create a System User with Admin role
3. Add your WhatsApp app to that user
4. Click **Generate Token** → select your app → grant `whatsapp_business_messaging` permission
5. Copy the token — it does not expire

### 4. Configure the Meta webhook

1. In your Meta App Dashboard → WhatsApp → Configuration
2. Set **Callback URL** to `https://your-domain.com/webhook`
3. Set **Verify Token** to the same value as `META_VERIFY_TOKEN` in your `.env`
4. Click Verify & Save — the server must be running and publicly accessible
5. Subscribe to the **messages** webhook field

For local development, expose the server via [ngrok](https://ngrok.com):
```bash
ngrok http 3002
# Use the https://xxxx.ngrok.io/webhook URL in Meta dashboard
```

## Running

```bash
# Development (auto-restart on file changes — Node 18+)
npm run dev

# Production
npm start
```

Expected startup output:
```
[INFO] MongoDB connected successfully
[INFO] WhatsApp bot listening on port 3002
```

## MongoDB collections

This service creates two new collections in the same MongoDB cluster as the web app. They are isolated and do not touch any existing collections.

### `wa_users`
| Field | Type | Notes |
|---|---|---|
| `phone` | String | WhatsApp phone number (e.g. `919876543210`) |
| `profileName` | String | Display name from Meta webhook |
| `messageCount` | Number | Incremented on every processed message |
| `profileJson` | Object | Reserved for future memory/profile feature |
| `createdAt` | Date | Auto |
| `updatedAt` | Date | Auto |

### `wa_messages`
| Field | Type | Notes |
|---|---|---|
| `phone` | String | WhatsApp phone number |
| `role` | String | `user` or `assistant` |
| `content` | String | Message text |
| `wa_message_id` | String | Meta's message ID — unique index for dedup (inbound only) |
| `timestamp` | Date | Message timestamp |
| `createdAt` | Date | Auto |
| `updatedAt` | Date | Auto |

## Decisions & deviations from original spec

| Spec | Implementation | Reason |
|---|---|---|
| "OpenAI GPT-4o" | `gpt-4.1-mini` | Matches the actual model used across the web app codebase |
| `PORT=3001` | Default `PORT=3002` | `chat-server/` already runs on 3001; configurable via env |
| "copy system prompt from /api/chat" | Copied verbatim from `app/api/getagent/systemPrompt.ts` | The actual prompt lives here, not at `/api/chat` |
| Tools (market data, stock analysis) | Deferred to Phase 2 | WhatsApp text channel cannot render widget/graph blocks |
| Memory system (Gemini embeddings) | Deferred to Phase 2 | Requires Gemini API + vector index; `profileJson` field reserved |

## Phase 2 roadmap

- **Tool calling**: Reuse `app/api/getagent/tools.ts` + tool handler map; return plain text summaries instead of blocks
- **Memory**: Connect to the existing `memories` collection using the same `extractAndSaveMemory` + `searchMemories` logic
- **Media messages**: Handle image, audio, document message types
- **Rate limiting**: Per-phone request throttle to prevent abuse
- **Multi-worker safety**: Dedup is DB-level (unique index on `wa_message_id`), so horizontal scaling is safe

## Troubleshooting

**Webhook verification fails (403)**
- Check `META_VERIFY_TOKEN` matches exactly what you entered in the Meta dashboard
- The server must be running and reachable at the callback URL before you click Verify in Meta

**Signature mismatch (401)**
- Check `META_APP_SECRET` is the App Secret (not the access token)
- Ensure the raw body is being captured before JSON parsing — the `express.json({ verify })` in `index.js` handles this

**Messages not saving / MongoDB errors**
- Check `MONGODB_URI` is set and points to the correct cluster
- The service creates collections automatically on first write

**24-hour messaging window**
- WhatsApp only allows free-form text replies within 24 hours of the user's last message
- Outside that window you must use approved Message Templates; this service does not implement templates (Phase 2)

## Deployment

This service is a persistent Node.js process — it cannot run on Vercel (serverless).

Recommended platforms:
- **Railway** — `npm start` as start command, set env vars in dashboard
- **Render** — Web Service, same setup
- **Fly.io** — `fly launch` from this directory
- **Same VPS as chat-server** — run with PM2: `pm2 start index.js --name whatsapp-bot`

Port 3002 is the default. Set `PORT` in your deployment environment if a different port is required.
