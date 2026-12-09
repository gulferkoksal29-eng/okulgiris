/**
 * Security Rules Verification Suite (Dirty Dozen Adversarial Payloads)
 * Documents expected PERMISSION_DENIED outcomes for all 12 attack vectors
 * against firestore.rules.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update';
  path: string;
  expected: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Classroom Read',
    operation: 'get',
    path: '/classrooms/class1',
    expected: 'PERMISSION_DENIED',
    reason: 'isVerified() requires request.auth != null'
  },
  {
    id: 2,
    name: 'Unverified Email Profile Create',
    operation: 'create',
    path: '/users/u1',
    expected: 'PERMISSION_DENIED',
    reason: 'isVerified() enforces request.auth.token.email_verified == true'
  },
  {
    id: 3,
    name: 'Cross-User PII Read',
    operation: 'get',
    path: '/users/userB',
    expected: 'PERMISSION_DENIED',
    reason: 'isOwner(userId) restricts user profile reads to owner or admin'
  },
  {
    id: 4,
    name: 'Shadow Field Injection on Classroom',
    operation: 'create',
    path: '/classrooms/class1',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidClassroom() enforces strict keys().hasOnly(...)'
  },
  {
    id: 5,
    name: 'Teacher Identity Spoofing',
    operation: 'create',
    path: '/classrooms/class1',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().teacherUid == request.auth.uid blocks spoofing'
  },
  {
    id: 6,
    name: 'Immutable TeacherUid Tampering',
    operation: 'update',
    path: '/classrooms/class1',
    expected: 'PERMISSION_DENIED',
    reason: 'affectedKeys().hasOnly(...) and incoming().teacherUid == existing().teacherUid block changes'
  },
  {
    id: 7,
    name: 'Student Roster Modification',
    operation: 'update',
    path: '/classrooms/class1/roster/s1',
    expected: 'PERMISSION_DENIED',
    reason: 'isClassTeacher(classId) blocks students from roster access'
  },
  {
    id: 8,
    name: 'Unenrolled Lesson Read',
    operation: 'get',
    path: '/classrooms/class1/lessons/l1',
    expected: 'PERMISSION_DENIED',
    reason: 'isEnrolledStudent(classId) verifies deterministic enrollment existence'
  },
  {
    id: 9,
    name: 'Student Lesson Tampering',
    operation: 'update',
    path: '/classrooms/class1/lessons/l1',
    expected: 'PERMISSION_DENIED',
    reason: 'Only isClassTeacher(classId) or isAdmin() may update lessons'
  },
  {
    id: 10,
    name: 'Student Forging e-Okul Grade Sync Flag',
    operation: 'create',
    path: '/classrooms/class1/submissions/l1_studentB',
    expected: 'PERMISSION_DENIED',
    reason: 'Submission create mandates incoming().eokulGradeSynced == false'
  },
  {
    id: 11,
    name: 'ClassCode Collection Scraping',
    operation: 'list',
    path: '/classCodes',
    expected: 'PERMISSION_DENIED',
    reason: 'allow list: if false prevents classroom enumeration'
  },
  {
    id: 12,
    name: 'Resource Poisoning via Oversized ID/Title',
    operation: 'create',
    path: '/classrooms/class1/lessons/bad$id',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidId() regex and data.title.size() <= 180 block oversized/malformed payloads'
  }
];
