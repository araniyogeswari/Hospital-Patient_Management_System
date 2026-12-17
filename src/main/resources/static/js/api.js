const Api = (() => {
    const BASE = "/api";

    async function request(path, options = {}) {
        const config = {
            headers: {
                "Content-Type": "application/json",
                ...(options.headers || {})
            },
            ...options
        };

        const response = await fetch(`${BASE}${path}`, config);
        const text = await response.text();
        let data = null;
        if (text) {
            try {
                data = JSON.parse(text);
            } catch {
                data = text;
            }
        }

        if (!response.ok) {
            let message = (data && data.message) ? data.message : `Request failed (${response.status})`;
            if (data && data.validationErrors) {
                const details = Object.entries(data.validationErrors)
                    .map(([field, err]) => `${field}: ${err}`)
                    .join("; ");
                if (details) {
                    message = `${message} (${details})`;
                }
            }
            const error = new Error(message);
            error.status = response.status;
            error.payload = data;
            throw error;
        }
        return data;
    }

    return {
        departments: {
            list: () => request("/departments"),
            get: (id) => request(`/departments/${id}`),
            create: (payload) => request("/departments", { method: "POST", body: JSON.stringify(payload) }),
            update: (id, payload) => request(`/departments/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
            remove: (id) => request(`/departments/${id}`, { method: "DELETE" })
        },
        doctors: {
            list: () => request("/doctors"),
            available: () => request("/doctors/available"),
            byDepartment: (id) => request(`/doctors/department/${id}`),
            bySpecialization: (name) => request(`/doctors/specialization/${encodeURIComponent(name)}`),
            create: (payload) => request("/doctors", { method: "POST", body: JSON.stringify(payload) }),
            update: (id, payload) => request(`/doctors/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
            remove: (id) => request(`/doctors/${id}`, { method: "DELETE" })
        },
        patients: {
            list: () => request("/patients"),
            get: (id) => request(`/patients/${id}`),
            search: (name) => request(`/patients/search?name=${encodeURIComponent(name)}`),
            byPhone: (phone) => request(`/patients/phone/${encodeURIComponent(phone)}`),
            register: (payload) => request("/patients", { method: "POST", body: JSON.stringify(payload) }),
            update: (id, payload) => request(`/patients/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
            remove: (id) => request(`/patients/${id}`, { method: "DELETE" })
        },
        appointments: {
            list: () => request("/appointments"),
            byPatient: (id) => request(`/appointments/patient/${id}`),
            byDoctor: (id) => request(`/appointments/doctor/${id}`),
            byDate: (date) => request(`/appointments/date/${date}`),
            book: (payload) => request("/appointments", { method: "POST", body: JSON.stringify(payload) }),
            reschedule: (id, payload) => request(`/appointments/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
            updateStatus: (id, status) => request(`/appointments/${id}/status/${status}`, { method: "PUT" }),
            remove: (id) => request(`/appointments/${id}`, { method: "DELETE" })
        },
        medicalRecords: {
            list: () => request("/medical-records"),
            byPatient: (id) => request(`/medical-records/patient/${id}`),
            byDoctor: (id) => request(`/medical-records/doctor/${id}`),
            create: (payload) => request("/medical-records", { method: "POST", body: JSON.stringify(payload) }),
            update: (id, payload) => request(`/medical-records/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
            remove: (id) => request(`/medical-records/${id}`, { method: "DELETE" })
        },
        payments: {
            list: () => request("/payments"),
            byPatient: (id) => request(`/payments/patient/${id}`),
            byStatus: (status) => request(`/payments/status/${status}`),
            byAppointment: (id) => request(`/payments/appointment/${id}`),
            create: (payload) => request("/payments", { method: "POST", body: JSON.stringify(payload) }),
            update: (id, payload) => request(`/payments/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
            remove: (id) => request(`/payments/${id}`, { method: "DELETE" })
        }
    };
})();
