// Application State
let tenants = [];
let artisans = [];
let issues = [];
let currentFilter = "ALL";
let selectedArtisanId = "";
let pollInterval = null;

// Initialize on page load
document.addEventListener("DOMContentLoaded", async () => {
  await init();
  
  // Setup event listeners
  document.getElementById("sendBtn").addEventListener("click", sendTenantMessage);
  
  // Initialize lucide icons
  if (window.lucide) {
    lucide.createIcons();
  }
});

async function init() {
  await checkAIKeyStatus();
  await fetchTenants();
  await fetchArtisans();
  await refreshDashboard();
  
  // Set up polling (every 3 seconds) for real-time dashboard updates
  if (pollInterval) clearInterval(pollInterval);
  pollInterval = setInterval(async () => {
    await fetchIssues();
    renderIssuesFeed();
    renderArtisanJobs();
    updateStats();
  }, 3000);
}

// Fetch system config (checks if OpenAI API key is supplied)
async function checkAIKeyStatus() {
  try {
    const res = await fetch("/api/config");
    const data = await res.json();
    const badge = document.getElementById("aiKeyBadge");
    if (data.hasOpenAiKey) {
      badge.className = "flex items-center space-x-1.5 text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-lg px-3 py-1.5";
      badge.innerHTML = `<i data-lucide="check" class="h-3.5 w-3.5"></i><span>OpenAI GPT-4o-Mini Active</span>`;
    } else {
      badge.className = "flex items-center space-x-1.5 text-xs bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-lg px-3 py-1.5";
      badge.innerHTML = `<i data-lucide="alert-triangle" class="h-3.5 w-3.5"></i><span>Local Fallback Engine Active (No OpenAI Key)</span>`;
    }
    if (window.lucide) lucide.createIcons();
  } catch (err) {
    console.error("Error checking config:", err);
  }
}

// Fetch all mock tenants
async function fetchTenants() {
  try {
    const res = await fetch("/api/tenants");
    tenants = await res.json();
    renderTenantSelector();
  } catch (err) {
    console.error("Error fetching tenants:", err);
    showToast("Error", "Failed to load mock tenants.", "error");
  }
}

// Fetch all artisans
async function fetchArtisans() {
  try {
    const res = await fetch("/api/artisans");
    artisans = await res.json();
    renderArtisanSelector();
    
    // Select first artisan by default if not set
    if (artisans.length > 0 && !selectedArtisanId) {
      selectedArtisanId = artisans[0].id;
      document.getElementById("artisanSelect").value = selectedArtisanId;
      onArtisanSelected();
    }
  } catch (err) {
    console.error("Error fetching artisans:", err);
    showToast("Error", "Failed to load artisans.", "error");
  }
}

// Fetch all maintenance issues
async function fetchIssues() {
  try {
    const res = await fetch("/api/issues");
    issues = await res.json();
  } catch (err) {
    console.error("Error fetching issues:", err);
  }
}

// Refresh the entire dashboard view
async function refreshDashboard() {
  const refreshIcon = document.getElementById("refreshIcon");
  if (refreshIcon) refreshIcon.classList.add("animate-spin");
  
  await fetchIssues();
  renderIssuesFeed();
  renderArtisanJobs();
  updateStats();
  
  setTimeout(() => {
    if (refreshIcon) refreshIcon.classList.remove("animate-spin");
  }, 500);
}

// Render Tenant Select dropdown list
function renderTenantSelector() {
  const select = document.getElementById("tenantSelect");
  select.innerHTML = tenants.map(t => 
    `<option value="${t.phone}">${t.name} (${t.property.name} - ${t.property.locationName})</option>`
  ).join("");
}

// Render Artisan Select dropdown list
function renderArtisanSelector() {
  const select = document.getElementById("artisanSelect");
  select.innerHTML = `<option value="" disabled>-- Choose an Artisan --</option>` + 
    artisans.map(art => 
      `<option value="${art.id}">${art.name} (${art.skillCategory})</option>`
    ).join("");
}

// Handle artisan dropdown selection change
function onArtisanSelected() {
  selectedArtisanId = document.getElementById("artisanSelect").value;
  const artisan = artisans.find(a => a.id === selectedArtisanId);
  const specsDiv = document.getElementById("artisanSpecs");
  
  if (artisan) {
    document.getElementById("artisanBase").innerText = artisan.locationBase;
    document.getElementById("artisanCategory").innerText = artisan.skillCategory;
    document.getElementById("artisanPhone").innerText = artisan.phone;
    document.getElementById("artisanTrust").innerHTML = `⭐ ${artisan.trustScore.toFixed(1)} / 5.0`;
    specsDiv.classList.remove("hidden");
    
    renderArtisanJobs();
  } else {
    specsDiv.classList.add("hidden");
  }
}

// Fill message input from preset buttons
function usePreset(text) {
  document.getElementById("complaintInput").value = text;
  // Visual click flash effect
  const textarea = document.getElementById("complaintInput");
  textarea.classList.add("ring-2", "ring-brand-500");
  setTimeout(() => textarea.classList.remove("ring-2", "ring-brand-500"), 300);
}

// Send tenant message to webhook simulator
async function sendTenantMessage() {
  const phone = document.getElementById("tenantSelect").value;
  const message = document.getElementById("complaintInput").value.trim();
  const sendBtn = document.getElementById("sendBtn");
  
  if (!message) {
    showToast("Warning", "Please write a message first!", "warning");
    return;
  }
  
  // Show message temporarily in phone screen simulator
  const activeTenant = tenants.find(t => t.phone === phone);
  const outgoingDiv = document.getElementById("simulatedOutgoingMsg");
  const outgoingText = document.getElementById("simulatedOutgoingMsgText");
  const outgoingTime = document.getElementById("simulatedOutgoingMsgTime");
  
  outgoingText.innerText = message;
  const now = new Date();
  outgoingTime.innerText = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  outgoingDiv.classList.remove("hidden");
  
  // Clear textarea & disable send
  document.getElementById("complaintInput").value = "";
  sendBtn.disabled = true;
  sendBtn.classList.add("opacity-50");
  
  try {
    const response = await fetch("/api/webhook/tenant-message", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        tenant_phone: phone,
        message_body: message
      })
    });
    
    const result = await response.json();
    
    if (response.ok) {
      showToast(
        "WhatsApp Sent", 
        `Issue categorized as ${result.issue.aiCategory} (Urgency: ${result.issue.aiUrgency})`, 
        "success"
      );
      await refreshDashboard();
    } else {
      showToast("Webhook Error", result.error || "Failed to process message.", "error");
    }
  } catch (err) {
    console.error("Error sending message to webhook:", err);
    showToast("Network Error", "Could not connect to backend server.", "error");
  } finally {
    sendBtn.disabled = false;
    sendBtn.classList.remove("opacity-50");
  }
}

// Update stats header counters
function updateStats() {
  document.getElementById("statTotal").innerText = issues.length;
  document.getElementById("statPending").innerText = issues.filter(i => i.status === "PENDING").length;
  document.getElementById("statInProgress").innerText = issues.filter(i => i.status === "IN_PROGRESS").length;
  document.getElementById("statResolved").innerText = issues.filter(i => i.status === "RESOLVED").length;
}

// Filter issues list
function setFilter(status) {
  currentFilter = status;
  
  // Highlight active tab
  const tabs = document.querySelectorAll(".filter-tab");
  tabs.forEach(tab => {
    if (tab.getAttribute("data-status") === status) {
      tab.className = "filter-tab px-4 py-2 border-b-2 border-brand-500 text-brand-400 text-xs font-semibold";
    } else {
      tab.className = "filter-tab px-4 py-2 border-b-2 border-transparent text-slate-400 hover:text-slate-350 text-xs font-medium";
    }
  });
  
  renderIssuesFeed();
}

// Render issue list in the landlord dashboard center column
function renderIssuesFeed() {
  const container = document.getElementById("issuesFeed");
  
  // Apply filter
  const filtered = issues.filter(issue => {
    if (currentFilter === "ALL") return true;
    return issue.status === currentFilter;
  });
  
  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="text-center py-16 text-slate-500 border border-dashed border-slate-800 rounded-xl">
        <i data-lucide="inbox" class="h-8 w-8 mx-auto mb-2 text-slate-650"></i>
        <p class="text-sm">No maintenance issues found for status: "${currentFilter}"</p>
      </div>
    `;
    if (window.lucide) lucide.createIcons();
    return;
  }
  
  container.innerHTML = filtered.map(issue => {
    const formattedDate = new Date(issue.createdAt).toLocaleString();
    
    // Build Urgency Badge
    let urgencyBadgeClass = "bg-slate-800 text-slate-300";
    let urgencyText = "Moderate";
    if (issue.aiUrgency >= 4) {
      urgencyBadgeClass = "bg-rose-500/10 text-rose-400 border border-rose-500/20";
      urgencyText = issue.aiUrgency === 5 ? "5/5 Critical" : "4/5 High";
    } else if (issue.aiUrgency === 3) {
      urgencyBadgeClass = "bg-amber-500/10 text-amber-400 border border-amber-500/20";
      urgencyText = "3/5 Medium";
    } else {
      urgencyBadgeClass = "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20";
      urgencyText = issue.aiUrgency === 1 ? "1/5 Low" : "2/5 Minor";
    }

    // Build Status Badge
    let statusBadgeClass = "bg-slate-800 text-slate-400";
    if (issue.status === "ASSIGNED") statusBadgeClass = "bg-sky-500/10 text-sky-400 border border-sky-500/20";
    else if (issue.status === "IN_PROGRESS") statusBadgeClass = "bg-amber-500/10 text-amber-400 border border-amber-500/20 animate-pulse";
    else if (issue.status === "RESOLVED") statusBadgeClass = "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20";

    // Build Category Tag
    let categoryIcon = "wrench";
    if (issue.aiCategory === "PLUMBING") categoryIcon = "droplet";
    else if (issue.aiCategory === "ELECTRICAL") categoryIcon = "zap";
    else if (issue.aiCategory === "APPLIANCE") categoryIcon = "tv";
    else if (issue.aiCategory === "STRUCTURAL") categoryIcon = "home";

    // Fundi Details
    const fundiSection = issue.artisan 
      ? `
        <div class="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
          <div class="flex items-center space-x-2">
            <div class="h-6 w-6 rounded bg-slate-850 flex items-center justify-center text-[10px] font-bold text-indigo-400">
              ${issue.artisan.name.charAt(0)}
            </div>
            <div>
              <span class="text-slate-400">Assigned Fundi:</span>
              <span class="text-white font-medium ml-1">${issue.artisan.name}</span>
            </div>
          </div>
          <div class="text-slate-500 text-[10px]">
            Base: ${issue.artisan.locationBase} | ⭐ ${issue.artisan.trustScore.toFixed(1)}
          </div>
        </div>
      `
      : `
        <div class="mt-4 pt-3 border-t border-slate-800/80 text-xs text-amber-500 flex items-center gap-1.5">
          <i data-lucide="alert-circle" class="h-3.5 w-3.5"></i>
          No active matching fundi found in range. Manual assignment needed.
        </div>
      `;

    return `
      <div class="bg-slate-900 border border-slate-800/80 rounded-xl p-5 hover:border-slate-700 transition flex flex-col gap-3 shadow shadow-slate-950">
        <!-- Card Header -->
        <div class="flex justify-between items-start">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-xs bg-slate-800 border border-slate-700 text-slate-350 px-2 py-0.5 rounded flex items-center gap-1 font-semibold">
                <i data-lucide="${categoryIcon}" class="h-3 w-3"></i>
                ${issue.aiCategory}
              </span>
              <span class="text-xs ${urgencyBadgeClass} px-2 py-0.5 rounded font-medium">
                ${urgencyText}
              </span>
            </div>
            <h4 class="text-xs text-slate-400 mt-2">
              Tenant: <span class="text-white font-semibold">${issue.tenant.name}</span> 
              (${issue.tenant.property.name} - <span class="text-brand-400 font-medium">${issue.tenant.property.locationName}</span>)
            </h4>
          </div>
          <div class="flex flex-col items-end gap-1.5">
            <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full ${statusBadgeClass}">
              ${issue.status}
            </span>
            <span class="text-[9px] text-slate-500">${formattedDate}</span>
          </div>
        </div>

        <!-- Complaints Section -->
        <div class="space-y-2 mt-1">
          <div class="bg-slate-955 p-3 rounded-lg border border-slate-850">
            <span class="block text-[10px] text-slate-500 font-bold uppercase tracking-wide mb-1">Raw SMS/WhatsApp:</span>
            <p class="text-xs italic text-slate-300">"${issue.rawComplaint}"</p>
          </div>
          <div class="bg-slate-955 p-3 rounded-lg border border-slate-850">
            <span class="block text-[10px] text-brand-500 font-bold uppercase tracking-wide mb-1 flex items-center gap-1">
              <i data-lucide="languages" class="h-3 w-3"></i>
              AI English Translation & Summary:
            </span>
            <p class="text-xs text-white font-medium">${issue.englishSummary}</p>
          </div>
        </div>

        <!-- Assigned Fundi Footer -->
        ${fundiSection}
      </div>
    `;
  }).join("");

  if (window.lucide) lucide.createIcons();
}

// Render incoming/active jobs for the selected Artisan in the right panel
function renderArtisanJobs() {
  const container = document.getElementById("artisanJobsContainer");
  const artisan = artisans.find(a => a.id === selectedArtisanId);
  
  if (!artisan) {
    container.innerHTML = `
      <div class="text-center py-8 text-slate-655 border border-dashed border-slate-800 rounded-xl text-xs">
        Select a fundi above to monitor their incoming jobs
      </div>
    `;
    return;
  }

  // Filter issues assigned to this artisan and which are not resolved
  const artisanJobs = issues.filter(i => i.artisanId === artisan.id && i.status !== "RESOLVED");
  
  if (artisanJobs.length === 0) {
    container.innerHTML = `
      <div class="bg-slate-900 border border-slate-800 rounded-xl p-6 text-center text-slate-450 text-xs">
        <i data-lucide="check-circle" class="h-6 w-6 mx-auto mb-2 text-emerald-500"></i>
        No active jobs! Everything is cleared.
      </div>
    `;
    if (window.lucide) lucide.createIcons();
    return;
  }

  container.innerHTML = artisanJobs.map(job => {
    const isAssigned = job.status === "ASSIGNED";
    const isInProgress = job.status === "IN_PROGRESS";
    
    return `
      <div class="bg-slate-900 border border-slate-800/80 rounded-xl p-4 space-y-3 relative overflow-hidden shadow">
        <!-- Highlight bar on urgency -->
        <div class="absolute left-0 top-0 bottom-0 w-1 ${job.aiUrgency >= 4 ? 'bg-rose-500' : job.aiUrgency === 3 ? 'bg-amber-500' : 'bg-emerald-500'}"></div>
        
        <div class="flex justify-between items-start pl-1">
          <div>
            <h4 class="text-xs font-bold text-white">${job.tenant.property.name}</h4>
            <p class="text-[10px] text-slate-400">Tenant: ${job.tenant.name} | ${job.tenant.phone}</p>
          </div>
          <span class="text-[9px] bg-slate-800 border border-slate-750 text-slate-300 font-semibold px-2 py-0.5 rounded">
            Urgency: ${job.aiUrgency}/5
          </span>
        </div>

        <div class="bg-slate-950 p-2.5 rounded border border-slate-850 text-xs pl-1">
          <p class="text-[9px] text-slate-500 font-semibold uppercase">Job Instruction (English):</p>
          <p class="text-white mt-0.5">${job.englishSummary}</p>
        </div>

        <div class="pl-1">
          <p class="text-[9px] text-slate-500 font-semibold">Landmarks/Directions:</p>
          <p class="text-[10px] text-slate-350 italic">${job.tenant.property.informalLandmarks}</p>
        </div>

        <!-- Status update buttons mimicking WhatsApp interactivity -->
        <div class="flex gap-2 pt-1.5 pl-1">
          ${isAssigned ? `
            <button onclick="updateArtisanJobStatus('${job.id}', 'IN_PROGRESS')" class="flex-1 bg-indigo-650 hover:bg-indigo-600 text-white text-xs font-semibold py-1.5 px-3 rounded-lg transition active:scale-95 shadow-md shadow-indigo-600/10 flex items-center justify-center gap-1">
              <i data-lucide="check" class="h-3.5 w-3.5"></i> Accept Job
            </button>
          ` : ""}
          ${isInProgress ? `
            <button onclick="updateArtisanJobStatus('${job.id}', 'RESOLVED')" class="flex-1 bg-emerald-650 hover:bg-emerald-600 text-white text-xs font-semibold py-1.5 px-3 rounded-lg transition active:scale-95 shadow-md shadow-emerald-600/10 flex items-center justify-center gap-1">
              <i data-lucide="clipboard-check" class="h-3.5 w-3.5"></i> Mark Resolved
            </button>
          ` : ""}
        </div>
      </div>
    `;
  }).join("");

  if (window.lucide) lucide.createIcons();
}

// Update status of artisan job (accept / resolve)
async function updateArtisanJobStatus(issueId, newStatus) {
  try {
    const res = await fetch("/api/artisan/update-status", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        issue_id: issueId,
        status: newStatus
      })
    });
    
    const result = await res.json();
    
    if (res.ok) {
      showToast(
        "WhatsApp Updated", 
        `Job status updated to ${newStatus}`, 
        "success"
      );
      await refreshDashboard();
    } else {
      showToast("Error", result.error || "Failed to update job status.", "error");
    }
  } catch (err) {
    console.error("Error updating artisan job status:", err);
    showToast("Network Error", "Could not connect to backend server.", "error");
  }
}

// Show interactive pop-up notifications (Toasts)
function showToast(title, message, type = "success") {
  const toast = document.getElementById("toast");
  const toastTitle = document.getElementById("toastTitle");
  const toastMessage = document.getElementById("toastMessage");
  const toastIcon = document.getElementById("toastIcon");
  
  toastTitle.innerText = title;
  toastMessage.innerText = message;
  
  // Stylings
  if (type === "success") {
    toastIcon.className = "h-8 w-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center";
    toastIcon.innerHTML = `<i data-lucide="check-circle-2" class="h-5 w-5"></i>`;
  } else if (type === "warning") {
    toastIcon.className = "h-8 w-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center";
    toastIcon.innerHTML = `<i data-lucide="alert-triangle" class="h-5 w-5"></i>`;
  } else {
    toastIcon.className = "h-8 w-8 rounded-lg bg-rose-500/20 text-rose-400 flex items-center justify-center";
    toastIcon.innerHTML = `<i data-lucide="x-circle" class="h-5 w-5"></i>`;
  }
  
  if (window.lucide) lucide.createIcons();
  
  // Animate in
  toast.classList.remove("opacity-0", "translate-y-10", "pointer-events-none");
  
  // Animate out after 4 seconds
  setTimeout(() => {
    toast.classList.add("opacity-0", "translate-y-10", "pointer-events-none");
  }, 4000);
}
