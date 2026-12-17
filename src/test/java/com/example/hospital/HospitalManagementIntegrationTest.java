package com.example.hospital;

import com.example.hospital.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class HospitalManagementIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private PaymentRepository paymentRepository;
    @Autowired
    private MedicalRecordRepository medicalRecordRepository;
    @Autowired
    private AppointmentRepository appointmentRepository;
    @Autowired
    private PatientRepository patientRepository;
    @Autowired
    private DoctorRepository doctorRepository;
    @Autowired
    private DepartmentRepository departmentRepository;

    @BeforeEach
    void cleanDatabase() {
        paymentRepository.deleteAll();
        medicalRecordRepository.deleteAll();
        appointmentRepository.deleteAll();
        patientRepository.deleteAll();
        doctorRepository.deleteAll();
        departmentRepository.deleteAll();
    }

    @Test
    void staticFrontendLoadsSuccessfully() throws Exception {
        mockMvc.perform(get("/index.html"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("MediCare HMS")));
    }

    @Test
    void fullEndToEndHospitalWorkflowAndFilters() throws Exception {
        // 1. Create Department
        Long deptId = extractId(mockMvc.perform(post("/api/departments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "departmentName": "Cardiology",
                                  "description": "Heart and cardiovascular treatment",
                                  "floorNumber": 2,
                                  "departmentStatus": "ACTIVE"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.departmentName").value("Cardiology"))
                .andReturn(), "departmentId");

        // 2. Register Doctor
        Long doctorId = extractId(mockMvc.perform(post("/api/doctors")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "doctorName": "Dr. Arun Kumar",
                                  "email": "arun@hospital.com",
                                  "phone": "9876543210",
                                  "specialization": "Cardiologist",
                                  "qualification": "MBBS, MD",
                                  "consultationFee": 700,
                                  "departmentId": %d,
                                  "availabilityStatus": "AVAILABLE"
                                }
                                """.formatted(deptId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.doctorName").value("Dr. Arun Kumar"))
                .andReturn(), "doctorId");

        mockMvc.perform(get("/api/doctors/department/" + deptId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));
        mockMvc.perform(get("/api/doctors/specialization/Cardio"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));
        mockMvc.perform(get("/api/doctors/available"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));

        // 3. Register Patient
        Long patientId = extractId(mockMvc.perform(post("/api/patients")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "patientName": "Rahul Sharma",
                                  "email": "rahul@gmail.com",
                                  "phone": "9876543211",
                                  "dateOfBirth": "2002-05-15",
                                  "gender": "MALE",
                                  "bloodGroup": "O+",
                                  "address": "Mysuru, Karnataka"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.patientName").value("Rahul Sharma"))
                .andReturn(), "patientId");

        mockMvc.perform(get("/api/patients/search").param("name", "Rahul"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].phone").value("9876543211"));
        mockMvc.perform(get("/api/patients/phone/9876543211"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.patientName").value("Rahul Sharma"));

        // 4. Book Appointment
        String futureDate = LocalDate.now().plusDays(3).toString();
        Long appointmentId = extractId(mockMvc.perform(post("/api/appointments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "patientId": %d,
                                  "doctorId": %d,
                                  "appointmentDate": "%s",
                                  "appointmentTime": "10:30:00",
                                  "reason": "Regular heart checkup",
                                  "status": "BOOKED"
                                }
                                """.formatted(patientId, doctorId, futureDate)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("BOOKED"))
                .andReturn(), "appointmentId");

        mockMvc.perform(get("/api/appointments/patient/" + patientId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));
        mockMvc.perform(get("/api/appointments/doctor/" + doctorId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));
        mockMvc.perform(get("/api/appointments/date/" + futureDate))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));

        // Confirm & Reschedule Appointment
        mockMvc.perform(put("/api/appointments/" + appointmentId + "/status/CONFIRMED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"));

        String rescheduledDate = LocalDate.now().plusDays(4).toString();
        mockMvc.perform(put("/api/appointments/" + appointmentId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "patientId": %d,
                                  "doctorId": %d,
                                  "appointmentDate": "%s",
                                  "appointmentTime": "11:00:00",
                                  "reason": "Updated heart checkup"
                                }
                                """.formatted(patientId, doctorId, rescheduledDate)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.appointmentDate").value(rescheduledDate));

        // Rule 12: Cannot complete before medical record exists
        mockMvc.perform(put("/api/appointments/" + appointmentId + "/status/COMPLETED"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("consultation medical record")));

        // 5. Create Medical Record
        Long recordId = extractId(mockMvc.perform(post("/api/medical-records")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "patientId": %d,
                                  "doctorId": %d,
                                  "appointmentId": %d,
                                  "symptoms": "Chest discomfort and fatigue",
                                  "diagnosis": "Requires further clinical evaluation",
                                  "prescription": "As prescribed by the doctor",
                                  "notes": "Follow-up recommended"
                                }
                                """.formatted(patientId, doctorId, appointmentId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.diagnosis").value("Requires further clinical evaluation"))
                .andReturn(), "recordId");

        // Now complete appointment succeeds
        mockMvc.perform(put("/api/appointments/" + appointmentId + "/status/COMPLETED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"));

        // Patient & Doctor medical record queries
        mockMvc.perform(get("/api/medical-records/patient/" + patientId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].recordId").value(recordId));
        mockMvc.perform(get("/api/medical-records/doctor/" + doctorId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));

        // 6. Create Payment
        mockMvc.perform(post("/api/payments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "patientId": %d,
                                  "appointmentId": %d,
                                  "amount": 700,
                                  "paymentMethod": "UPI",
                                  "paymentStatus": "PAID"
                                }
                                """.formatted(patientId, appointmentId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.paymentStatus").value("PAID"));

        mockMvc.perform(get("/api/payments/patient/" + patientId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));
        mockMvc.perform(get("/api/payments/status/PAID"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));
        mockMvc.perform(get("/api/payments/appointment/" + appointmentId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void businessRulesAreStrictlyEnforced() throws Exception {
        Long deptId = extractId(mockMvc.perform(post("/api/departments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"departmentName":"Neurology","description":"Brain care","floorNumber":3,"departmentStatus":"ACTIVE"}
                                """))
                .andExpect(status().isCreated()).andReturn(), "departmentId");

        Long availableDocId = extractId(mockMvc.perform(post("/api/doctors")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"doctorName":"Dr. Meera","email":"meera@hospital.com","phone":"9876543220","specialization":"Neurologist","qualification":"MBBS, DM","consultationFee":850,"departmentId":%d,"availabilityStatus":"AVAILABLE"}
                                """.formatted(deptId)))
                .andExpect(status().isCreated()).andReturn(), "doctorId");

        Long unavailableDocId = extractId(mockMvc.perform(post("/api/doctors")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"doctorName":"Dr. Sneha","email":"sneha@hospital.com","phone":"9876543240","specialization":"Pediatrician","qualification":"MBBS, MD","consultationFee":500,"departmentId":%d,"availabilityStatus":"UNAVAILABLE"}
                                """.formatted(deptId)))
                .andExpect(status().isCreated()).andReturn(), "doctorId");

        Long patientId = extractId(mockMvc.perform(post("/api/patients")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"patientName":"Ananya","email":"ananya@gmail.com","phone":"9876543212","dateOfBirth":"1995-11-22","gender":"FEMALE","bloodGroup":"A+","address":"Bengaluru"}
                                """))
                .andExpect(status().isCreated()).andReturn(), "patientId");

        String futureDate = LocalDate.now().plusDays(2).toString();
        String pastDate = LocalDate.now().minusDays(1).toString();

        // Rule 1: Unregistered patient rejected
        mockMvc.perform(post("/api/appointments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"patientId":9999,"doctorId":%d,"appointmentDate":"%s","appointmentTime":"10:00:00","reason":"Checkup"}
                                """.formatted(availableDocId, futureDate)))
                .andExpect(status().isNotFound());

        // Rule 2: Invalid doctor rejected
        mockMvc.perform(post("/api/appointments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"patientId":%d,"doctorId":9999,"appointmentDate":"%s","appointmentTime":"10:00:00","reason":"Checkup"}
                                """.formatted(patientId, futureDate)))
                .andExpect(status().isNotFound());

        // Rule 4: Unavailable doctor rejected
        mockMvc.perform(post("/api/appointments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"patientId":%d,"doctorId":%d,"appointmentDate":"%s","appointmentTime":"10:00:00","reason":"Checkup"}
                                """.formatted(patientId, unavailableDocId, futureDate)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("unavailable")));

        // Rule 5: Past appointment date rejected
        mockMvc.perform(post("/api/appointments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"patientId":%d,"doctorId":%d,"appointmentDate":"%s","appointmentTime":"10:00:00","reason":"Checkup"}
                                """.formatted(patientId, availableDocId, pastDate)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("past")));

        // Valid booking
        Long aptId = extractId(mockMvc.perform(post("/api/appointments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"patientId":%d,"doctorId":%d,"appointmentDate":"%s","appointmentTime":"10:00:00","reason":"Migraine"}
                                """.formatted(patientId, availableDocId, futureDate)))
                .andExpect(status().isCreated()).andReturn(), "appointmentId");

        // Rule 3: Double booking same doctor, date, time rejected
        mockMvc.perform(post("/api/appointments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"patientId":%d,"doctorId":%d,"appointmentDate":"%s","appointmentTime":"10:00:00","reason":"Duplicate slot"}
                                """.formatted(patientId, availableDocId, futureDate)))
                .andExpect(status().isConflict());

        // Rule 9: Different doctor cannot create medical record for this consultation
        mockMvc.perform(post("/api/medical-records")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"patientId":%d,"doctorId":%d,"appointmentId":%d,"symptoms":"Headache","diagnosis":"Migraine","prescription":"Rest"}
                                """.formatted(patientId, unavailableDocId, aptId)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("doctor associated")));

        // Rule 10: Wrong consultation fee payment rejected
        mockMvc.perform(post("/api/payments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"patientId":%d,"appointmentId":%d,"amount":500,"paymentMethod":"UPI","paymentStatus":"PAID"}
                                """.formatted(patientId, aptId)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("consultation fee")));

        // Create medical record by assigned doctor, then test update ownership
        Long recId = extractId(mockMvc.perform(post("/api/medical-records")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"patientId":%d,"doctorId":%d,"appointmentId":%d,"symptoms":"Headache","diagnosis":"Migraine","prescription":"Sumatriptan"}
                                """.formatted(patientId, availableDocId, aptId)))
                .andExpect(status().isCreated()).andReturn(), "recordId");

        // Rule 9 on update: another doctor cannot update medical record
        mockMvc.perform(put("/api/medical-records/" + recId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"patientId":%d,"doctorId":%d,"appointmentId":%d,"symptoms":"Headache","diagnosis":"Updated","prescription":"None"}
                                """.formatted(patientId, unavailableDocId, aptId)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("doctor associated")));

        // Cancel a separate appointment -> Rule 6 & Rule 7
        Long aptToCancel = extractId(mockMvc.perform(post("/api/appointments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"patientId":%d,"doctorId":%d,"appointmentDate":"%s","appointmentTime":"11:30:00","reason":"Followup"}
                                """.formatted(patientId, availableDocId, futureDate)))
                .andExpect(status().isCreated()).andReturn(), "appointmentId");

        mockMvc.perform(put("/api/appointments/" + aptToCancel + "/status/CANCELLED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));

        // Rule 7: Cancelled appointment cannot be marked COMPLETED
        mockMvc.perform(put("/api/appointments/" + aptToCancel + "/status/COMPLETED"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("cancelled")));

        // Rule 6: Cancelled appointment cannot be rescheduled
        mockMvc.perform(put("/api/appointments/" + aptToCancel)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"patientId":%d,"doctorId":%d,"appointmentDate":"%s","appointmentTime":"12:00:00","reason":"Try reschedule"}
                                """.formatted(patientId, availableDocId, futureDate)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("rescheduled")));
    }

    private Long extractId(MvcResult result, String fieldName) throws Exception {
        String json = result.getResponse().getContentAsString();
        Matcher matcher = Pattern.compile("\"" + fieldName + "\"\\s*:\\s*(\\d+)").matcher(json);
        if (!matcher.find()) {
            throw new IllegalStateException("Field '" + fieldName + "' not found in response: " + json);
        }
        return Long.parseLong(matcher.group(1));
    }
}
