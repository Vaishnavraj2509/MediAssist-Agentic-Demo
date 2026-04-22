# Swagger Testing Guide

This document lists the backend endpoints implemented so far and how to test them in Swagger.

Base URL:

```text
http://localhost:8080/api
```

If Swagger is enabled in your project, open:

```text
http://localhost:8080/api/swagger-ui/index.html
```

## Before You Start

1. Make sure the backend is running.
2. Make sure MySQL is connected correctly.
3. If you changed entities recently, confirm your DB schema has the new columns.
4. For protected endpoints, first call login and copy the JWT token.

Authorize format:

```text
Bearer <your-token>
```

## Suggested Test Order

1. Health check
2. Register doctor
3. Register patient
4. Login doctor
5. Login patient
6. Complete doctor profile
7. Complete patient profile
8. Get doctor profile
9. Get patient profile
10. Get available doctors
11. Preview queue
12. Join queue
13. Get queue status
14. Cancel queue if needed

## Public Endpoints

### 1. Health Check

`GET /auth/health`

No input required.

Expected response:

```text
Auth service is running
```

### 2. Register Doctor

`POST /auth/doctors/register`

Request body:

```json
{
  "hospitalId": "org-001",
  "name": "Dr Aryan Patil",
  "licenseNumber": "LIC-1001",
  "specialization": "Neuro Surgeon",
  "phone": "9876500000",
  "email": "aryan@example.com",
  "password": "password123"
}
```

Expected result:
- doctor gets created
- response contains `success: true`

### 3. Register Patient

`POST /auth/register`

Request body:

```json
{
  "hospitalId": "org-001",
  "name": "Priya Sharma",
  "email": "priya@example.com",
  "phone": "9876543210",
  "password": "password123"
}
```

Expected result:
- patient gets created
- response contains `patientId`

### 4. Login Doctor

`POST /auth/login`

Request body:

```json
{
  "email": "aryan@example.com",
  "password": "password123",
  "portal": "doctor"
}
```

Expected result:
- response contains `token`
- response contains `doctorId`
- response contains `profileCompleted`

Save the token for protected doctor endpoints.

### 5. Login Patient

`POST /auth/login`

Request body:

```json
{
  "email": "priya@example.com",
  "password": "password123",
  "portal": "patient"
}
```

Expected result:
- response contains `token`
- response contains `patientId`
- response contains `profileCompleted`

Save the token for protected patient endpoints.

### 6. Get Available Doctors

`GET /auth/doctors/available?hospitalId=org-001`

No body required.

Expected result:
- returns available doctors list
- each item includes `doctorId`, `firstName`, `lastName`, `specialization`, `licenseNumber`

## Protected Doctor Endpoints

Use doctor JWT token in Swagger Authorize.

### 7. Get Doctor Profile

`GET /auth/doctors/profile/me`

No body required.

Expected result:
- returns doctor profile
- includes `firstName`, `lastName`, `availabilitySchedule`, `profileCompleted`

### 8. Setup Doctor Profile

`PUT /auth/doctors/profile/setup`

Request body:

```json
{
  "firstName": "Aryan",
  "lastName": "Patil",
  "availabilitySchedule": "Mon-Fri 10:00-16:00"
}
```

Expected result:
- doctor profile gets updated
- `profileCompleted` becomes `true` when required fields are present

### 9. Update Doctor Availability

`PUT /auth/doctors/availability`

Request body:

```json
{
  "active": true
}
```

Expected result:
- doctor availability gets updated

### 10. Get Doctor Dashboard Summary

`GET /auth/doctors/dashboard/summary`

Alias:

```text
/auth/doctors/appointments/summary
```

Expected result:
- returns the current dashboard summary for the authenticated doctor

### 11. Get Today's Queue

`GET /auth/doctors/queue/today`

Expected result:
- returns the authenticated doctor's queue for today

### 12. Get Queue By Date

`GET /auth/doctors/queue?date=2026-04-13`

Notes:
- `date` is optional
- if omitted, the backend uses today's date

Expected result:
- returns the queue for the selected date

### 13. Get Current Patient

`GET /auth/doctors/queue/current`

Expected result:
- returns the current patient, or `204 No Content` if nobody is in consultation

### 14. Get Upcoming Patients

`GET /auth/doctors/queue/upcoming`

Expected result:
- returns the upcoming queue list for the authenticated doctor

### 15. Get Doctor Patients

`GET /auth/doctors/patients?search=&page=0&size=10`

Expected result:
- returns a paginated patient list for the authenticated doctor

### 16. Get Patient Profile

`GET /auth/doctors/patients/{patientId}`

Expected result:
- returns the selected patient's profile for the authenticated doctor

### 17. Get Medical History

`GET /auth/doctors/patients/{patientId}/history`

Expected result:
- returns the patient's consultation history

### 18. Get Consultation Draft

`GET /auth/doctors/patients/{patientId}/consultation`

Expected result:
- returns the current consultation draft for the patient

### 19. Save Vitals

`PUT /auth/doctors/patients/{patientId}/consultation/vitals`

Expected result:
- saves consultation vitals for the patient

### 20. Save Consultation Draft

`PUT /auth/doctors/patients/{patientId}/consultation`

Expected result:
- saves the consultation draft

### 21. Complete Consultation

`POST /auth/doctors/patients/{patientId}/consultation/complete`

Expected result:
- completes the consultation and finalizes the record

### 22. Start Queue Consultation

`POST /auth/doctors/queue/{queueId}/start`

Expected result:
- marks the queue item as in consultation

### 23. Complete Queue Consultation

`POST /auth/doctors/queue/{queueId}/complete`

Expected result:
- marks the queue item as completed

## Protected Patient Endpoints

Use patient JWT token in Swagger Authorize.

### 24. Get Patient Profile

`GET /auth/patient/profile/me`

No body required.

Expected result:
- returns patient profile
- includes `firstName`, `lastName`, `dateOfBirth`, `gender`, `bloodGroup`, `profileCompleted`

### 25. Setup Patient Profile

`PUT /auth/patient/profile/setup`

Request body:

```json
{
  "firstName": "Priya",
  "lastName": "Sharma",
  "dateOfBirth": "1998-08-21",
  "gender": "Female",
  "address": "Pune",
  "emergencyContact": "9876501234",
  "bloodGroup": "O+",
  "allergies": "Dust",
}
```

Expected result:
- patient profile gets updated
- `profileCompleted` becomes `true` when required fields are present

### 26. Get Patient By Id

`GET /auth/patient/{id}`

Example:

```text
/auth/patient/1
```

Expected result:
- returns patient basic info

### 27. Preview Queue

`POST /auth/queue/preview`

Request body:

```json
{
  "patientId": "1",
  "hospitalId": "org-001",
  "doctorId": "doc-xxxx1234"
}
```

Notes:
- replace `patientId` with actual patient id from registration/login
- replace `doctorId` with actual doctor id from doctor registration or available doctors API

Expected result:
- returns preview slot
- includes `queueNumber`, `patientsAhead`, `estimatedWaitMinutes`

### 28. Join Queue

`POST /auth/queue/join`

Request body:

```json
{
  "patientId": "1",
  "hospitalId": "org-001",
  "doctorId": "doc-xxxx1234"
}
```

Expected result:
- queue entry gets created
- appointment gets created
- response includes `queueId`, `appointmentId`, `queueNumber`

### 29. Get Queue Status

`GET /auth/queue/status?patientId=1&hospitalId=org-001`

No body required.

Expected result:
- returns current queue status for the patient
- includes `queueNumber`, `patientsAhead`, `estimatedStartTime`, `status`

### 30. Cancel Queue

`DELETE /auth/queue/{queueId}/cancel?hospitalId=org-001`

Example:

```text
/auth/queue/your-queue-id/cancel?hospitalId=org-001
```

Expected result:
- queue status becomes cancelled

## Doctor Mode Endpoints

These routes are also available in the current backend and use the authenticated doctor session.

### 31. Start Doctor Mode Session

`POST /doctor-mode/session/start`

### 32. Load Doctor Mode Queue

`GET /doctor-mode/queue`

### 33. Load Patient Context

`GET /doctor-mode/patients/{id}`

### 34. Load Patient History

`GET /doctor-mode/patients/{id}/history`

### 35. Save Doctor Mode Consultation

`POST /doctor-mode/consultation`

### 36. Update Doctor Mode Consultation

`PUT /doctor-mode/consultation/{id}`

### 37. Save Doctor Mode Prescription

`POST /doctor-mode/prescription`

### 38. Update Doctor Mode Prescription

`PUT /doctor-mode/prescription/{id}`

### 39. Confirm Doctor Mode Prescription

`POST /doctor-mode/prescription/{id}/confirm`

### 40. Run AI Analysis

`GET /doctor-mode/ai/analyze?patientId=1&symptomsText=...`

### 41. Ask Doctor AI Assistant

`POST /doctor-mode/ai/assistant`

## Common Problems

### 401 Unauthorized

Reason:
- token missing
- invalid token
- expired token

Fix:
- login again
- copy token properly into Swagger Authorize

### 400 Bad Request

Reason:
- invalid request body
- patient or doctor not found
- queue already joined

Fix:
- check ids and required fields

### Database Column Errors

Reason:
- entity changed but DB schema not updated

Fix:
- update the MySQL table structure to match the current entities

## Current Protected Endpoints Summary

- `GET /auth/patient/profile/me`
- `PUT /auth/patient/profile/setup`
- `GET /auth/patient/{id}`
- `POST /auth/queue/preview`
- `POST /auth/queue/join`
- `GET /auth/queue/status`
- `DELETE /auth/queue/{queueId}/cancel`
- `GET /auth/doctors/profile/me`
- `PUT /auth/doctors/profile/setup`
- `PUT /auth/doctors/availability`
- `GET /auth/doctors/appointments/summary`
- `GET /auth/doctors/dashboard/summary`
- `GET /auth/doctors/queue/today`
- `GET /auth/doctors/queue`
- `GET /auth/doctors/queue/current`
- `GET /auth/doctors/queue/upcoming`
- `GET /auth/doctors/patients`
- `GET /auth/doctors/patients/{patientId}`
- `GET /auth/doctors/patients/{patientId}/history`
- `GET /auth/doctors/patients/{patientId}/consultation`
- `PUT /auth/doctors/patients/{patientId}/consultation/vitals`
- `PUT /auth/doctors/patients/{patientId}/consultation`
- `POST /auth/doctors/patients/{patientId}/consultation/complete`
- `POST /auth/doctors/queue/{queueId}/start`
- `POST /auth/doctors/queue/{queueId}/complete`
- `POST /doctor-mode/session/start`
- `GET /doctor-mode/queue`
- `GET /doctor-mode/patients/{id}`
- `GET /doctor-mode/patients/{id}/history`
- `POST /doctor-mode/consultation`
- `PUT /doctor-mode/consultation/{id}`
- `POST /doctor-mode/prescription`
- `PUT /doctor-mode/prescription/{id}`
- `POST /doctor-mode/prescription/{id}/confirm`
- `GET /doctor-mode/ai/analyze`
- `POST /doctor-mode/ai/assistant`

## Current Public Endpoints Summary

- `GET /auth/health`
- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/doctors/register`
- `GET /auth/doctors/available`
