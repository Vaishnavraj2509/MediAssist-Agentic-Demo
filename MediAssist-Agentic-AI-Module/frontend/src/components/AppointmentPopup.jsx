import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

const doctors = [
  { name: "Dr. Priya Mehta", dept: "General Medicine", time: "11:45 AM", queue: "12", wait: "25 minutes" },
  { name: "Dr. Raj Patel", dept: "Cardiology", time: "12:15 PM", queue: "5", wait: "10 minutes" },
  { name: "Dr. Anjali Sharma", dept: "Pediatrics", time: "2:30 PM", queue: "3", wait: "5 minutes" },
  { name: "Dr. Vikram Singh", dept: "Orthopedics", time: "3:00 PM", queue: "8", wait: "18 minutes" }
];

export default function AppointmentPopup({ open, onClose }) {
  const navigate = useNavigate();
  const [appointment, setAppointment] = useState(null);

  useEffect(() => {
    if (open) {
      const randomAppt = doctors[Math.floor(Math.random() * doctors.length)];
      setAppointment(randomAppt);
    }
  }, [open]);

  if (!open || !appointment) return null;

  const handleOk = () => {
    if (onClose) onClose();
    navigate("/");
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: 'My MediAssist Appointment',
        text: `Appointment confirmed with ${appointment.name}! Queue #${appointment.queue}`,
        url: window.location.href
      });
    } else {
      navigator.clipboard.writeText(`MediAssist: See ${appointment.name} (${appointment.dept}) at ${appointment.time}. Queue #${appointment.queue}, wait ~${appointment.wait}`);
      const toast = document.createElement('div');
      toast.className = 'success-toast show';
      toast.textContent = 'Appointment details copied! 📋';
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 3000);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <div className="modal-icon" style={{background: 'linear-gradient(135deg, #10b981, #34d399)'}}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M20 6a6 6 0 0 1-7.4 5.82l-3.1-.73A2 2 0 0 0 8 12v2a1 1 0 0 0 1 1h6.24a1 1 0 0 1 .74.32l2.7 3.54A2 2 0 0 0 20 17v-2a6 6 0 0 1 0-12z"
              fill="currentColor"
            />
            <circle cx="12" cy="12" r="3" fill="currentColor" />
          </svg>
        </div>
        <h2>🎉 Appointment Secured!</h2>
        <p className="modal-subtitle">
          You're officially in the fairest queue. Relax while our AI works magic.
        </p>
        <div className="appointment-details" style={{background: 'linear-gradient(135deg, #ecfdf5, #d1fae5)', border: '1px solid #a7f3d0'}}>
          <div className="detail-row">
            <span>Doctor</span>
            <strong>{appointment.name}</strong>
          </div>
          <div className="detail-row">
            <span>Specialty</span>
            <strong>{appointment.dept}</strong>
          </div>
          <div className="detail-row">
            <span>📍 Your Queue</span>
            <strong style={{color: '#059669', fontSize: '20px'}}>#{appointment.queue}</strong>
          </div>
          <div className="detail Asc -row">
            <span>⏰ Slot Time</span>
            <strong>{appointment.time}</strong>
          </div>
          <div className="detail-row">
            <span>⏱️ Est. Wait</span>
            <strong style={{color: '#059669'}}>{appointment.wait}</strong>
          </div>
        </div>
        <div style={{display: 'flex', gap: '12px', marginBottom: '20px'}}>
          <button className="btn primary" onClick={handleShare} style={{flex: 1}}>
            📱 Share with Family
          </button>
          <button className="btn light" onClick={handleOk} style={{flex: 1, padding: '14px 20px'}}>
            Track Live Queue
          </button>
        </div>
      </div>
    </div>
  );
}

