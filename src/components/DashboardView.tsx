import React, { useMemo, useState } from 'react';
import { ArrowRight, Plus, X, Check, AlertTriangle } from 'lucide-react';
import {
  User,
  StudentGrade,
  FeeTransaction,
  Announcement,
  AuditLog,
  NavigationTab,
  ALL_INSTITUTIONAL_CLASSES,
  AcademicSubject,
  ExamTerm,
  AttendanceRecord,
  Assessment,
  Lecture,
} from '../types';
import { INITIAL_EXAM_TERMS, INITIAL_SUBJECTS } from '../data/sdbmsInitialData';

interface DashboardViewProps {
  currentUser: User;
  onNavigate: (tab: NavigationTab) => void;
  grades: StudentGrade[];
  transactions: FeeTransaction[];
  announcements: Announcement[];
  auditLogs: AuditLog[];
  users?: User[];
  subjects?: AcademicSubject[];
  examTerms?: ExamTerm[];
  attendanceRecords?: AttendanceRecord[];
  assessments?: Assessment[];
  lectures?: Lecture[];
  onUpdateStudentBadges?: (studentId: string, badges: string[]) => Promise<void>;
}

const PRESET_BADGES = [
  'Math Star',
  'Prasanthi Scholar',
  'Dharma Star',
  '100% Attendance',
  'Science Whiz',
  'Creative Genius',
  'Speed Solver',
  'Literature Laureate',
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  currentUser,
  onNavigate,
  grades,
  transactions,
  announcements,
  auditLogs: _auditLogs,
  users = [],
  subjects = INITIAL_SUBJECTS,
  examTerms = INITIAL_EXAM_TERMS,
  attendanceRecords = [],
  assessments: _assessments = [],
  lectures: _lectures = [],
  onUpdateStudentBadges,
}) => {
  const isTeacherOrAdmin = currentUser.role === 'teacher' || currentUser.role === 'admin';
  const isStudent = currentUser.role === 'student';
  const isAccountant = currentUser.role === 'accountant';

  const studentEnrolledClass = currentUser.classSec || 'Class 8-A';
  const [selectedClass, setSelectedClass] = useState<string>(
    isStudent ? studentEnrolledClass : currentUser.classSec || 'Class 8-A'
  );
  const activeClass = isStudent ? studentEnrolledClass : selectedClass;

  const [editingStudent, setEditingStudent] = useState<{
    id: string;
    fullName: string;
    rollNo?: string;
    badges: string[];
  } | null>(null);
  const [activeBadges, setActiveBadges] = useState<string[]>([]);
  const [customBadgeInput, setCustomBadgeInput] = useState('');
  const [isSavingBadge, setIsSavingBadge] = useState(false);
  const [badgeErrorMessage, setBadgeErrorMessage] = useState<string | null>(null);

  const isGradeOwnedByStudent = (
    g: StudentGrade,
    student: { id: string; rollNo?: string; fullName?: string }
  ) =>
    g.studentId === student.id ||
    (Boolean(student.rollNo) &&
      Boolean(g.rollNo) &&
      g.rollNo.trim().toLowerCase() === student.rollNo!.trim().toLowerCase()) ||
    (Boolean(student.fullName) &&
      g.studentName.trim().toLowerCase() === student.fullName!.trim().toLowerCase());

  const getSubjectMeta = (subKey: string, gradeObj?: StudentGrade | null) => {
    const customOverride = gradeObj?.subjectMeta?.[subKey];
    if (customOverride) {
      return {
        name: customOverride.name,
        maxMarks: customOverride.maxMarks || 100,
      };
    }
    const preset = subjects.find((s) => s.id === subKey);
    if (preset) {
      return {
        name: preset.name,
        maxMarks: preset.maxMarks || 100,
      };
    }
    const legacyMap: Record<string, string> = {
      sub_math: 'Mathematics',
      sub_eng: 'English Literature',
      sub_sci: 'General Science',
      sub_soc: 'Social Studies',
      sub_san: 'Sanskrit & Values',
      sub_yoga: 'Yoga & Wellness',
    };
    const name =
      legacyMap[subKey] ||
      subKey
        .replace(/^sub-custom-/, '')
        .replace(/^sub[-_]/, '')
        .replace(/[-_]/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
    return { name, maxMarks: 100 };
  };

  // Campus-wide essential metrics
  const studentUsers = useMemo(() => users.filter((u) => u.role === 'student'), [users]);
  const totalCollections = useMemo(
    () => transactions.reduce((acc, t) => acc + t.amount, 0),
    [transactions]
  );
  const verifiedTxCount = useMemo(
    () => transactions.filter((t) => t.status === 'verified').length,
    [transactions]
  );
  const pendingTxCount = useMemo(
    () => transactions.filter((t) => t.status === 'pending').length,
    [transactions]
  );
  const avgPercentage = grades.length
    ? (grades.reduce((acc, g) => acc + g.percentage, 0) / grades.length).toFixed(1)
    : null;

  const campusAttendanceRate = useMemo(() => {
    let total = 0;
    let present = 0;
    attendanceRecords.forEach((rec) => {
      rec.records.forEach((entry) => {
        total += 1;
        if (entry.status === 'present' || entry.status === 'late') present += 1;
      });
    });
    return total > 0 ? `${((present / total) * 100).toFixed(1)}%` : '—';
  }, [attendanceRecords]);

  // Student-only personal metrics
  const myAttendanceRate = useMemo(() => {
    if (!isStudent) return '—';
    let total = 0;
    let present = 0;
    attendanceRecords.forEach((rec) => {
      const entry = rec.records.find(
        (r) =>
          r.studentId === currentUser.id ||
          (Boolean(currentUser.rollNo) &&
            Boolean(r.rollNo) &&
            r.rollNo.trim().toLowerCase() === currentUser.rollNo!.trim().toLowerCase()) ||
          r.studentName.trim().toLowerCase() === currentUser.fullName.trim().toLowerCase()
      );
      if (entry) {
        total += 1;
        if (entry.status === 'present' || entry.status === 'late') present += 1;
      }
    });
    return total > 0 ? `${Math.round((present / total) * 100)}%` : '—';
  }, [attendanceRecords, currentUser, isStudent]);

  const myGrade: StudentGrade | null = useMemo(() => {
    if (!isStudent) return null;
    const list = [...grades]
      .filter((g) => isGradeOwnedByStudent(g, currentUser))
      .sort((a, b) => {
        const diff = new Date(b.lastUpdated || 0).getTime() - new Date(a.lastUpdated || 0).getTime();
        if (diff !== 0) return diff;
        return a.examTermId === (examTerms[0]?.id || 'term-half') ? -1 : 1;
      });
    return list[0] || null;
  }, [grades, currentUser, isStudent, examTerms]);

  const mySubjects = useMemo(() => {
    if (!myGrade) return [];
    return Object.entries(myGrade.scores || {}).map(([key, val]) => {
      const meta = getSubjectMeta(key, myGrade);
      const score = Number(val || 0);
      const pct = meta.maxMarks > 0 ? Math.round((score / meta.maxMarks) * 100) : 0;
      const letter =
        pct >= 90 ? 'A+' : pct >= 80 ? 'A' : pct >= 70 ? 'B+' : pct >= 60 ? 'B' : pct >= 50 ? 'C' : pct >= 40 ? 'D' : 'F';
      return { key, name: meta.name, score, maxMarks: meta.maxMarks, pct, letter };
    });
  }, [myGrade, subjects]);

  // Class standings (real users/grades only)
  const rankedStudents = useMemo(() => {
    const matched = studentUsers.filter((s) => s.classSec === activeClass);
    const sourceStudents: User[] =
      matched.length > 0
        ? matched
        : (() => {
            const seen = new Set<string>();
            const derived: User[] = [];
            grades
              .filter((g) => g.classSec === activeClass)
              .forEach((g, idx) => {
                const key = (g.studentId || g.rollNo || g.studentName).toLowerCase().trim();
                if (seen.has(key)) return;
                seen.add(key);
                derived.push({
                  id: g.studentId || `grd-stu-${idx}`,
                  fullName: g.studentName,
                  role: 'student',
                  username: (g.rollNo || g.studentName).toLowerCase().replace(/\s+/g, '_'),
                  email: `${(g.rollNo || `stu${idx}`).toLowerCase().replace(/[^a-z0-9]/g, '')}@sssas.edu`,
                  classSec: activeClass,
                  rollNo: g.rollNo,
                  status: 'active',
                  twoFactorEnabled: false,
                  lastLogin: g.lastUpdated || '',
                  createdAt: g.lastUpdated || '',
                  badges: [],
                });
              });
            return derived;
          })();

    return sourceStudents
      .map((student) => {
        const matchingGrades = grades
          .filter((g) => isGradeOwnedByStudent(g, student))
          .sort(
            (a, b) => new Date(b.lastUpdated || 0).getTime() - new Date(a.lastUpdated || 0).getTime()
          );
        const isCurrent = isStudent && student.id === currentUser.id;
        const g = isCurrent && myGrade ? myGrade : matchingGrades[0];
        return {
          id: student.id,
          fullName: student.fullName,
          rollNo: student.rollNo,
          percentage: g ? g.percentage : 0,
          hasMarksheet: Boolean(g),
          badges: student.badges || [],
        };
      })
      .sort((a, b) => {
        if (a.hasMarksheet !== b.hasMarksheet) return a.hasMarksheet ? -1 : 1;
        return b.percentage - a.percentage;
      });
  }, [studentUsers, grades, activeClass, isStudent, currentUser.id, myGrade]);

  const myClassRank = useMemo(() => {
    if (!isStudent) return null;
    const idx = rankedStudents.findIndex(
      (s) =>
        s.id === currentUser.id ||
        (currentUser.rollNo && s.rollNo === currentUser.rollNo) ||
        s.fullName.toLowerCase().trim() === currentUser.fullName.toLowerCase().trim()
    );
    return idx >= 0 ? idx + 1 : null;
  }, [isStudent, rankedStudents, currentUser]);

  const myBadges = useMemo(() => {
    if (!isStudent) return [];
    const matched = users.find((u) => u.id === currentUser.id);
    return matched?.badges || currentUser.badges || [];
  }, [isStudent, users, currentUser]);

  const handleOpenEditBadges = (student: {
    id: string;
    fullName: string;
    rollNo?: string;
    badges: string[];
  }) => {
    setEditingStudent(student);
    setActiveBadges(student.badges || []);
    setCustomBadgeInput('');
    setBadgeErrorMessage(null);
  };

  const handleTogglePresetBadge = (badge: string) => {
    setActiveBadges((prev) =>
      prev.includes(badge) ? prev.filter((b) => b !== badge) : [...prev, badge]
    );
  };

  const handleAddCustomBadge = () => {
    const val = customBadgeInput.trim();
    if (!val || activeBadges.includes(val)) return;
    setActiveBadges((prev) => [...prev, val]);
    setCustomBadgeInput('');
  };

  const handleSaveBadges = async () => {
    if (!editingStudent || !onUpdateStudentBadges) return;
    setIsSavingBadge(true);
    setBadgeErrorMessage(null);
    try {
      await onUpdateStudentBadges(editingStudent.id, activeBadges);
      setEditingStudent(null);
    } catch (err: unknown) {
      setBadgeErrorMessage(err instanceof Error ? err.message : 'Failed to save badges.');
    } finally {
      setIsSavingBadge(false);
    }
  };

  const roleLabel: Record<User['role'], string> = {
    admin: 'Admin',
    teacher: 'Faculty',
    student: 'Student',
    accountant: 'Bursar',
  };

  const primaryAction = isStudent
    ? { label: 'Marksheet', tab: 'academics' as NavigationTab }
    : isAccountant
    ? { label: 'Fee Ledger', tab: 'fees' as NavigationTab }
    : currentUser.role === 'teacher'
    ? { label: 'Gradebook', tab: 'academics' as NavigationTab }
    : { label: 'Attendance', tab: 'attendance' as NavigationTab };

  const kpis = isStudent
    ? [
        { label: 'Grade', value: myGrade ? `${myGrade.grade} · ${myGrade.percentage}%` : '—' },
        { label: 'GPA', value: myGrade ? `${myGrade.gpa}` : '—' },
        { label: 'Attendance', value: myAttendanceRate },
        { label: 'Class Rank', value: myClassRank ? `#${myClassRank}` : '—' },
      ]
    : isAccountant
    ? [
        { label: 'Collected', value: `₹ ${totalCollections.toLocaleString()}` },
        { label: 'Verified', value: String(verifiedTxCount) },
        { label: 'Pending', value: String(pendingTxCount) },
        { label: 'Receipts', value: String(transactions.length) },
      ]
    : currentUser.role === 'teacher'
    ? [
        { label: 'Students', value: String(studentUsers.length) },
        { label: 'Avg Score', value: avgPercentage !== null ? `${avgPercentage}%` : '—' },
        { label: 'Attendance', value: campusAttendanceRate },
        { label: 'Marksheets', value: String(grades.length) },
      ]
    : [
        { label: 'Students', value: String(studentUsers.length) },
        { label: 'Avg Score', value: avgPercentage !== null ? `${avgPercentage}%` : '—' },
        { label: 'Attendance', value: campusAttendanceRate },
        { label: 'Fee Collected', value: `₹ ${totalCollections.toLocaleString()}` },
      ];

  return (
    <div className="space-y-8">
      {/* Simple Header */}
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs text-slate-400">
            {roleLabel[currentUser.role]}
            {isStudent ? ` · ${studentEnrolledClass}` : ''}
          </p>
          <h1 className="text-2xl font-semibold text-white tracking-tight mt-0.5 truncate">
            {currentUser.fullName}
          </h1>
          {isStudent && (
            <p className="text-xs text-slate-400 mt-1 truncate">
              Badges: {myBadges.length > 0 ? myBadges.join(' · ') : 'None yet'}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => onNavigate(primaryAction.tab)}
          className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>{primaryAction.label}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 4 Key Numbers */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-800 border border-slate-800 rounded-xl overflow-hidden">
        {kpis.map((item) => (
          <div key={item.label} className="bg-slate-900 p-5">
            <div className="text-xs text-slate-400">{item.label}</div>
            <div className="text-2xl font-semibold text-white tabular-nums mt-1 tracking-tight">
              {item.value}
            </div>
          </div>
        ))}
      </section>

      {/* Two Compact Essential Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {isStudent && (
          <section className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">My Marks</h2>
              <button
                type="button"
                onClick={() => onNavigate('academics')}
                className="text-xs text-indigo-400 hover:text-indigo-300 font-medium whitespace-nowrap cursor-pointer"
              >
                Full →
              </button>
            </div>
            {mySubjects.length > 0 ? (
              <div className="divide-y divide-slate-800/70">
                {mySubjects.map((s) => (
                  <div
                    key={s.key}
                    className="px-5 py-3 flex items-center justify-between gap-4 text-sm"
                  >
                    <span className="text-slate-200 truncate">{s.name}</span>
                    <div className="flex items-center gap-4 tabular-nums shrink-0">
                      <span className="text-slate-300">
                        {s.score}/{s.maxMarks}
                      </span>
                      <span
                        className={`w-7 text-right font-semibold ${
                          s.pct >= 75
                            ? 'text-emerald-400'
                            : s.pct >= 40
                            ? 'text-amber-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {s.letter}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="px-5 py-8 text-sm text-slate-400 text-center">No marks yet.</p>
            )}
          </section>
        )}

        {isTeacherOrAdmin && (
          <section className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-white">Top Students</h2>
              <select
                value={activeClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                aria-label="Select class"
                className="px-2.5 py-1 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white outline-none focus:border-indigo-500 cursor-pointer"
              >
                {ALL_INSTITUTIONAL_CLASSES.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>
            {rankedStudents.length > 0 ? (
              <div className="divide-y divide-slate-800/70">
                {rankedStudents.slice(0, 5).map((student, idx) => (
                  <div
                    key={student.id}
                    className="px-5 py-3 flex items-center justify-between gap-4 text-sm"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="text-xs text-slate-400 tabular-nums w-6 shrink-0 pt-0.5">
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-slate-100 truncate">{student.fullName}</div>
                        <div className="text-xs text-slate-400 truncate mt-0.5">
                          {student.badges.length > 0 ? student.badges.join(' · ') : 'No badges'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <span className="text-slate-200 tabular-nums font-medium">
                        {student.hasMarksheet ? `${student.percentage}%` : '—'}
                      </span>
                      {onUpdateStudentBadges && (
                        <button
                          type="button"
                          onClick={() => handleOpenEditBadges(student)}
                          className="text-xs text-indigo-400 hover:text-indigo-300 font-medium whitespace-nowrap cursor-pointer"
                        >
                          Badges
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="px-5 py-8 text-sm text-slate-400 text-center">
                No students in {activeClass}.
              </p>
            )}
          </section>
        )}

        {isAccountant && (
          <section className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Recent Fees</h2>
              <button
                type="button"
                onClick={() => onNavigate('fees')}
                className="text-xs text-indigo-400 hover:text-indigo-300 font-medium whitespace-nowrap cursor-pointer"
              >
                Ledger →
              </button>
            </div>
            {transactions.length > 0 ? (
              <div className="divide-y divide-slate-800/70">
                {transactions.slice(0, 5).map((tx) => (
                  <div
                    key={tx.id}
                    className="px-5 py-3 flex items-center justify-between gap-4 text-sm"
                  >
                    <span className="text-slate-100 truncate">{tx.studentName}</span>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-slate-200 tabular-nums font-medium">
                        ₹ {tx.amount.toLocaleString()}
                      </span>
                      <span
                        className={`text-xs capitalize w-14 text-right ${
                          tx.status === 'verified'
                            ? 'text-emerald-400'
                            : tx.status === 'flagged'
                            ? 'text-rose-400'
                            : 'text-amber-400'
                        }`}
                      >
                        {tx.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="px-5 py-8 text-sm text-slate-400 text-center">No fee entries yet.</p>
            )}
          </section>
        )}

        {/* Recent Notices */}
        <section className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Notices</h2>
            <button
              type="button"
              onClick={() => onNavigate('announcements')}
              className="text-xs text-indigo-400 hover:text-indigo-300 font-medium whitespace-nowrap cursor-pointer"
            >
              All →
            </button>
          </div>
          {announcements.length > 0 ? (
            <div className="divide-y divide-slate-800/70">
              {announcements.slice(0, 3).map((ann) => (
                <button
                  key={ann.id}
                  type="button"
                  onClick={() => onNavigate('announcements')}
                  className="w-full px-5 py-3 flex items-center justify-between gap-4 text-left hover:bg-slate-800/30 transition-colors cursor-pointer"
                >
                  <span className="text-sm text-slate-100 truncate">{ann.title}</span>
                  <span className="text-xs text-slate-400 tabular-nums shrink-0">
                    {new Date(ann.timestamp).toLocaleDateString()}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="px-5 py-8 text-sm text-slate-400 text-center">No notices yet.</p>
          )}
        </section>
      </div>

      {/* Edit Badges Modal (Faculty / Admin) */}
      {editingStudent && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-md w-full p-6 text-slate-100 shadow-2xl">
            <div className="flex items-start justify-between pb-4 border-b border-slate-800">
              <div>
                <h3 className="text-base font-semibold text-white">
                  Badges — {editingStudent.fullName}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">{activeClass}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {badgeErrorMessage && (
              <div className="mt-4 p-3 rounded-lg bg-rose-950/60 border border-rose-700/50 text-rose-300 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{badgeErrorMessage}</span>
              </div>
            )}

            <div className="mt-4 space-y-4">
              <div>
                <div className="text-xs font-medium text-slate-400 mb-2">
                  Assigned ({activeBadges.length})
                </div>
                {activeBadges.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {activeBadges.map((badge) => (
                      <button
                        key={badge}
                        type="button"
                        onClick={() =>
                          setActiveBadges((prev) => prev.filter((b) => b !== badge))
                        }
                        className="px-2.5 py-1 rounded-md bg-slate-800 text-slate-100 text-xs flex items-center gap-1.5 cursor-pointer hover:bg-rose-900/50"
                      >
                        <span>{badge}</span>
                        <X className="w-3 h-3 text-slate-400" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">No badges assigned yet.</p>
                )}
              </div>

              <div>
                <div className="text-xs font-medium text-slate-400 mb-2">Presets</div>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_BADGES.map((badge) => {
                    const selected = activeBadges.includes(badge);
                    return (
                      <button
                        key={badge}
                        type="button"
                        onClick={() => handleTogglePresetBadge(badge)}
                        className={`px-2.5 py-1 rounded-md text-xs border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-indigo-600 text-white border-indigo-500'
                            : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        {badge}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={customBadgeInput}
                  onChange={(e) => setCustomBadgeInput(e.target.value)}
                  placeholder="Add custom badge"
                  className="flex-1 px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white outline-none focus:border-indigo-500"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomBadge();
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={handleAddCustomBadge}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSavingBadge}
                onClick={handleSaveBadges}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                {isSavingBadge ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
