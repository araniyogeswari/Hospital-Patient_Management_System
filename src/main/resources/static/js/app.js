(() => {
    const TIME_SLOTS = [
        "09:00:00", "09:30:00", "10:00:00", "10:30:00",
        "11:00:00", "11:30:00", "12:00:00", "14:00:00",
        "14:30:00", "15:00:00", "15:30:00", "16:00:00",
        "16:30:00", "17:00:00"
    ];

    const ROLE_NAV = {
        ADMIN: [
            { id: "admin-dashboard", label: "Dashboard Overview" },
            { id: "admin-departments", label: "Departments" },
            { id: "admin-doctors", label: "Doctors" },
            { id: "admin-patients", label: "Patients" },
            { id: "admin-appointments", label: "Appointments" },
            { id: "admin-payments", label: "Billing & Payments" }
        ],
        RECEPTIONIST: [
            { id: "rec-desk", label: "Registration & Booking" },
            { id: "rec-appointments", label: "Schedule Queue" },
            { id: "rec-payments", label: "Billing & Payments" }
        ],
        DOCTOR: [
            { id: "doc-dashboard", label: "Daily Appointments" },
            { id: "doc-records", label: "Consultation Records" }
        ],
        PATIENT: [
            { id: "pat-book", label: "Book Appointment" },
            { id: "pat-appointments", label: "Appointment History" },
            { id: "pat-records", label: "Medical Records" },
            { id: "pat-payments", label: "Payment History" },
            { id: "pat-profile", label: "Profile Management" }
        ]
    };

    const state = {
        role: "ADMIN",
        tab: "admin-dashboard",
        departments: [],
        doctors: [],
        patients: [],
        appointments: [],
        medicalRecords: [],
        payments: [],
        activeDoctorId: null,
        activePatientId: null,
        doctorDateFilter: "ALL",
        appointmentDateFilter: "",
        paymentStatusFilter: "ALL",
        patientSearchTerm: "",
        doctorFilterDept: "ALL"
    };

    const $ = (id) => document.getElementById(id);

    function escapeHtml(value) {
        if (value === null || value === undefined) return "";
        return String(value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function todayIso() {
        const d = new Date();
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const dd = String(d.getDate()).padStart(2, "0");
        return `${yyyy}-${mm}-${dd}`;
    }

    function formatTime(timeStr) {
        if (!timeStr) return "";
        const [hh, mm] = timeStr.split(":");
        const h = parseInt(hh, 10);
        const ampm = h >= 12 ? "PM" : "AM";
        const h12 = h % 12 || 12;
        return `${h12}:${mm} ${ampm}`;
    }

    function formatDateTime(dtStr) {
        if (!dtStr) return "-";
        return dtStr.replace("T", " ").slice(0, 16);
    }

    function formatCurrency(val) {
        const num = Number(val || 0);
        return `₹${num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }

    function statusBadge(status) {
        const map = {
            ACTIVE: "badge-success",
            AVAILABLE: "badge-success",
            COMPLETED: "badge-success",
            PAID: "badge-success",
            CONFIRMED: "badge-info",
            BOOKED: "badge-warning",
            PENDING: "badge-warning",
            INACTIVE: "badge-muted",
            UNAVAILABLE: "badge-danger",
            CANCELLED: "badge-danger",
            FAILED: "badge-danger",
            REFUNDED: "badge-muted"
        };
        const cls = map[status] || "badge-muted";
        return `<span class="badge ${cls}">${escapeHtml(status)}</span>`;
    }

    function showToast(message, type = "info") {
        const container = $("toastContainer");
        const toast = document.createElement("div");
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(() => toast.remove(), 4000);
    }

    function openModal(title, html) {
        $("modalTitle").textContent = title;
        $("modalBody").innerHTML = html;
        $("modalBackdrop").classList.remove("hidden");
    }

    function closeModal() {
        $("modalBackdrop").classList.add("hidden");
        $("modalBody").innerHTML = "";
    }

    async function loadAllData() {
        try {
            const [departments, doctors, patients, appointments, medicalRecords, payments] = await Promise.all([
                Api.departments.list(),
                Api.doctors.list(),
                Api.patients.list(),
                Api.appointments.list(),
                Api.medicalRecords.list(),
                Api.payments.list()
            ]);

            state.departments = departments || [];
            state.doctors = doctors || [];
            state.patients = patients || [];
            state.appointments = appointments || [];
            state.medicalRecords = medicalRecords || [];
            state.payments = payments || [];

            if (!state.activeDoctorId && state.doctors.length > 0) {
                state.activeDoctorId = state.doctors[0].doctorId;
            } else if (state.activeDoctorId && !state.doctors.some((d) => d.doctorId === state.activeDoctorId)) {
                state.activeDoctorId = state.doctors[0]?.doctorId || null;
            }

            if (!state.activePatientId && state.patients.length > 0) {
                state.activePatientId = state.patients[0].patientId;
            } else if (state.activePatientId && !state.patients.some((p) => p.patientId === state.activePatientId)) {
                state.activePatientId = state.patients[0]?.patientId || null;
            }

            $("apiStatusDot").className = "status-indicator online";
            $("apiStatusText").textContent = "Backend Connected";
        } catch (err) {
            $("apiStatusDot").className = "status-indicator offline";
            $("apiStatusText").textContent = "API Connection Error";
            showToast(err.message, "error");
        }
    }

    function renderNavigation() {
        const nav = $("navMenu");
        const items = ROLE_NAV[state.role];
        const counts = {
            "admin-departments": state.departments.length,
            "admin-doctors": state.doctors.length,
            "admin-patients": state.patients.length,
            "admin-appointments": state.appointments.length,
            "admin-payments": state.payments.length,
            "rec-appointments": state.appointments.length,
            "rec-payments": state.payments.length
        };

        nav.innerHTML = items.map((item) => `
            <button class="nav-item ${state.tab === item.id ? "active" : ""}" data-tab="${item.id}">
                <span>${escapeHtml(item.label)}</span>
                ${counts[item.id] !== undefined ? `<span class="nav-count">${counts[item.id]}</span>` : ""}
            </button>
        `).join("");

        nav.querySelectorAll(".nav-item").forEach((btn) => {
            btn.addEventListener("click", () => {
                state.tab = btn.dataset.tab;
                render();
            });
        });
    }

    function renderPersonaSelector() {
        const wrap = $("personaSelectorWrap");
        const label = $("personaLabel");
        const select = $("personaSelect");

        if (state.role === "DOCTOR") {
            wrap.classList.remove("hidden");
            label.textContent = "Doctor:";
            select.innerHTML = state.doctors.length
                ? state.doctors.map((d) =>
                    `<option value="${d.doctorId}" ${d.doctorId === state.activeDoctorId ? "selected" : ""}>
                        ${escapeHtml(d.doctorName)} (${escapeHtml(d.specialization)})
                    </option>`
                ).join("")
                : `<option value="">No doctors registered</option>`;
            select.onchange = (e) => {
                state.activeDoctorId = Number(e.target.value) || null;
                render();
            };
        } else if (state.role === "PATIENT") {
            wrap.classList.remove("hidden");
            label.textContent = "Patient:";
            select.innerHTML = state.patients.length
                ? state.patients.map((p) =>
                    `<option value="${p.patientId}" ${p.patientId === state.activePatientId ? "selected" : ""}>
                        ${escapeHtml(p.patientName)} (${escapeHtml(p.phone)})
                    </option>`
                ).join("")
                : `<option value="">No patients registered</option>`;
            select.onchange = (e) => {
                state.activePatientId = Number(e.target.value) || null;
                render();
            };
        } else {
            wrap.classList.add("hidden");
            select.onchange = null;
        }
    }

    function updateHeader() {
        const titles = {
            "admin-dashboard": ["Admin Dashboard", "Hospital operations, daily schedule, and revenue overview"],
            "admin-departments": ["Department Management", "Configure clinical departments, floors, and operational status"],
            "admin-doctors": ["Doctor Directory", "Manage specialists, consultation fees, and availability"],
            "admin-patients": ["Patient Registry", "Search, register, and update patient profiles"],
            "admin-appointments": ["All Appointments", "Monitor, reschedule, and track appointment statuses"],
            "admin-payments": ["Billing & Revenue", "Track paid, pending, failed, and refunded transactions"],
            "rec-desk": ["Receptionist Desk", "Register patients and schedule doctor appointments"],
            "rec-appointments": ["Appointment Queue", "Confirm, reschedule, or cancel patient visits"],
            "rec-payments": ["Fee Collection & Billing", "Collect consultation fees and update payment statuses"],
            "doc-dashboard": ["Doctor Consultation Workspace", "Review daily schedule, patient details, and consultation records"],
            "doc-records": ["Consultation Medical Records", "View and update clinical diagnoses and prescriptions"],
            "pat-book": ["Book an Appointment", "Select department, available doctor, date, and time slot"],
            "pat-appointments": ["My Appointments", "Track appointment status, reschedule, or pay consultation fees"],
            "pat-records": ["My Medical History", "View previous diagnoses, symptoms, and prescriptions"],
            "pat-payments": ["My Payment History", "Inspect consultation invoices and payment receipts"],
            "pat-profile": ["Profile Management", "Update your personal contact details and medical profile"]
        };
        const [t, s] = titles[state.tab] || ["MediCare HMS", ""];
        $("pageTitle").textContent = t;
        $("pageSubtitle").textContent = s;
    }

    function render() {
        document.querySelectorAll(".role-btn").forEach((b) => {
            b.classList.toggle("active", b.dataset.role === state.role);
        });
        renderNavigation();
        renderPersonaSelector();
        updateHeader();

        const root = $("mainContent");
        switch (state.tab) {
            case "admin-dashboard":
                renderAdminDashboard(root);
                break;
            case "admin-departments":
                renderDepartmentsView(root);
                break;
            case "admin-doctors":
                renderDoctorsView(root);
                break;
            case "admin-patients":
                renderPatientsView(root);
                break;
            case "admin-appointments":
            case "rec-appointments":
                renderAppointmentsView(root);
                break;
            case "admin-payments":
            case "rec-payments":
                renderPaymentsView(root);
                break;
            case "rec-desk":
                renderReceptionDesk(root);
                break;
            case "doc-dashboard":
                renderDoctorDashboard(root);
                break;
            case "doc-records":
                renderDoctorRecords(root);
                break;
            case "pat-book":
                renderPatientBooking(root);
                break;
            case "pat-appointments":
                renderPatientAppointments(root);
                break;
            case "pat-records":
                renderPatientRecords(root);
                break;
            case "pat-payments":
                renderPatientPayments(root);
                break;
            case "pat-profile":
                renderPatientProfile(root);
                break;
            default:
                root.innerHTML = `<div class="empty-state">Select a section from the sidebar.</div>`;
        }
    }

    // ==================== ADMIN DASHBOARD ====================
    function renderAdminDashboard(root) {
        const today = todayIso();
        const availableDocs = state.doctors.filter((d) => d.availabilityStatus === "AVAILABLE").length;
        const todaysApts = state.appointments.filter((a) => a.appointmentDate === today);
        const paidTotal = state.payments
            .filter((p) => p.paymentStatus === "PAID")
            .reduce((sum, p) => sum + Number(p.amount), 0);
        const pendingTotal = state.payments
            .filter((p) => p.paymentStatus === "PENDING")
            .reduce((sum, p) => sum + Number(p.amount), 0);
        const activeDepts = state.departments.filter((d) => d.departmentStatus === "ACTIVE").length;

        root.innerHTML = `
            <div class="kpi-grid">
                <div class="kpi-card">
                    <div class="kpi-label">Total Doctors</div>
                    <div class="kpi-value">${state.doctors.length}</div>
                    <div class="kpi-sub">${availableDocs} available · ${activeDepts}/${state.departments.length} active depts</div>
                </div>
                <div class="kpi-card">
                    <div class="kpi-label">Total Patients</div>
                    <div class="kpi-value">${state.patients.length}</div>
                    <div class="kpi-sub">Registered in hospital database</div>
                </div>
                <div class="kpi-card">
                    <div class="kpi-label">Today's Appointments</div>
                    <div class="kpi-value">${todaysApts.length}</div>
                    <div class="kpi-sub">${state.appointments.length} total appointments</div>
                </div>
                <div class="kpi-card">
                    <div class="kpi-label">Revenue Overview</div>
                    <div class="kpi-value">${formatCurrency(paidTotal)}</div>
                    <div class="kpi-sub">Pending collection: ${formatCurrency(pendingTotal)}</div>
                </div>
            </div>

            <div class="grid-2">
                <div class="card">
                    <div class="card-header">
                        <div class="card-title">Today's Appointments (${today})</div>
                        <button class="btn btn-sm btn-outline" id="viewAllAptsBtn">Manage All</button>
                    </div>
                    <div class="table-wrap">
                        ${todaysApts.length ? `
                            <table>
                                <thead>
                                    <tr>
                                        <th>Time</th>
                                        <th>Patient</th>
                                        <th>Doctor</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${todaysApts.map((a) => `
                                        <tr>
                                            <td><strong>${formatTime(a.appointmentTime)}</strong></td>
                                            <td>
                                                <div class="cell-main">${escapeHtml(a.patientName)}</div>
                                                <div class="cell-sub">${escapeHtml(a.reason || "-")}</div>
                                            </td>
                                            <td>
                                                <div class="cell-main">${escapeHtml(a.doctorName)}</div>
                                                <div class="cell-sub">${escapeHtml(a.departmentName)}</div>
                                            </td>
                                            <td>${statusBadge(a.status)}</td>
                                        </tr>
                                    `).join("")}
                                </tbody>
                            </table>
                        ` : `<div class="empty-state">No appointments scheduled for today.</div>`}
                    </div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <div class="card-title">Recent Billing & Payments</div>
                        <button class="btn btn-sm btn-outline" id="viewAllPayBtn">Revenue Ledger</button>
                    </div>
                    <div class="table-wrap">
                        ${state.payments.length ? `
                            <table>
                                <thead>
                                    <tr>
                                        <th>Patient</th>
                                        <th>Amount</th>
                                        <th>Method</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${state.payments.slice(0, 6).map((p) => `
                                        <tr>
                                            <td>
                                                <div class="cell-main">${escapeHtml(p.patientName)}</div>
                                                <div class="cell-sub">${escapeHtml(p.doctorName)} · Appt #${p.appointmentId}</div>
                                            </td>
                                            <td><strong>${formatCurrency(p.amount)}</strong></td>
                                            <td>${escapeHtml(p.paymentMethod)}</td>
                                            <td>${statusBadge(p.paymentStatus)}</td>
                                        </tr>
                                    `).join("")}
                                </tbody>
                            </table>
                        ` : `<div class="empty-state">No payment records available.</div>`}
                    </div>
                </div>
            </div>
        `;

        $("viewAllAptsBtn")?.addEventListener("click", () => { state.tab = "admin-appointments"; render(); });
        $("viewAllPayBtn")?.addEventListener("click", () => { state.tab = "admin-payments"; render(); });
    }

    // ==================== DEPARTMENTS ====================
    function renderDepartmentsView(root) {
        root.innerHTML = `
            <div class="card">
                <div class="card-header">
                    <div class="card-title">Hospital Departments (${state.departments.length})</div>
                    <button class="btn btn-primary" id="addDeptBtn">+ Add Department</button>
                </div>
                <div class="table-wrap">
                    ${state.departments.length ? `
                        <table>
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Department</th>
                                    <th>Description</th>
                                    <th>Floor</th>
                                    <th>Doctors</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${state.departments.map((d) => `
                                    <tr>
                                        <td>#${d.departmentId}</td>
                                        <td class="cell-main">${escapeHtml(d.departmentName)}</td>
                                        <td>${escapeHtml(d.description || "-")}</td>
                                        <td>Floor ${d.floorNumber}</td>
                                        <td>${d.doctorCount}</td>
                                        <td>${statusBadge(d.departmentStatus)}</td>
                                        <td>
                                            <div class="actions-row">
                                                <button class="btn btn-sm btn-outline edit-dept-btn" data-id="${d.departmentId}">Edit</button>
                                                <button class="btn btn-sm btn-danger del-dept-btn" data-id="${d.departmentId}">Delete</button>
                                            </div>
                                        </td>
                                    </tr>
                                `).join("")}
                            </tbody>
                        </table>
                    ` : `<div class="empty-state">No departments created yet.</div>`}
                </div>
            </div>
        `;

        $("addDeptBtn").addEventListener("click", () => openDepartmentModal());
        root.querySelectorAll(".edit-dept-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
                const dept = state.departments.find((d) => d.departmentId === Number(btn.dataset.id));
                openDepartmentModal(dept);
            });
        });
        root.querySelectorAll(".del-dept-btn").forEach((btn) => {
            btn.addEventListener("click", async () => {
                if (!confirm("Delete this department?")) return;
                try {
                    await Api.departments.remove(btn.dataset.id);
                    showToast("Department deleted", "success");
                    await loadAllData();
                    render();
                } catch (err) {
                    showToast(err.message, "error");
                }
            });
        });
    }

    function openDepartmentModal(dept = null) {
        const isEdit = Boolean(dept);
        openModal(isEdit ? "Update Department" : "Add Department", `
            <form id="deptForm" class="form-grid">
                <div class="form-group">
                    <label>Department Name *</label>
                    <input class="input" name="departmentName" required value="${escapeHtml(dept?.departmentName || "")}">
                </div>
                <div class="form-group">
                    <label>Floor Number *</label>
                    <input class="input" name="floorNumber" type="number" min="0" required value="${dept?.floorNumber ?? 1}">
                </div>
                <div class="form-group">
                    <label>Status *</label>
                    <select class="select-input" name="departmentStatus">
                        <option value="ACTIVE" ${dept?.departmentStatus === "ACTIVE" ? "selected" : ""}>ACTIVE</option>
                        <option value="INACTIVE" ${dept?.departmentStatus === "INACTIVE" ? "selected" : ""}>INACTIVE</option>
                    </select>
                </div>
                <div class="form-group full">
                    <label>Description</label>
                    <textarea name="description">${escapeHtml(dept?.description || "")}</textarea>
                </div>
                <div class="form-actions full">
                    <button type="button" class="btn btn-outline" id="cancelModalBtn">Cancel</button>
                    <button type="submit" class="btn btn-primary">${isEdit ? "Save Changes" : "Create Department"}</button>
                </div>
            </form>
        `);
        $("cancelModalBtn").onclick = closeModal;
        $("deptForm").onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const payload = {
                departmentName: fd.get("departmentName"),
                floorNumber: Number(fd.get("floorNumber")),
                departmentStatus: fd.get("departmentStatus"),
                description: fd.get("description")
            };
            try {
                if (isEdit) {
                    await Api.departments.update(dept.departmentId, payload);
                    showToast("Department updated", "success");
                } else {
                    await Api.departments.create(payload);
                    showToast("Department added", "success");
                }
                closeModal();
                await loadAllData();
                render();
            } catch (err) {
                showToast(err.message, "error");
            }
        };
    }

    // ==================== DOCTORS ====================
    function renderDoctorsView(root) {
        let filtered = state.doctors;
        if (state.doctorFilterDept !== "ALL") {
            filtered = filtered.filter((d) => String(d.departmentId) === state.doctorFilterDept);
        }

        root.innerHTML = `
            <div class="card">
                <div class="card-header">
                    <div class="card-title">Doctors (${filtered.length})</div>
                    <div class="toolbar">
                        <select class="select-input" id="docDeptFilter" style="width:auto;">
                            <option value="ALL">All Departments</option>
                            ${state.departments.map((d) => `
                                <option value="${d.departmentId}" ${state.doctorFilterDept === String(d.departmentId) ? "selected" : ""}>
                                    ${escapeHtml(d.departmentName)}
                                </option>
                            `).join("")}
                        </select>
                        <button class="btn btn-primary" id="addDocBtn">+ Add Doctor</button>
                    </div>
                </div>
                <div class="table-wrap">
                    ${filtered.length ? `
                        <table>
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Doctor</th>
                                    <th>Department</th>
                                    <th>Specialization</th>
                                    <th>Fee</th>
                                    <th>Availability</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${filtered.map((d) => `
                                    <tr>
                                        <td>#${d.doctorId}</td>
                                        <td>
                                            <div class="cell-main">${escapeHtml(d.doctorName)}</div>
                                            <div class="cell-sub">${escapeHtml(d.email)} · ${escapeHtml(d.phone)}</div>
                                        </td>
                                        <td>${escapeHtml(d.departmentName)}</td>
                                        <td>
                                            <div class="cell-main">${escapeHtml(d.specialization)}</div>
                                            <div class="cell-sub">${escapeHtml(d.qualification)}</div>
                                        </td>
                                        <td><strong>${formatCurrency(d.consultationFee)}</strong></td>
                                        <td>${statusBadge(d.availabilityStatus)}</td>
                                        <td>
                                            <div class="actions-row">
                                                <button class="btn btn-sm btn-outline edit-doc-btn" data-id="${d.doctorId}">Edit</button>
                                                <button class="btn btn-sm btn-danger del-doc-btn" data-id="${d.doctorId}">Delete</button>
                                            </div>
                                        </td>
                                    </tr>
                                `).join("")}
                            </tbody>
                        </table>
                    ` : `<div class="empty-state">No doctors match this filter.</div>`}
                </div>
            </div>
        `;

        $("docDeptFilter").onchange = (e) => {
            state.doctorFilterDept = e.target.value;
            render();
        };
        $("addDocBtn").onclick = () => openDoctorModal();
        root.querySelectorAll(".edit-doc-btn").forEach((btn) => {
            btn.onclick = () => openDoctorModal(state.doctors.find((d) => d.doctorId === Number(btn.dataset.id)));
        });
        root.querySelectorAll(".del-doc-btn").forEach((btn) => {
            btn.onclick = async () => {
                if (!confirm("Delete this doctor?")) return;
                try {
                    await Api.doctors.remove(btn.dataset.id);
                    showToast("Doctor deleted", "success");
                    await loadAllData();
                    render();
                } catch (err) {
                    showToast(err.message, "error");
                }
            };
        });
    }

    function openDoctorModal(doc = null) {
        const isEdit = Boolean(doc);
        if (!state.departments.length) {
            showToast("Please create at least one department first", "error");
            return;
        }
        openModal(isEdit ? "Update Doctor" : "Register Doctor", `
            <form id="docForm" class="form-grid">
                <div class="form-group">
                    <label>Doctor Name *</label>
                    <input class="input" name="doctorName" required value="${escapeHtml(doc?.doctorName || "")}">
                </div>
                <div class="form-group">
                    <label>Email *</label>
                    <input class="input" name="email" type="email" required value="${escapeHtml(doc?.email || "")}">
                </div>
                <div class="form-group">
                    <label>Phone *</label>
                    <input class="input" name="phone" required value="${escapeHtml(doc?.phone || "")}">
                </div>
                <div class="form-group">
                    <label>Department *</label>
                    <select class="select-input" name="departmentId" required>
                        ${state.departments.map((d) => `
                            <option value="${d.departmentId}" ${doc?.departmentId === d.departmentId ? "selected" : ""}>
                                ${escapeHtml(d.departmentName)}
                            </option>
                        `).join("")}
                    </select>
                </div>
                <div class="form-group">
                    <label>Specialization *</label>
                    <input class="input" name="specialization" required value="${escapeHtml(doc?.specialization || "")}">
                </div>
                <div class="form-group">
                    <label>Qualification *</label>
                    <input class="input" name="qualification" required value="${escapeHtml(doc?.qualification || "")}">
                </div>
                <div class="form-group">
                    <label>Consultation Fee (₹) *</label>
                    <input class="input" name="consultationFee" type="number" step="0.01" min="1" required value="${doc?.consultationFee ?? 500}">
                </div>
                <div class="form-group">
                    <label>Availability *</label>
                    <select class="select-input" name="availabilityStatus">
                        <option value="AVAILABLE" ${doc?.availabilityStatus === "AVAILABLE" ? "selected" : ""}>AVAILABLE</option>
                        <option value="UNAVAILABLE" ${doc?.availabilityStatus === "UNAVAILABLE" ? "selected" : ""}>UNAVAILABLE</option>
                    </select>
                </div>
                <div class="form-actions full">
                    <button type="button" class="btn btn-outline" id="cancelModalBtn">Cancel</button>
                    <button type="submit" class="btn btn-primary">${isEdit ? "Save Changes" : "Register Doctor"}</button>
                </div>
            </form>
        `);
        $("cancelModalBtn").onclick = closeModal;
        $("docForm").onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const payload = {
                doctorName: fd.get("doctorName"),
                email: fd.get("email"),
                phone: fd.get("phone"),
                departmentId: Number(fd.get("departmentId")),
                specialization: fd.get("specialization"),
                qualification: fd.get("qualification"),
                consultationFee: Number(fd.get("consultationFee")),
                availabilityStatus: fd.get("availabilityStatus")
            };
            try {
                if (isEdit) {
                    await Api.doctors.update(doc.doctorId, payload);
                    showToast("Doctor updated", "success");
                } else {
                    await Api.doctors.create(payload);
                    showToast("Doctor registered", "success");
                }
                closeModal();
                await loadAllData();
                render();
            } catch (err) {
                showToast(err.message, "error");
            }
        };
    }

    // ==================== PATIENTS ====================
    function renderPatientsView(root) {
        const q = state.patientSearchTerm.trim().toLowerCase();
        const filtered = q
            ? state.patients.filter((p) =>
                p.patientName.toLowerCase().includes(q) || p.phone.includes(q) || p.email.toLowerCase().includes(q))
            : state.patients;

        root.innerHTML = `
            <div class="card">
                <div class="card-header">
                    <div class="card-title">Patients (${filtered.length})</div>
                    <div class="toolbar">
                        <input class="input" id="patientSearchInput" placeholder="Search name, phone, or email..."
                               value="${escapeHtml(state.patientSearchTerm)}" style="width:240px;">
                        <button class="btn btn-primary" id="addPatientBtn">+ Register Patient</button>
                    </div>
                </div>
                <div class="table-wrap">
                    ${filtered.length ? `
                        <table>
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Patient</th>
                                    <th>DOB / Gender</th>
                                    <th>Blood Group</th>
                                    <th>Address</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${filtered.map((p) => `
                                    <tr>
                                        <td>#${p.patientId}</td>
                                        <td>
                                            <div class="cell-main">${escapeHtml(p.patientName)}</div>
                                            <div class="cell-sub">${escapeHtml(p.phone)} · ${escapeHtml(p.email)}</div>
                                        </td>
                                        <td>${escapeHtml(p.dateOfBirth)} · ${escapeHtml(p.gender)}</td>
                                        <td><span class="badge badge-info">${escapeHtml(p.bloodGroup)}</span></td>
                                        <td>${escapeHtml(p.address)}</td>
                                        <td>
                                            <div class="actions-row">
                                                <button class="btn btn-sm btn-outline edit-pat-btn" data-id="${p.patientId}">Edit</button>
                                                <button class="btn btn-sm btn-danger del-pat-btn" data-id="${p.patientId}">Delete</button>
                                            </div>
                                        </td>
                                    </tr>
                                `).join("")}
                            </tbody>
                        </table>
                    ` : `<div class="empty-state">No matching patients found.</div>`}
                </div>
            </div>
        `;

        $("patientSearchInput").oninput = (e) => {
            state.patientSearchTerm = e.target.value;
            render();
        };
        $("addPatientBtn").onclick = () => openPatientModal();
        root.querySelectorAll(".edit-pat-btn").forEach((btn) => {
            btn.onclick = () => openPatientModal(state.patients.find((p) => p.patientId === Number(btn.dataset.id)));
        });
        root.querySelectorAll(".del-pat-btn").forEach((btn) => {
            btn.onclick = async () => {
                if (!confirm("Delete this patient?")) return;
                try {
                    await Api.patients.remove(btn.dataset.id);
                    showToast("Patient deleted", "success");
                    await loadAllData();
                    render();
                } catch (err) {
                    showToast(err.message, "error");
                }
            };
        });
    }

    function openPatientModal(patient = null) {
        const isEdit = Boolean(patient);
        openModal(isEdit ? "Update Patient Profile" : "Register New Patient", `
            <form id="patientForm" class="form-grid">
                <div class="form-group">
                    <label>Full Name *</label>
                    <input class="input" name="patientName" required value="${escapeHtml(patient?.patientName || "")}">
                </div>
                <div class="form-group">
                    <label>Email *</label>
                    <input class="input" name="email" type="email" required value="${escapeHtml(patient?.email || "")}">
                </div>
                <div class="form-group">
                    <label>Phone *</label>
                    <input class="input" name="phone" required value="${escapeHtml(patient?.phone || "")}">
                </div>
                <div class="form-group">
                    <label>Date of Birth *</label>
                    <input class="input" name="dateOfBirth" type="date" max="${todayIso()}" required value="${escapeHtml(patient?.dateOfBirth || "")}">
                </div>
                <div class="form-group">
                    <label>Gender *</label>
                    <select class="select-input" name="gender" required>
                        <option value="MALE" ${patient?.gender === "MALE" ? "selected" : ""}>MALE</option>
                        <option value="FEMALE" ${patient?.gender === "FEMALE" ? "selected" : ""}>FEMALE</option>
                        <option value="OTHER" ${patient?.gender === "OTHER" ? "selected" : ""}>OTHER</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Blood Group *</label>
                    <select class="select-input" name="bloodGroup" required>
                        ${["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"].map((bg) => `
                            <option value="${bg}" ${patient?.bloodGroup === bg ? "selected" : ""}>${bg}</option>
                        `).join("")}
                    </select>
                </div>
                <div class="form-group full">
                    <label>Address *</label>
                    <input class="input" name="address" required value="${escapeHtml(patient?.address || "")}">
                </div>
                <div class="form-actions full">
                    <button type="button" class="btn btn-outline" id="cancelModalBtn">Cancel</button>
                    <button type="submit" class="btn btn-primary">${isEdit ? "Update Patient" : "Register Patient"}</button>
                </div>
            </form>
        `);
        $("cancelModalBtn").onclick = closeModal;
        $("patientForm").onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const payload = {
                patientName: fd.get("patientName"),
                email: fd.get("email"),
                phone: fd.get("phone"),
                dateOfBirth: fd.get("dateOfBirth"),
                gender: fd.get("gender"),
                bloodGroup: fd.get("bloodGroup"),
                address: fd.get("address")
            };
            try {
                if (isEdit) {
                    await Api.patients.update(patient.patientId, payload);
                    showToast("Patient profile updated", "success");
                } else {
                    const created = await Api.patients.register(payload);
                    state.activePatientId = created.patientId;
                    showToast("Patient registered successfully", "success");
                }
                closeModal();
                await loadAllData();
                render();
            } catch (err) {
                showToast(err.message, "error");
            }
        };
    }

    // ==================== APPOINTMENTS ====================
    function renderAppointmentsView(root) {
        let filtered = state.appointments;
        if (state.appointmentDateFilter) {
            filtered = filtered.filter((a) => a.appointmentDate === state.appointmentDateFilter);
        }

        root.innerHTML = `
            <div class="card">
                <div class="card-header">
                    <div class="card-title">Appointments (${filtered.length})</div>
                    <div class="toolbar">
                        <input type="date" class="input" id="aptDateFilter" value="${escapeHtml(state.appointmentDateFilter)}" style="width:auto;">
                        ${state.appointmentDateFilter ? `<button class="btn btn-sm btn-outline" id="clearAptDateBtn">All Dates</button>` : ""}
                        <button class="btn btn-primary" id="quickBookBtn">+ Book Appointment</button>
                    </div>
                </div>
                <div class="table-wrap">
                    ${filtered.length ? `
                        <table>
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Date & Time</th>
                                    <th>Patient</th>
                                    <th>Doctor & Dept</th>
                                    <th>Fee / Billing</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${filtered.map((a) => `
                                    <tr>
                                        <td>#${a.appointmentId}</td>
                                        <td>
                                            <div class="cell-main">${escapeHtml(a.appointmentDate)}</div>
                                            <div class="cell-sub">${formatTime(a.appointmentTime)}</div>
                                        </td>
                                        <td>
                                            <div class="cell-main">${escapeHtml(a.patientName)}</div>
                                            <div class="cell-sub">${escapeHtml(a.patientPhone)}</div>
                                        </td>
                                        <td>
                                            <div class="cell-main">${escapeHtml(a.doctorName)}</div>
                                            <div class="cell-sub">${escapeHtml(a.departmentName)} · ${escapeHtml(a.doctorSpecialization)}</div>
                                        </td>
                                        <td>
                                            <div class="cell-main">${formatCurrency(a.consultationFee)}</div>
                                            <div class="cell-sub">${a.paymentStatus ? statusBadge(a.paymentStatus) : `<span class="badge badge-muted">UNPAID</span>`}</div>
                                        </td>
                                        <td>${statusBadge(a.status)}</td>
                                        <td>
                                            <div class="actions-row">
                                                ${a.status === "BOOKED" ? `<button class="btn btn-sm btn-outline confirm-apt-btn" data-id="${a.appointmentId}">Confirm</button>` : ""}
                                                ${(a.status === "BOOKED" || a.status === "CONFIRMED") ? `
                                                    <button class="btn btn-sm btn-outline resched-apt-btn" data-id="${a.appointmentId}">Reschedule</button>
                                                    <button class="btn btn-sm btn-danger cancel-apt-btn" data-id="${a.appointmentId}">Cancel</button>
                                                ` : ""}
                                                ${(!a.paymentStatus && a.status !== "CANCELLED") ? `
                                                    <button class="btn btn-sm btn-success pay-apt-btn" data-id="${a.appointmentId}">Collect Fee</button>
                                                ` : ""}
                                            </div>
                                        </td>
                                    </tr>
                                `).join("")}
                            </tbody>
                        </table>
                    ` : `<div class="empty-state">No appointments found.</div>`}
                </div>
            </div>
        `;

        $("aptDateFilter").onchange = (e) => {
            state.appointmentDateFilter = e.target.value;
            render();
        };
        $("clearAptDateBtn")?.addEventListener("click", () => {
            state.appointmentDateFilter = "";
            render();
        });
        $("quickBookBtn").onclick = () => openRescheduleOrBookModal(null);
        attachAppointmentRowHandlers(root);
    }

    function attachAppointmentRowHandlers(root) {
        root.querySelectorAll(".confirm-apt-btn").forEach((btn) => {
            btn.onclick = () => changeAppointmentStatus(btn.dataset.id, "CONFIRMED");
        });
        root.querySelectorAll(".cancel-apt-btn").forEach((btn) => {
            btn.onclick = () => {
                if (confirm("Cancel this appointment?")) {
                    changeAppointmentStatus(btn.dataset.id, "CANCELLED");
                }
            };
        });
        root.querySelectorAll(".resched-apt-btn").forEach((btn) => {
            btn.onclick = () => {
                const apt = state.appointments.find((a) => a.appointmentId === Number(btn.dataset.id));
                openRescheduleOrBookModal(apt);
            };
        });
        root.querySelectorAll(".pay-apt-btn").forEach((btn) => {
            btn.onclick = () => {
                const apt = state.appointments.find((a) => a.appointmentId === Number(btn.dataset.id));
                openPaymentModal(apt);
            };
        });
    }

    async function changeAppointmentStatus(id, status) {
        try {
            await Api.appointments.updateStatus(id, status);
            showToast(`Appointment #${id} marked ${status}`, "success");
            await loadAllData();
            render();
        } catch (err) {
            showToast(err.message, "error");
        }
    }

    function openRescheduleOrBookModal(apt = null) {
        const isReschedule = Boolean(apt);
        const availableDocs = state.doctors.filter((d) => d.availabilityStatus === "AVAILABLE");
        openModal(isReschedule ? `Reschedule Appointment #${apt.appointmentId}` : "Book New Appointment", `
            <form id="modalAptForm" class="form-grid">
                <div class="form-group">
                    <label>Patient *</label>
                    <select class="select-input" name="patientId" required>
                        ${state.patients.map((p) => `
                            <option value="${p.patientId}" ${apt?.patientId === p.patientId ? "selected" : ""}>
                                ${escapeHtml(p.patientName)} (${escapeHtml(p.phone)})
                            </option>
                        `).join("")}
                    </select>
                </div>
                <div class="form-group">
                    <label>Doctor *</label>
                    <select class="select-input" name="doctorId" required>
                        ${(isReschedule ? state.doctors : availableDocs).map((d) => `
                            <option value="${d.doctorId}" ${apt?.doctorId === d.doctorId ? "selected" : ""}>
                                ${escapeHtml(d.doctorName)} — ${escapeHtml(d.departmentName)} (${formatCurrency(d.consultationFee)})
                            </option>
                        `).join("")}
                    </select>
                </div>
                <div class="form-group">
                    <label>Date *</label>
                    <input class="input" type="date" name="appointmentDate" min="${todayIso()}" required value="${apt?.appointmentDate || todayIso()}">
                </div>
                <div class="form-group">
                    <label>Time Slot *</label>
                    <select class="select-input" name="appointmentTime" required>
                        ${TIME_SLOTS.map((slot) => `
                            <option value="${slot}" ${apt?.appointmentTime === slot ? "selected" : ""}>${formatTime(slot)}</option>
                        `).join("")}
                    </select>
                </div>
                <div class="form-group full">
                    <label>Visit Reason</label>
                    <textarea name="reason" placeholder="Describe symptoms or checkup purpose">${escapeHtml(apt?.reason || "")}</textarea>
                </div>
                <div class="form-actions full">
                    <button type="button" class="btn btn-outline" id="cancelModalBtn">Cancel</button>
                    <button type="submit" class="btn btn-primary">${isReschedule ? "Save Schedule" : "Book Appointment"}</button>
                </div>
            </form>
        `);
        $("cancelModalBtn").onclick = closeModal;
        $("modalAptForm").onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const payload = {
                patientId: Number(fd.get("patientId")),
                doctorId: Number(fd.get("doctorId")),
                appointmentDate: fd.get("appointmentDate"),
                appointmentTime: fd.get("appointmentTime"),
                reason: fd.get("reason"),
                status: apt?.status || "BOOKED"
            };
            try {
                if (isReschedule) {
                    await Api.appointments.reschedule(apt.appointmentId, payload);
                    showToast("Appointment rescheduled", "success");
                } else {
                    await Api.appointments.book(payload);
                    showToast("Appointment booked", "success");
                }
                closeModal();
                await loadAllData();
                render();
            } catch (err) {
                showToast(err.message, "error");
            }
        };
    }

    // ==================== PAYMENTS ====================
    function renderPaymentsView(root) {
        const filtered = state.paymentStatusFilter === "ALL"
            ? state.payments
            : state.payments.filter((p) => p.paymentStatus === state.paymentStatusFilter);

        const totalPaid = state.payments
            .filter((p) => p.paymentStatus === "PAID")
            .reduce((s, p) => s + Number(p.amount), 0);

        root.innerHTML = `
            <div class="kpi-grid">
                <div class="kpi-card">
                    <div class="kpi-label">Total Collected (PAID)</div>
                    <div class="kpi-value">${formatCurrency(totalPaid)}</div>
                </div>
                <div class="kpi-card">
                    <div class="kpi-label">Paid Transactions</div>
                    <div class="kpi-value">${state.payments.filter((p) => p.paymentStatus === "PAID").length}</div>
                </div>
                <div class="kpi-card">
                    <div class="kpi-label">Pending Payments</div>
                    <div class="kpi-value">${state.payments.filter((p) => p.paymentStatus === "PENDING").length}</div>
                </div>
            </div>

            <div class="card">
                <div class="card-header">
                    <div class="card-title">Payment Transactions (${filtered.length})</div>
                    <div class="toolbar">
                        <select class="select-input" id="payStatusFilter" style="width:auto;">
                            ${["ALL", "PAID", "PENDING", "FAILED", "REFUNDED"].map((s) => `
                                <option value="${s}" ${state.paymentStatusFilter === s ? "selected" : ""}>${s}</option>
                            `).join("")}
                        </select>
                        <button class="btn btn-primary" id="newPaymentBtn">+ Record Payment</button>
                    </div>
                </div>
                <div class="table-wrap">
                    ${filtered.length ? `
                        <table>
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Patient</th>
                                    <th>Appointment</th>
                                    <th>Amount</th>
                                    <th>Method</th>
                                    <th>Status</th>
                                    <th>Date</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${filtered.map((p) => `
                                    <tr>
                                        <td>#${p.paymentId}</td>
                                        <td class="cell-main">${escapeHtml(p.patientName)}</td>
                                        <td>
                                            <div class="cell-main">Appt #${p.appointmentId}</div>
                                            <div class="cell-sub">${escapeHtml(p.doctorName)} · ${escapeHtml(p.appointmentDate)}</div>
                                        </td>
                                        <td><strong>${formatCurrency(p.amount)}</strong></td>
                                        <td>${escapeHtml(p.paymentMethod)}</td>
                                        <td>${statusBadge(p.paymentStatus)}</td>
                                        <td>${formatDateTime(p.transactionDate)}</td>
                                        <td>
                                            <div class="actions-row">
                                                ${p.paymentStatus !== "PAID" ? `<button class="btn btn-sm btn-success mark-paid-btn" data-id="${p.paymentId}">Mark Paid</button>` : ""}
                                                ${p.paymentStatus === "PAID" ? `<button class="btn btn-sm btn-outline mark-refund-btn" data-id="${p.paymentId}">Refund</button>` : ""}
                                            </div>
                                        </td>
                                    </tr>
                                `).join("")}
                            </tbody>
                        </table>
                    ` : `<div class="empty-state">No payments match this status.</div>`}
                </div>
            </div>
        `;

        $("payStatusFilter").onchange = (e) => {
            state.paymentStatusFilter = e.target.value;
            render();
        };
        $("newPaymentBtn").onclick = () => openPaymentModal();
        root.querySelectorAll(".mark-paid-btn").forEach((btn) => {
            btn.onclick = () => updateExistingPaymentStatus(Number(btn.dataset.id), "PAID");
        });
        root.querySelectorAll(".mark-refund-btn").forEach((btn) => {
            btn.onclick = () => updateExistingPaymentStatus(Number(btn.dataset.id), "REFUNDED");
        });
    }

    async function updateExistingPaymentStatus(paymentId, newStatus) {
        const payment = state.payments.find((p) => p.paymentId === paymentId);
        if (!payment) return;
        try {
            await Api.payments.update(paymentId, {
                patientId: payment.patientId,
                appointmentId: payment.appointmentId,
                amount: Number(payment.amount),
                paymentMethod: payment.paymentMethod,
                paymentStatus: newStatus
            });
            showToast(`Payment #${paymentId} updated to ${newStatus}`, "success");
            await loadAllData();
            render();
        } catch (err) {
            showToast(err.message, "error");
        }
    }

    function openPaymentModal(preselectedApt = null) {
        const eligible = state.appointments.filter((a) => a.status !== "CANCELLED");
        if (!eligible.length) {
            showToast("No active appointments available for payment", "error");
            return;
        }
        const initialApt = preselectedApt || eligible[0];
        openModal("Record Consultation Payment", `
            <form id="paymentForm" class="form-grid">
                <div class="form-group full">
                    <label>Appointment *</label>
                    <select class="select-input" name="appointmentId" id="payAptSelect" required>
                        ${eligible.map((a) => `
                            <option value="${a.appointmentId}" ${a.appointmentId === initialApt.appointmentId ? "selected" : ""}>
                                Appt #${a.appointmentId} — ${escapeHtml(a.patientName)} with ${escapeHtml(a.doctorName)} (${formatCurrency(a.consultationFee)})
                            </option>
                        `).join("")}
                    </select>
                </div>
                <div class="form-group">
                    <label>Consultation Fee (₹) *</label>
                    <input class="input" name="amount" id="payAmountInput" type="number" step="0.01" required value="${initialApt.consultationFee}">
                </div>
                <div class="form-group">
                    <label>Payment Method *</label>
                    <select class="select-input" name="paymentMethod" required>
                        <option value="UPI">UPI</option>
                        <option value="CARD">CARD</option>
                        <option value="CASH">CASH</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Payment Status *</label>
                    <select class="select-input" name="paymentStatus" required>
                        <option value="PAID">PAID</option>
                        <option value="PENDING">PENDING</option>
                    </select>
                </div>
                <div class="form-actions full">
                    <button type="button" class="btn btn-outline" id="cancelModalBtn">Cancel</button>
                    <button type="submit" class="btn btn-primary">Submit Payment</button>
                </div>
            </form>
        `);
        $("cancelModalBtn").onclick = closeModal;
        $("payAptSelect").onchange = (e) => {
            const apt = eligible.find((a) => a.appointmentId === Number(e.target.value));
            if (apt) $("payAmountInput").value = apt.consultationFee;
        };
        $("paymentForm").onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const apt = eligible.find((a) => a.appointmentId === Number(fd.get("appointmentId")));
            try {
                await Api.payments.create({
                    patientId: apt.patientId,
                    appointmentId: apt.appointmentId,
                    amount: Number(fd.get("amount")),
                    paymentMethod: fd.get("paymentMethod"),
                    paymentStatus: fd.get("paymentStatus")
                });
                showToast("Payment recorded successfully", "success");
                closeModal();
                await loadAllData();
                render();
            } catch (err) {
                showToast(err.message, "error");
            }
        };
    }

    // ==================== RECEPTIONIST DESK ====================
    function renderReceptionDesk(root) {
        const availableDocs = state.doctors.filter((d) => d.availabilityStatus === "AVAILABLE");

        root.innerHTML = `
            <div class="grid-2">
                <div class="card">
                    <div class="card-header">
                        <div class="card-title">Quick Patient Registration</div>
                    </div>
                    <div class="card-body">
                        <form id="recPatientForm" class="form-grid">
                            <div class="form-group">
                                <label>Patient Name *</label>
                                <input class="input" name="patientName" required placeholder="e.g., Rahul Sharma">
                            </div>
                            <div class="form-group">
                                <label>Phone *</label>
                                <input class="input" name="phone" required placeholder="9876543211">
                            </div>
                            <div class="form-group">
                                <label>Email *</label>
                                <input class="input" name="email" type="email" required placeholder="rahul@gmail.com">
                            </div>
                            <div class="form-group">
                                <label>Date of Birth *</label>
                                <input class="input" name="dateOfBirth" type="date" max="${todayIso()}" required>
                            </div>
                            <div class="form-group">
                                <label>Gender *</label>
                                <select class="select-input" name="gender" required>
                                    <option value="MALE">MALE</option>
                                    <option value="FEMALE">FEMALE</option>
                                    <option value="OTHER">OTHER</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label>Blood Group *</label>
                                <select class="select-input" name="bloodGroup" required>
                                    ${["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"].map((bg) => `<option value="${bg}">${bg}</option>`).join("")}
                                </select>
                            </div>
                            <div class="form-group full">
                                <label>Address *</label>
                                <input class="input" name="address" required placeholder="City, State">
                            </div>
                            <div class="form-actions full">
                                <button type="submit" class="btn btn-primary">Register Patient</button>
                            </div>
                        </form>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <div class="card-title">Schedule Appointment</div>
                    </div>
                    <div class="card-body">
                        <form id="recBookingForm" class="form-grid">
                            <div class="form-group full">
                                <label>Select Patient *</label>
                                <select class="select-input" name="patientId" required>
                                    ${state.patients.map((p) => `
                                        <option value="${p.patientId}">${escapeHtml(p.patientName)} (${escapeHtml(p.phone)})</option>
                                    `).join("")}
                                </select>
                            </div>
                            <div class="form-group full">
                                <label>Select Available Doctor *</label>
                                <select class="select-input" name="doctorId" required>
                                    ${availableDocs.map((d) => `
                                        <option value="${d.doctorId}">
                                            ${escapeHtml(d.doctorName)} — ${escapeHtml(d.departmentName)} (${formatCurrency(d.consultationFee)})
                                        </option>
                                    `).join("")}
                                </select>
                            </div>
                            <div class="form-group">
                                <label>Date *</label>
                                <input class="input" type="date" name="appointmentDate" min="${todayIso()}" value="${todayIso()}" required>
                            </div>
                            <div class="form-group">
                                <label>Time Slot *</label>
                                <select class="select-input" name="appointmentTime" required>
                                    ${TIME_SLOTS.map((s) => `<option value="${s}">${formatTime(s)}</option>`).join("")}
                                </select>
                            </div>
                            <div class="form-group">
                                <label>Initial Status</label>
                                <select class="select-input" name="status">
                                    <option value="CONFIRMED">CONFIRMED</option>
                                    <option value="BOOKED">BOOKED</option>
                                </select>
                            </div>
                            <div class="form-group full">
                                <label>Reason for Visit</label>
                                <textarea name="reason" placeholder="Consultation reason..."></textarea>
                            </div>
                            <div class="form-actions full">
                                <button type="submit" class="btn btn-primary">Schedule Appointment</button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header">
                    <div class="card-title">Quick Patient Lookup (Search by Name or Phone)</div>
                    <div class="toolbar">
                        <input class="input" id="recLookupInput" placeholder="Enter patient name or phone..." style="width:260px;">
                        <button class="btn btn-outline" id="recLookupBtn">Search</button>
                    </div>
                </div>
                <div class="card-body" id="recLookupResult">
                    <div class="cell-sub">Enter a name (e.g., Rahul) or exact phone number to search the patient directory.</div>
                </div>
            </div>
        `;

        $("recPatientForm").onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            try {
                const created = await Api.patients.register(Object.fromEntries(fd.entries()));
                showToast(`Registered ${created.patientName} (#${created.patientId})`, "success");
                await loadAllData();
                render();
            } catch (err) {
                showToast(err.message, "error");
            }
        };

        $("recBookingForm").onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            try {
                await Api.appointments.book({
                    patientId: Number(fd.get("patientId")),
                    doctorId: Number(fd.get("doctorId")),
                    appointmentDate: fd.get("appointmentDate"),
                    appointmentTime: fd.get("appointmentTime"),
                    status: fd.get("status"),
                    reason: fd.get("reason")
                });
                showToast("Appointment scheduled successfully", "success");
                await loadAllData();
                render();
            } catch (err) {
                showToast(err.message, "error");
            }
        };

        $("recLookupBtn").onclick = async () => {
            const term = $("recLookupInput").value.trim();
            if (!term) return;
            try {
                const results = /^\d+$/.test(term)
                    ? [await Api.patients.byPhone(term)]
                    : await Api.patients.search(term);
                $("recLookupResult").innerHTML = results.length
                    ? `<table><thead><tr><th>ID</th><th>Name</th><th>Phone</th><th>Email</th><th>Blood</th><th>Address</th></tr></thead><tbody>` +
                      results.map((p) => `<tr><td>#${p.patientId}</td><td><strong>${escapeHtml(p.patientName)}</strong></td><td>${escapeHtml(p.phone)}</td><td>${escapeHtml(p.email)}</td><td>${escapeHtml(p.bloodGroup)}</td><td>${escapeHtml(p.address)}</td></tr>`).join("") +
                      `</tbody></table>`
                    : `<div class="empty-state">No patients matched "${escapeHtml(term)}".</div>`;
            } catch (err) {
                $("recLookupResult").innerHTML = `<div class="empty-state">${escapeHtml(err.message)}</div>`;
            }
        };
    }

    // ==================== DOCTOR DASHBOARD ====================
    function renderDoctorDashboard(root) {
        const doctor = state.doctors.find((d) => d.doctorId === state.activeDoctorId);
        if (!doctor) {
            root.innerHTML = `<div class="empty-state">No doctor profile available.</div>`;
            return;
        }

        const today = todayIso();
        const docAppointments = state.appointments.filter((a) => a.doctorId === doctor.doctorId);
        const todaysList = docAppointments.filter((a) => a.appointmentDate === today);
        const displayed = state.doctorDateFilter === "TODAY" ? todaysList : docAppointments;

        root.innerHTML = `
            <div class="kpi-grid">
                <div class="kpi-card">
                    <div class="kpi-label">Active Doctor</div>
                    <div class="kpi-value" style="font-size:20px;">${escapeHtml(doctor.doctorName)}</div>
                    <div class="kpi-sub">${escapeHtml(doctor.specialization)} · ${escapeHtml(doctor.departmentName)}</div>
                </div>
                <div class="kpi-card">
                    <div class="kpi-label">Today's Appointments</div>
                    <div class="kpi-value">${todaysList.length}</div>
                    <div class="kpi-sub">Scheduled for ${today}</div>
                </div>
                <div class="kpi-card">
                    <div class="kpi-label">Pending Consultations</div>
                    <div class="kpi-value">${docAppointments.filter((a) => a.status === "BOOKED" || a.status === "CONFIRMED").length}</div>
                    <div class="kpi-sub">Booked or Confirmed</div>
                </div>
                <div class="kpi-card">
                    <div class="kpi-label">Completed Consultations</div>
                    <div class="kpi-value">${docAppointments.filter((a) => a.status === "COMPLETED").length}</div>
                    <div class="kpi-sub">Consultation fee: ${formatCurrency(doctor.consultationFee)}</div>
                </div>
            </div>

            <div class="card">
                <div class="card-header">
                    <div class="card-title">Doctor Appointments (${displayed.length})</div>
                    <div class="toolbar">
                        <button class="btn btn-sm ${state.doctorDateFilter === "TODAY" ? "btn-primary" : "btn-outline"}" id="docFilterToday">Today Only</button>
                        <button class="btn btn-sm ${state.doctorDateFilter === "ALL" ? "btn-primary" : "btn-outline"}" id="docFilterAll">All Scheduled</button>
                    </div>
                </div>
                <div class="table-wrap">
                    ${displayed.length ? `
                        <table>
                            <thead>
                                <tr>
                                    <th>Date & Time</th>
                                    <th>Patient Details</th>
                                    <th>Reason</th>
                                    <th>Consultation Record</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${displayed.map((a) => {
                                    const pat = state.patients.find((p) => p.patientId === a.patientId);
                                    const rec = state.medicalRecords.find((r) => r.appointmentId === a.appointmentId);
                                    return `
                                        <tr>
                                            <td>
                                                <div class="cell-main">${escapeHtml(a.appointmentDate)}</div>
                                                <div class="cell-sub">${formatTime(a.appointmentTime)}</div>
                                            </td>
                                            <td>
                                                <div class="cell-main">${escapeHtml(a.patientName)}</div>
                                                <div class="cell-sub">${pat ? `${escapeHtml(pat.gender)} · Blood ${escapeHtml(pat.bloodGroup)} · ${escapeHtml(pat.phone)}` : escapeHtml(a.patientPhone)}</div>
                                            </td>
                                            <td>${escapeHtml(a.reason || "-")}</td>
                                            <td>
                                                ${rec ? `<span class="badge badge-success">Recorded</span>` : `<span class="badge badge-muted">Not Created</span>`}
                                            </td>
                                            <td>${statusBadge(a.status)}</td>
                                            <td>
                                                <div class="actions-row">
                                                    ${a.status === "BOOKED" ? `<button class="btn btn-sm btn-outline confirm-apt-btn" data-id="${a.appointmentId}">Confirm</button>` : ""}
                                                    ${a.status !== "CANCELLED" ? `
                                                        <button class="btn btn-sm btn-primary consult-btn" data-id="${a.appointmentId}">
                                                            ${rec ? "Edit Record" : "Add Consultation"}
                                                        </button>
                                                    ` : ""}
                                                    ${(a.status === "BOOKED" || a.status === "CONFIRMED") ? `
                                                        <button class="btn btn-sm btn-success complete-apt-btn" data-id="${a.appointmentId}">Complete</button>
                                                    ` : ""}
                                                </div>
                                            </td>
                                        </tr>
                                    `;
                                }).join("")}
                            </tbody>
                        </table>
                    ` : `<div class="empty-state">No appointments for this doctor in the selected view.</div>`}
                </div>
            </div>
        `;

        $("docFilterToday").onclick = () => { state.doctorDateFilter = "TODAY"; render(); };
        $("docFilterAll").onclick = () => { state.doctorDateFilter = "ALL"; render(); };
        attachAppointmentRowHandlers(root);
        root.querySelectorAll(".complete-apt-btn").forEach((btn) => {
            btn.onclick = () => changeAppointmentStatus(btn.dataset.id, "COMPLETED");
        });
        root.querySelectorAll(".consult-btn").forEach((btn) => {
            btn.onclick = () => {
                const apt = state.appointments.find((a) => a.appointmentId === Number(btn.dataset.id));
                const existingRec = state.medicalRecords.find((r) => r.appointmentId === apt.appointmentId);
                openConsultationModal(apt, existingRec);
            };
        });
    }

    function renderDoctorRecords(root) {
        const doctor = state.doctors.find((d) => d.doctorId === state.activeDoctorId);
        if (!doctor) {
            root.innerHTML = `<div class="empty-state">No doctor selected.</div>`;
            return;
        }
        const recs = state.medicalRecords.filter((r) => r.doctorId === doctor.doctorId);

        root.innerHTML = `
            <div class="card">
                <div class="card-header">
                    <div class="card-title">Consultation Records by ${escapeHtml(doctor.doctorName)} (${recs.length})</div>
                </div>
                <div class="card-body" style="display:flex;flex-direction:column;gap:14px;">
                    ${recs.length ? recs.map((r) => `
                        <div class="record-card">
                            <div class="record-meta">
                                <div>
                                    <strong>${escapeHtml(r.patientName)}</strong>
                                    <span class="cell-sub"> · Appt #${r.appointmentId} (${escapeHtml(r.appointmentDate)} ${formatTime(r.appointmentTime)})</span>
                                </div>
                                <div class="actions-row">
                                    <span class="cell-sub">${formatDateTime(r.recordDate)}</span>
                                    <button class="btn btn-sm btn-outline edit-rec-btn" data-id="${r.recordId}">Update Record</button>
                                </div>
                            </div>
                            <div class="record-fields">
                                <div><div class="record-field-label">Symptoms</div>${escapeHtml(r.symptoms)}</div>
                                <div><div class="record-field-label">Diagnosis</div>${escapeHtml(r.diagnosis)}</div>
                                <div><div class="record-field-label">Prescription</div>${escapeHtml(r.prescription)}</div>
                                <div><div class="record-field-label">Notes</div>${escapeHtml(r.notes || "-")}</div>
                            </div>
                        </div>
                    `).join("") : `<div class="empty-state">No consultation records created by this doctor yet.</div>`}
                </div>
            </div>
        `;

        root.querySelectorAll(".edit-rec-btn").forEach((btn) => {
            btn.onclick = () => {
                const rec = state.medicalRecords.find((r) => r.recordId === Number(btn.dataset.id));
                const apt = state.appointments.find((a) => a.appointmentId === rec.appointmentId);
                openConsultationModal(apt, rec);
            };
        });
    }

    function openConsultationModal(apt, existingRec = null) {
        const isEdit = Boolean(existingRec);
        openModal(isEdit ? `Update Consultation Record (Appt #${apt.appointmentId})` : `Create Consultation Record (Appt #${apt.appointmentId})`, `
            <div style="margin-bottom:14px;padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;">
                <strong>Patient:</strong> ${escapeHtml(apt.patientName)} &nbsp;|&nbsp;
                <strong>Doctor:</strong> ${escapeHtml(apt.doctorName)} &nbsp;|&nbsp;
                <strong>Date:</strong> ${escapeHtml(apt.appointmentDate)} ${formatTime(apt.appointmentTime)}
            </div>
            <form id="consultForm" class="form-grid">
                <div class="form-group full">
                    <label>Symptoms *</label>
                    <textarea name="symptoms" required placeholder="Observed patient symptoms...">${escapeHtml(existingRec?.symptoms || "")}</textarea>
                </div>
                <div class="form-group full">
                    <label>Diagnosis *</label>
                    <textarea name="diagnosis" required placeholder="Clinical evaluation and diagnosis...">${escapeHtml(existingRec?.diagnosis || "")}</textarea>
                </div>
                <div class="form-group full">
                    <label>Prescription *</label>
                    <textarea name="prescription" required placeholder="Medications, dosage, duration...">${escapeHtml(existingRec?.prescription || "")}</textarea>
                </div>
                <div class="form-group full">
                    <label>Additional Notes</label>
                    <textarea name="notes" placeholder="Follow-up recommendations...">${escapeHtml(existingRec?.notes || "")}</textarea>
                </div>
                <div class="form-actions full">
                    <button type="button" class="btn btn-outline" id="cancelModalBtn">Cancel</button>
                    <button type="submit" class="btn btn-primary">${isEdit ? "Update Record" : "Save Consultation Record"}</button>
                </div>
            </form>
        `);
        $("cancelModalBtn").onclick = closeModal;
        $("consultForm").onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const payload = {
                patientId: apt.patientId,
                doctorId: state.activeDoctorId || apt.doctorId,
                appointmentId: apt.appointmentId,
                symptoms: fd.get("symptoms"),
                diagnosis: fd.get("diagnosis"),
                prescription: fd.get("prescription"),
                notes: fd.get("notes")
            };
            try {
                if (isEdit) {
                    await Api.medicalRecords.update(existingRec.recordId, payload);
                    showToast("Consultation record updated", "success");
                } else {
                    await Api.medicalRecords.create(payload);
                    showToast("Consultation record saved", "success");
                }
                closeModal();
                await loadAllData();
                render();
            } catch (err) {
                showToast(err.message, "error");
            }
        };
    }

    // ==================== PATIENT PORTAL ====================
    function renderPatientBooking(root) {
        const patient = state.patients.find((p) => p.patientId === state.activePatientId);
        const activeDepts = state.departments.filter((d) => d.departmentStatus === "ACTIVE");

        if (!patient) {
            root.innerHTML = `
                <div class="card">
                    <div class="card-body">
                        <div class="empty-state">
                            No patient profile selected.
                            <div style="margin-top:12px;">
                                <button class="btn btn-primary" id="patQuickRegBtn">Register as New Patient</button>
                            </div>
                        </div>
                    </div>
                </div>
            `;
            $("patQuickRegBtn").onclick = () => openPatientModal();
            return;
        }

        const defaultDeptId = activeDepts[0]?.departmentId || "";
        root.innerHTML = `
            <div class="card">
                <div class="card-header">
                    <div class="card-title">Book Doctor Appointment — ${escapeHtml(patient.patientName)}</div>
                    <button class="btn btn-sm btn-outline" id="newPatientBtn">+ New Patient Account</button>
                </div>
                <div class="card-body">
                    <form id="patientBookingForm" class="form-grid">
                        <div class="form-group">
                            <label>1. Select Department *</label>
                            <select class="select-input" id="wizDeptSelect" required>
                                ${activeDepts.map((d) => `
                                    <option value="${d.departmentId}" ${d.departmentId === defaultDeptId ? "selected" : ""}>
                                        ${escapeHtml(d.departmentName)} (Floor ${d.floorNumber})
                                    </option>
                                `).join("")}
                            </select>
                        </div>
                        <div class="form-group">
                            <label>2. Select Available Doctor *</label>
                            <select class="select-input" id="wizDoctorSelect" required></select>
                        </div>
                        <div class="form-group">
                            <label>3. Select Date *</label>
                            <input class="input" type="date" id="wizDateInput" min="${todayIso()}" value="${todayIso()}" required>
                        </div>
                        <div class="form-group">
                            <label>Consultation Fee</label>
                            <input class="input" id="wizFeeDisplay" readonly value="-">
                        </div>
                        <div class="form-group full">
                            <label>4. Select Available Time Slot *</label>
                            <div class="slot-grid" id="wizSlotGrid"></div>
                            <input type="hidden" id="wizSelectedSlot" required>
                        </div>
                        <div class="form-group full">
                            <label>5. Reason for Visit *</label>
                            <textarea id="wizReasonInput" required placeholder="Briefly describe your symptoms or consultation request..."></textarea>
                        </div>
                        <div class="form-actions full">
                            <button type="submit" class="btn btn-primary" id="wizSubmitBtn">Book Appointment</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        $("newPatientBtn").onclick = () => openPatientModal();

        const updateDoctorsForDept = () => {
            const deptId = Number($("wizDeptSelect").value);
            const docs = state.doctors.filter(
                (d) => d.departmentId === deptId && d.availabilityStatus === "AVAILABLE"
            );
            const docSelect = $("wizDoctorSelect");
            if (!docs.length) {
                docSelect.innerHTML = `<option value="">No available doctors in this department</option>`;
                $("wizFeeDisplay").value = "N/A";
                $("wizSlotGrid").innerHTML = `<div class="cell-sub">Select a department with available doctors.</div>`;
                $("wizSelectedSlot").value = "";
                return;
            }
            docSelect.innerHTML = docs.map((d) => `
                <option value="${d.doctorId}">
                    ${escapeHtml(d.doctorName)} — ${escapeHtml(d.specialization)} (${escapeHtml(d.qualification)})
                </option>
            `).join("");
            updateSlotsForDoctor();
        };

        const updateSlotsForDoctor = () => {
            const doctorId = Number($("wizDoctorSelect").value);
            const dateVal = $("wizDateInput").value;
            const doc = state.doctors.find((d) => d.doctorId === doctorId);
            $("wizFeeDisplay").value = doc ? formatCurrency(doc.consultationFee) : "-";

            const takenSlots = new Set(
                state.appointments
                    .filter((a) => a.doctorId === doctorId && a.appointmentDate === dateVal && a.status !== "CANCELLED")
                    .map((a) => a.appointmentTime)
            );

            let firstAvailable = "";
            $("wizSlotGrid").innerHTML = TIME_SLOTS.map((slot) => {
                const isTaken = takenSlots.has(slot);
                if (!isTaken && !firstAvailable) firstAvailable = slot;
                return `
                    <button type="button" class="slot-btn ${slot === firstAvailable ? "selected" : ""}"
                            data-slot="${slot}" ${isTaken ? "disabled title='Already booked'" : ""}>
                        ${formatTime(slot)}
                    </button>
                `;
            }).join("");

            $("wizSelectedSlot").value = firstAvailable;
            $("wizSlotGrid").querySelectorAll(".slot-btn:not(:disabled)").forEach((btn) => {
                btn.onclick = () => {
                    $("wizSlotGrid").querySelectorAll(".slot-btn").forEach((b) => b.classList.remove("selected"));
                    btn.classList.add("selected");
                    $("wizSelectedSlot").value = btn.dataset.slot;
                };
            });
        };

        $("wizDeptSelect").onchange = updateDoctorsForDept;
        $("wizDoctorSelect").onchange = updateSlotsForDoctor;
        $("wizDateInput").onchange = updateSlotsForDoctor;
        updateDoctorsForDept();

        $("patientBookingForm").onsubmit = async (e) => {
            e.preventDefault();
            const doctorId = Number($("wizDoctorSelect").value);
            const slot = $("wizSelectedSlot").value;
            if (!doctorId) {
                showToast("Please select an available doctor", "error");
                return;
            }
            if (!slot) {
                showToast("Please select an available time slot", "error");
                return;
            }
            try {
                await Api.appointments.book({
                    patientId: patient.patientId,
                    doctorId,
                    appointmentDate: $("wizDateInput").value,
                    appointmentTime: slot,
                    reason: $("wizReasonInput").value,
                    status: "BOOKED"
                });
                showToast("Appointment booked successfully!", "success");
                await loadAllData();
                state.tab = "pat-appointments";
                render();
            } catch (err) {
                showToast(err.message, "error");
            }
        };
    }

    function renderPatientAppointments(root) {
        const patient = state.patients.find((p) => p.patientId === state.activePatientId);
        if (!patient) {
            root.innerHTML = `<div class="empty-state">Select or register a patient profile.</div>`;
            return;
        }
        const list = state.appointments.filter((a) => a.patientId === patient.patientId);

        root.innerHTML = `
            <div class="card">
                <div class="card-header">
                    <div class="card-title">My Appointments — ${escapeHtml(patient.patientName)} (${list.length})</div>
                    <button class="btn btn-primary" id="patBookMoreBtn">+ Book Appointment</button>
                </div>
                <div class="table-wrap">
                    ${list.length ? `
                        <table>
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Date & Time</th>
                                    <th>Doctor & Department</th>
                                    <th>Reason</th>
                                    <th>Status</th>
                                    <th>Fee & Billing</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${list.map((a) => `
                                    <tr>
                                        <td>#${a.appointmentId}</td>
                                        <td>
                                            <div class="cell-main">${escapeHtml(a.appointmentDate)}</div>
                                            <div class="cell-sub">${formatTime(a.appointmentTime)}</div>
                                        </td>
                                        <td>
                                            <div class="cell-main">${escapeHtml(a.doctorName)}</div>
                                            <div class="cell-sub">${escapeHtml(a.departmentName)} · ${escapeHtml(a.doctorSpecialization)}</div>
                                        </td>
                                        <td>${escapeHtml(a.reason || "-")}</td>
                                        <td>${statusBadge(a.status)}</td>
                                        <td>
                                            <div class="cell-main">${formatCurrency(a.consultationFee)}</div>
                                            <div class="cell-sub">${a.paymentStatus ? statusBadge(a.paymentStatus) : `<span class="badge badge-muted">UNPAID</span>`}</div>
                                        </td>
                                        <td>
                                            <div class="actions-row">
                                                ${(a.status === "BOOKED" || a.status === "CONFIRMED") ? `
                                                    <button class="btn btn-sm btn-outline resched-apt-btn" data-id="${a.appointmentId}">Reschedule</button>
                                                    <button class="btn btn-sm btn-danger cancel-apt-btn" data-id="${a.appointmentId}">Cancel</button>
                                                ` : ""}
                                                ${(!a.paymentStatus && a.status !== "CANCELLED") ? `
                                                    <button class="btn btn-sm btn-success pay-apt-btn" data-id="${a.appointmentId}">Pay Fee</button>
                                                ` : ""}
                                            </div>
                                        </td>
                                    </tr>
                                `).join("")}
                            </tbody>
                        </table>
                    ` : `<div class="empty-state">You have no appointments yet.</div>`}
                </div>
            </div>
        `;
        $("patBookMoreBtn").onclick = () => { state.tab = "pat-book"; render(); };
        attachAppointmentRowHandlers(root);
    }

    function renderPatientRecords(root) {
        const patient = state.patients.find((p) => p.patientId === state.activePatientId);
        if (!patient) {
            root.innerHTML = `<div class="empty-state">Select a patient profile.</div>`;
            return;
        }
        const recs = state.medicalRecords.filter((r) => r.patientId === patient.patientId);

        root.innerHTML = `
            <div class="card">
                <div class="card-header">
                    <div class="card-title">Medical & Consultation History — ${escapeHtml(patient.patientName)} (${recs.length})</div>
                </div>
                <div class="card-body" style="display:flex;flex-direction:column;gap:14px;">
                    ${recs.length ? recs.map((r) => `
                        <div class="record-card">
                            <div class="record-meta">
                                <div>
                                    <strong>${escapeHtml(r.doctorName)}</strong>
                                    <span class="cell-sub">(${escapeHtml(r.doctorSpecialization)}) · Appt #${r.appointmentId}</span>
                                </div>
                                <span class="cell-sub">Consultation: ${escapeHtml(r.appointmentDate)} ${formatTime(r.appointmentTime)}</span>
                            </div>
                            <div class="record-fields">
                                <div><div class="record-field-label">Symptoms</div>${escapeHtml(r.symptoms)}</div>
                                <div><div class="record-field-label">Diagnosis</div>${escapeHtml(r.diagnosis)}</div>
                                <div><div class="record-field-label">Prescription</div>${escapeHtml(r.prescription)}</div>
                                <div><div class="record-field-label">Doctor Notes</div>${escapeHtml(r.notes || "-")}</div>
                            </div>
                        </div>
                    `).join("") : `<div class="empty-state">No medical consultation records found for this patient.</div>`}
                </div>
            </div>
        `;
    }

    function renderPatientPayments(root) {
        const patient = state.patients.find((p) => p.patientId === state.activePatientId);
        if (!patient) {
            root.innerHTML = `<div class="empty-state">Select a patient profile.</div>`;
            return;
        }
        const pays = state.payments.filter((p) => p.patientId === patient.patientId);

        root.innerHTML = `
            <div class="card">
                <div class="card-header">
                    <div class="card-title">Payment History — ${escapeHtml(patient.patientName)} (${pays.length})</div>
                </div>
                <div class="table-wrap">
                    ${pays.length ? `
                        <table>
                            <thead>
                                <tr>
                                    <th>Receipt #</th>
                                    <th>Appointment</th>
                                    <th>Doctor</th>
                                    <th>Amount</th>
                                    <th>Method</th>
                                    <th>Status</th>
                                    <th>Transaction Date</th>
                                    <th>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${pays.map((p) => `
                                    <tr>
                                        <td>#${p.paymentId}</td>
                                        <td>Appt #${p.appointmentId} (${escapeHtml(p.appointmentDate)})</td>
                                        <td>${escapeHtml(p.doctorName)}</td>
                                        <td><strong>${formatCurrency(p.amount)}</strong></td>
                                        <td>${escapeHtml(p.paymentMethod)}</td>
                                        <td>${statusBadge(p.paymentStatus)}</td>
                                        <td>${formatDateTime(p.transactionDate)}</td>
                                        <td>
                                            ${p.paymentStatus === "PENDING" ? `<button class="btn btn-sm btn-success pat-pay-now" data-id="${p.paymentId}">Pay Now</button>` : "-"}
                                        </td>
                                    </tr>
                                `).join("")}
                            </tbody>
                        </table>
                    ` : `<div class="empty-state">No payment history yet.</div>`}
                </div>
            </div>
        `;

        root.querySelectorAll(".pat-pay-now").forEach((btn) => {
            btn.onclick = () => updateExistingPaymentStatus(Number(btn.dataset.id), "PAID");
        });
    }

    function renderPatientProfile(root) {
        const patient = state.patients.find((p) => p.patientId === state.activePatientId);
        if (!patient) {
            root.innerHTML = `<div class="empty-state">Select or register a patient profile.</div>`;
            return;
        }
        root.innerHTML = `
            <div class="card">
                <div class="card-header">
                    <div class="card-title">Patient Profile — #${patient.patientId} ${escapeHtml(patient.patientName)}</div>
                    <span class="cell-sub">Registered: ${formatDateTime(patient.registeredAt)}</span>
                </div>
                <div class="card-body">
                    <form id="patProfileForm" class="form-grid">
                        <div class="form-group">
                            <label>Full Name *</label>
                            <input class="input" name="patientName" required value="${escapeHtml(patient.patientName)}">
                        </div>
                        <div class="form-group">
                            <label>Email *</label>
                            <input class="input" name="email" type="email" required value="${escapeHtml(patient.email)}">
                        </div>
                        <div class="form-group">
                            <label>Phone *</label>
                            <input class="input" name="phone" required value="${escapeHtml(patient.phone)}">
                        </div>
                        <div class="form-group">
                            <label>Date of Birth *</label>
                            <input class="input" name="dateOfBirth" type="date" max="${todayIso()}" required value="${escapeHtml(patient.dateOfBirth)}">
                        </div>
                        <div class="form-group">
                            <label>Gender *</label>
                            <select class="select-input" name="gender" required>
                                <option value="MALE" ${patient.gender === "MALE" ? "selected" : ""}>MALE</option>
                                <option value="FEMALE" ${patient.gender === "FEMALE" ? "selected" : ""}>FEMALE</option>
                                <option value="OTHER" ${patient.gender === "OTHER" ? "selected" : ""}>OTHER</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Blood Group *</label>
                            <select class="select-input" name="bloodGroup" required>
                                ${["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"].map((bg) => `
                                    <option value="${bg}" ${patient.bloodGroup === bg ? "selected" : ""}>${bg}</option>
                                `).join("")}
                            </select>
                        </div>
                        <div class="form-group full">
                            <label>Address *</label>
                            <input class="input" name="address" required value="${escapeHtml(patient.address)}">
                        </div>
                        <div class="form-actions full">
                            <button type="submit" class="btn btn-primary">Save Profile Changes</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        $("patProfileForm").onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            try {
                await Api.patients.update(patient.patientId, Object.fromEntries(fd.entries()));
                showToast("Profile updated successfully", "success");
                await loadAllData();
                render();
            } catch (err) {
                showToast(err.message, "error");
            }
        };
    }

    // ==================== INIT ====================
    async function init() {
        document.querySelectorAll(".role-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
                state.role = btn.dataset.role;
                state.tab = ROLE_NAV[state.role][0].id;
                render();
            });
        });

        $("refreshBtn").addEventListener("click", async () => {
            await loadAllData();
            render();
            showToast("Data synced with server", "info");
        });

        $("modalCloseBtn").addEventListener("click", closeModal);
        $("modalBackdrop").addEventListener("click", (e) => {
            if (e.target === $("modalBackdrop")) closeModal();
        });

        await loadAllData();
        render();
    }

    document.addEventListener("DOMContentLoaded", init);
})();
