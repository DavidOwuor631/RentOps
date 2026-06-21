import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { db } from "./db.js";
import { categorizeComplaint } from "./ai.js";
import { matchArtisan } from "./matching.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS and JSON body parsing
app.use(cors());
app.use(express.json());

// Serve frontend static assets from public folder
// If running from root, 'public' is adjacent to 'src'.
app.use(express.static(path.join(__dirname, "../public")));

/**
 * GET /api/config
 * Exposes system config metadata (e.g. if OpenAI key is supplied).
 */
app.get("/api/config", (req, res) => {
  res.json({
    hasOpenAiKey: !!process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim() !== ""
  });
});

/**
 * GET /api/tenants
 * Lists all mock tenants with their associated property details for the Tenant Simulator selection dropdown.
 */
app.get("/api/tenants", async (req, res) => {
  try {
    const tenants = await db.tenant.findMany({
      include: {
        property: true
      }
    });
    res.json(tenants);
  } catch (error: any) {
    console.error("Error fetching tenants:", error);
    res.status(500).json({ error: "Failed to fetch tenants", details: error.message });
  }
});

/**
 * GET /api/artisans
 * Lists all artisans/fundis to display in the dashboard/artisan selection.
 */
app.get("/api/artisans", async (req, res) => {
  try {
    const artisans = await db.artisan.findMany();
    res.json(artisans);
  } catch (error: any) {
    console.error("Error fetching artisans:", error);
    res.status(500).json({ error: "Failed to fetch artisans", details: error.message });
  }
});

/**
 * GET /api/issues
 * Returns all maintenance issues with relations (Tenant, Property, Artisan) sorted by creation date.
 */
app.get("/api/issues", async (req, res) => {
  try {
    const issues = await db.maintenanceIssue.findMany({
      include: {
        tenant: {
          include: {
            property: true
          }
        },
        artisan: true
      },
      orderBy: {
        createdAt: "desc"
      }
    });
    res.json(issues);
  } catch (error: any) {
    console.error("Error fetching issues:", error);
    res.status(500).json({ error: "Failed to fetch maintenance issues", details: error.message });
  }
});

/**
 * POST /api/webhook/tenant-message
 * Simulates the intake webhook from WhatsApp.
 * Request body: { tenant_phone: string, message_body: string }
 */
app.post("/api/webhook/tenant-message", async (req: express.Request, res: express.Response): Promise<void> => {
  const { tenant_phone, message_body } = req.body;

  if (!tenant_phone || !message_body) {
    res.status(400).json({ error: "Both tenant_phone and message_body are required." });
    return;
  }

  try {
    // 1. Look up the tenant by phone
    const tenant = await db.tenant.findUnique({
      where: { phone: tenant_phone },
      include: { property: true }
    });

    if (!tenant) {
      res.status(404).json({ error: `Tenant with phone number ${tenant_phone} not found.` });
      return;
    }

    // 2. Process message through the OpenAI service (categorize, urgency, translation)
    const aiResult = await categorizeComplaint(message_body);

    // 3. Find the best matching active artisan near the tenant's property
    const matchingResult = await matchArtisan(aiResult.category, tenant.property.locationName);

    // 4. Create maintenance issue and set status
    const newIssue = await db.maintenanceIssue.create({
      data: {
        tenantId: tenant.id,
        artisanId: matchingResult ? matchingResult.artisan.id : null,
        rawComplaint: message_body,
        aiCategory: aiResult.category,
        aiUrgency: aiResult.urgency,
        englishSummary: aiResult.english_summary,
        status: matchingResult ? "ASSIGNED" : "PENDING"
      },
      include: {
        tenant: {
          include: {
            property: true
          }
        },
        artisan: true
      }
    });

    console.log(`[Webhook] Issue created: ${newIssue.id}. Status: ${newIssue.status}. Assigned Fundi: ${newIssue.artisan?.name || "None"}`);
    
    res.status(201).json({
      message: "Webhook processed successfully",
      issue: newIssue
    });
  } catch (error: any) {
    console.error("Error processing tenant webhook message:", error);
    res.status(500).json({ error: "Internal server error during webhook processing", details: error.message });
  }
});

/**
 * POST /api/artisan/update-status
 * Simulates artisan interacting with interactive WhatsApp buttons to update job status.
 * Request body: { issue_id: string, status: 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED' }
 */
app.post("/api/artisan/update-status", async (req: express.Request, res: express.Response): Promise<void> => {
  const { issue_id, status } = req.body;

  if (!issue_id || !status) {
    res.status(400).json({ error: "Both issue_id and status are required." });
    return;
  }

  const validStatuses = ["ASSIGNED", "IN_PROGRESS", "RESOLVED"];
  if (!validStatuses.includes(status)) {
    res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(", ")}` });
    return;
  }

  try {
    // Check if issue exists
    const existingIssue = await db.maintenanceIssue.findUnique({
      where: { id: issue_id }
    });

    if (!existingIssue) {
      res.status(404).json({ error: `Maintenance issue with ID ${issue_id} not found.` });
      return;
    }

    // Update status
    const updatedIssue = await db.maintenanceIssue.update({
      where: { id: issue_id },
      data: { status },
      include: {
        tenant: {
          include: {
            property: true
          }
        },
        artisan: true
      }
    });

    console.log(`[Artisan Status] Issue ${issue_id} status updated to: ${status}`);

    res.json({
      message: "Status updated successfully",
      issue: updatedIssue
    });
  } catch (error: any) {
    console.error("Error updating artisan status:", error);
    res.status(500).json({ error: "Failed to update status", details: error.message });
  }
});

// Start listening
app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(` RentOps Backend server running on: http://localhost:${PORT}`);
  console.log(`=======================================================`);
});
