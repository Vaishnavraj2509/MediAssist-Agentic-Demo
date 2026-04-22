package com.ctpl.mediassist.modules.doctor.repository;

import com.ctpl.mediassist.modules.doctor.entity.Doctor;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DoctorRepository extends JpaRepository<Doctor, String> {

    Optional<Doctor> findByDoctorIdAndHospitalId(String doctorId, String hospitalId);

    Optional<Doctor> findByEmail(String email);

    Optional<Doctor> findFirstByHospitalIdOrderByFirstNameAscLastNameAsc(String hospitalId);

    List<Doctor> findByHospitalIdOrderByFirstNameAscLastNameAsc(String hospitalId);

    boolean existsByEmail(String email);

    boolean existsByLicenseNumber(String licenseNumber);
}
