package com.ctpl.mediassist.modules.doctor.repository;

import com.ctpl.mediassist.modules.doctor.entity.ConsultationLabOrder;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ConsultationLabOrderRepository extends JpaRepository<ConsultationLabOrder, Long> {
    List<ConsultationLabOrder> findByConsultationIdOrderByOrderedAtDescIdDesc(String consultationId);

    void deleteByConsultationId(String consultationId);
}
