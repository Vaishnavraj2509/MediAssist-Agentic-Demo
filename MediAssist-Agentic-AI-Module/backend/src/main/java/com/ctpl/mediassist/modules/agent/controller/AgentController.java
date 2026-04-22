package com.ctpl.mediassist.modules.agent.controller;

import com.ctpl.mediassist.auth.AuthenticatedUser;
import com.ctpl.mediassist.modules.agent.dto.AgentChatRequest;
import com.ctpl.mediassist.modules.agent.dto.DoctorAgentResponse;
import com.ctpl.mediassist.modules.agent.dto.PatientAgentResponse;
import com.ctpl.mediassist.modules.agent.service.ClinicalAgentService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/agents")
@RequiredArgsConstructor
@CrossOrigin(originPatterns = {"http://localhost:*", "http://127.0.0.1:*"})
public class AgentController {

    private final ClinicalAgentService clinicalAgentService;

    @PostMapping("/doctor/patients/{patientId}")
    public ResponseEntity<DoctorAgentResponse> doctorAgent(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long patientId,
            @RequestBody(required = false) AgentChatRequest request) {
        
        try {
            // Validate patient ID
            if (patientId == null || patientId <= 0) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Invalid patient ID. Please select a patient from the queue.");
            }
            
            // Validate doctor authentication
            if (user == null || user.getDoctorId() == null) {
                throw new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Doctor authentication required. Please login again.");
            }
            
            AgentChatRequest resolvedRequest = request != null ? request : new AgentChatRequest();
            return ResponseEntity.ok(clinicalAgentService.runDoctorAgent(
                    user.getDoctorId(),
                    user.getHospitalId(),
                    patientId,
                    resolvedRequest));
        } catch (ResponseStatusException e) {
            // Re-throw HTTP exceptions
            throw e;
        } catch (Exception e) {
            // Catch any other exceptions and return proper error
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Error running doctor agent: " + e.getMessage(),
                    e);
        }
    }

    @PostMapping("/patient/assistant")
    public ResponseEntity<PatientAgentResponse> patientAgent(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestBody(required = false) AgentChatRequest request) {
        
        // Validate patient authentication
        if (user == null || user.getPatientId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Patient authentication required. Please login again.");
        }
        
        AgentChatRequest resolvedRequest = request != null ? request : new AgentChatRequest();
        try {
            return ResponseEntity.ok(clinicalAgentService.runPatientAgent(user, resolvedRequest));
        } catch (Exception e) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Error running patient agent: " + e.getMessage(),
                    e);
        }
    }

    @PostMapping("/general")
    public ResponseEntity<DoctorAgentResponse> generalAgent(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestBody(required = false) AgentChatRequest request) {
        
        try {
            // General agent doesn't require specific user type authentication
            // Works for any authenticated user (doctor or patient)
            if (user == null) {
                throw new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Authentication required. Please login again.");
            }
            
            AgentChatRequest resolvedRequest = request != null ? request : new AgentChatRequest();
            
            // Get doctor ID from user context, or use a default for general queries
            String doctorId = user.getDoctorId() != null ? user.getDoctorId() : "general";
            String hospitalId = user.getHospitalId() != null ? user.getHospitalId() : "general";
            
            // Call general agent without patient context
            return ResponseEntity.ok(clinicalAgentService.runGeneralAgent(
                    doctorId,
                    hospitalId,
                    resolvedRequest));
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Error running general agent: " + e.getMessage(),
                    e);
        }
    }
}
