# RentOps — AI-Powered Property Maintenance Automation Platform (Kenyan MVP)

RentOps is a functional Minimum Viable Product (MVP) designed for the Kenyan rental market. It automates property maintenance triage and dispatching using LLM categorization and location-based matching:

```
[Tenant SMS / WhatsApp] 
        │ (e.g. Swahili / Sheng "Sinki ya jikoni inaleak...")
        ▼
[Express Webhook Endpoint]
        │
        ▼
[AI Categorization Service (OpenAI gpt-4o-mini)]
        │ ── Categorizes issue (PLUMBING, ELECTRICAL, etc.)
        │ ── Evaluates urgency score (1-5)
        │ ── Translates Swahili/Sheng complaint to Standard English
        ▼
[Proximity Matching Engine]
        │ ── Queries active artisans for the matching skill
        │ ── Computes distance via Nairobi proximity matrix (Kilimani, Westlands, Roysambu...)
        │ ── Ranks artisans by Proximity (closest) & Trust Score (highest)
        ▼
[Automatic Dispatch & Status Update]
        │ ── Creates issue & sets status to 'ASSIGNED'
        │ ── Simulates WhatsApp alert to matched Fundi (Artisan)
```

---

## 🛠️ Technology Stack

- **Backend**: Node.js & Express (TypeScript compiled/run natively with `tsx`).
- **Database**: SQLite with **Prisma ORM** for fully-typed, reliable queries.
- **AI Integration**: OpenAI SDK (`gpt-4o-mini`) using Structured Outputs (`json_schema`). Includes a local keyword fallback parser if no API key is set.
- **Frontend**: Clean single-page dashboard styled with Tailwind CSS, Plus Jakarta Sans, and Lucide icons, serving simulators for Tenants, Landlords, and Artisans.

---

## 📂 Project Structure

- `prisma/schema.prisma` — Prisma SQLite database models.
- `src/db.ts` — Global Prisma Client singleton.
- `src/seed.ts` — Script to populate the database with Kenyan landlords, tenants, properties, and artisans.
- `src/ai.ts` — AI categorization & translation service (OpenAI SDK + local regex keyword parser fallback).
- `src/matching.ts` — Proximity-based matching engine utilizing a Nairobi area distance matrix.
- `src/server.ts` — REST API routes for webhook, status updates, and config, serving static web page files.
- `public/` — Frontend simulator client (HTML dashboard + JS logic).
- `.env` — Environment configuration.

---

## 💾 Database Schema

The database contains the following relations:
1. **Landlord**
   - Has many Properties.
2. **Property**
   - Belongs to a Landlord.
   - Has many Tenants.
   - Stores `locationName` (e.g., Kilimani, Roysambu, Westlands) and `informalLandmarks` (directions/guides).
3. **Tenant**
   - Belongs to a Property.
   - Has many MaintenanceIssues.
   - Identified uniquely by `phone`.
4. **Artisan / Fundi**
   - Filtered by `skillCategory` (`PLUMBING`, `ELECTRICAL`, `APPLIANCE`, `STRUCTURAL`).
   - Evaluated on `isActive` and `trustScore` (0.0 to 5.0).
   - Located at `locationBase`.
5. **MaintenanceIssue**
   - Links a Tenant to an Artisan (optional, can be null if unassigned).
   - Stores `rawComplaint` (original message), `aiCategory`, `aiUrgency` (1-5), and `englishSummary` (translated details).
   - Status transitions: `PENDING` ➔ `ASSIGNED` ➔ `IN_PROGRESS` ➔ `RESOLVED`.

---

## ⚙️ Setup and Installation

### 1. Install Dependencies
Make sure you have Node.js (v18+) and npm installed. Run:
```bash
npm install
```

### 2. Configure Environment Variables
Create or open the `.env` file in the project root:
```env
PORT=3000
DATABASE_URL="file:./dev.db"
OPENAI_API_KEY="your-openai-api-key-here"
```
> 💡 **No OpenAI Key?** If you leave `OPENAI_API_KEY` blank, the platform automatically falls back to the custom local keyword parser (supporting common Kenyan Swahili/Sheng terms). It will work out of the box!

### 3. Initialize & Migrate the Database
Run Prisma migrations to create the local SQLite database and auto-generate type clients:
```bash
npx prisma migrate dev --name init
```

### 4. Seed the Database
Seed the database with mock Kenyan data:
```bash
npm run prisma:seed
```

---

## 🚀 Running the Application

Start the Express development server with live watch tracking:
```bash
npm run dev
```

The server will spin up:
- **Dashboard UI**: [http://localhost:3000](http://localhost:3000)
- **API Base**: `http://localhost:3000/api`

---

## 🧪 Simulation Flow & Endpoints

Open the dashboard in your browser and test the core flows across the three columns:

### 1. Tenant Simulator (Left Column)
- Select a tenant from the list (e.g., Kevo Mwangi in Kilimani, Amani Achieng in Westlands, or Joy Mutua in Roysambu).
- Select one of the quick Sheng/Swahili presets or write custom text, e.g.:
  > *"Sinki ya jikoni inaleak na kuna maji kila mahali"* (Plumbing - Kilimani)
- Click **Send via WhatsApp**. This triggers a `POST` request to the WhatsApp Webhook endpoint `/api/webhook/tenant-message`.
- **Backend Action**:
  - Validates the tenant phone.
  - Translates the text into standard English, categorizes it, and calculates urgency.
  - Looks up the nearest active plumber to Kilimani (Moses 'Maji' Omondi, base: Kilimani).
  - Assigns Moses Omondi, sets status to `ASSIGNED`, and records the issue.

### 2. Landlord Dashboard (Middle Column)
- Instantly displays the new card showing:
  - AI translation: *"Kitchen sink is leaking heavily, causing flooding in the area."*
  - Urgency level badge: `4/5 High`.
  - Category: `PLUMBING`.
  - Assigned Fundi details: Moses 'Maji' Omondi, trust rating `4.8`.
  - Current status: `ASSIGNED`.

### 3. Artisan Simulator (Right Column)
- Select the assigned artisan (e.g. *Moses 'Maji' Omondi*) from the dropdown.
- An incoming WhatsApp notification card immediately populates on their mock screen.
- Click **Accept Job**: Triggers a `POST` request to `/api/artisan/update-status` (setting status to `IN_PROGRESS`). The Landlord panel updates in real-time.
- Click **Mark Resolved**: Triggers another status update (setting status to `RESOLVED`). The job is cleared from the artisan's list, and stats recalculate.
