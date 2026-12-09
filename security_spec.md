# Security Specification: Sınıf Asistanı & e-Okul Entegrasyon Portalı

## 1. Data Invariants
1. **User Profile Ownership**: A user profile (`/users/{userId}`) can only be read or modified by its owner (`request.auth.uid == userId`) or the verified system admin (`gulferkoksal29@gmail.com`).
2. **Classroom Ownership (Master Source of Truth)**: A classroom (`/classrooms/{classId}`) belongs exclusively to `teacherUid == request.auth.uid`. `teacherUid` and `createdAt` are immutable after creation.
3. **Roster & e-Okul Isolation**: Student rosters (`/classrooms/{classId}/roster/{studentId}`) and e-Okul sync logs (`/classrooms/{classId}/eokulLogs/{logId}`) are strictly readable and writable only by the classroom's owning teacher or admin.
4. **Student Enrollment Gate**: Students can only read `/classrooms/{classId}/lessons/{lessonId}` or submit `/classrooms/{classId}/submissions/{submissionId}` if they hold a valid enrollment document at `/enrollments/{classId}_{request.auth.uid}`.
5. **Submission Identity Integrity**: A student submission must always have `studentUid == request.auth.uid` on create and update; students cannot overwrite another student's submission or set `eokulGradeSynced: true`. Only the classroom teacher can toggle `eokulGradeSynced`.
6. **Join Code Privacy**: `/classCodes/{joinCode}` permits exact-key `get` for verified signed-in users to resolve a class code, while `list` is strictly denied (`if false`) to prevent classroom enumeration.
7. **Temporal & Volumetric Integrity**: All `createdAt`, `updatedAt`, `joinedAt`, and `syncedAt` timestamps must equal `request.time`. All IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and all strings and arrays obey explicit size bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read**: Read `/classrooms/class1` without `request.auth`. Expected: `PERMISSION_DENIED`.
2. **Unverified Email Write**: Create `/users/u1` with `email_verified: false`. Expected: `PERMISSION_DENIED`.
3. **Cross-User Profile Read (PII Leak)**: User A reads `/users/userB`. Expected: `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Create `/classrooms/class1` with extra field `isVerifiedAdmin: true`. Expected: `PERMISSION_DENIED`.
5. **Identity Spoofing on Classroom Create**: User A creates `/classrooms/class1` with `teacherUid: "userB"`. Expected: `PERMISSION_DENIED`.
6. **Immutable Field Tampering**: Update `/classrooms/class1` changing `teacherUid` or `createdAt`. Expected: `PERMISSION_DENIED`.
7. **Non-Teacher Roster Access**: Student reads or writes `/classrooms/class1/roster/s1`. Expected: `PERMISSION_DENIED`.
8. **Unenrolled Lesson Read**: Signed-in User C (not enrolled in `class1`) reads `/classrooms/class1/lessons/l1`. Expected: `PERMISSION_DENIED`.
9. **Student Modifying Lesson Content**: Enrolled Student B updates `/classrooms/class1/lessons/l1`. Expected: `PERMISSION_DENIED`.
10. **Student Forge Grade Sync**: Enrolled Student B creates `/classrooms/class1/submissions/l1_studentB` with `eokulGradeSynced: true`. Expected: `PERMISSION_DENIED`.
11. **ClassCode Scraping**: Signed-in user runs `list` query on `/classCodes`. Expected: `PERMISSION_DENIED`.
12. **Resource Poisoning (1MB ID / Oversized String)**: Create `/classrooms/class1/lessons/l1` with a 10,000-char `title` or malformed path ID `bad$id`. Expected: `PERMISSION_DENIED`.
