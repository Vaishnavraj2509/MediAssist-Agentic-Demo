package com.ctpl.mediassist.modules.doctor.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "doctor_profiles")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DoctorProfile {

    @Id
    @Column(name = "doctor_id", nullable = false, length = 64)
    private String doctorId;

    @Column(name = "highest_qualification")
    private String highestQualification;

    @Column(name = "bachelors_degree")
    private String bachelorsDegree;

    @Column(name = "masters_degree")
    private String mastersDegree;

    @Column(name = "doctorate_degree")
    private String doctorateDegree;

    @Column(name = "other_education", columnDefinition = "TEXT")
    private String otherEducation;

    @Column(name = "certification_details", columnDefinition = "TEXT")
    private String certificationDetails;

    @Column(name = "certification_link", columnDefinition = "TEXT")
    private String certificationLink;

    @Column(name = "registration_council")
    private String registrationCouncil;

    @Column(name = "years_of_experience")
    private Integer yearsOfExperience;

    @Column(name = "hospital_name")
    private String hospitalName;

    @Column(name = "hospital_address", columnDefinition = "TEXT")
    private String hospitalAddress;

    @Column(name = "address_line1")
    private String addressLine1;

    @Column(name = "address_line2")
    private String addressLine2;

    @Column(name = "city")
    private String city;

    @Column(name = "state")
    private String state;

    @Column(name = "postal_code")
    private String postalCode;

    @Column(name = "country")
    private String country;
}
