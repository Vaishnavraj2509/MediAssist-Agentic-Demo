package com.ctpl.mediassist.modules.doctor.repository;

import com.ctpl.mediassist.modules.doctor.entity.DoctorProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface DoctorProfileRepository extends JpaRepository<DoctorProfile, String> {
}
