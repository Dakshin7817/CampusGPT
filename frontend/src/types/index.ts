export type UserRole = 'student' | 'faculty' | 'admin';

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  department: string | null;
  semester: string | null;
  avatar_url?: string | null;
  is_active: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Citation {
  document_id: number;
  document_name: string;
  page_number: number | null;
  score: number;
  excerpt: string;
}

export interface ChatMessage {
  id: number;
  conversation_id: number;
  role: 'user' | 'assistant';
  content: string;
  citations: Citation[];
  follow_ups?: string[];
  category?: string | null;
  answered: boolean;
  retrieval_ms?: number | null;
  provider_used?: string | null;
  feedback?: 'up' | 'down' | null;
  attachment_url?: string | null;
  attachment_name?: string | null;
  created_at: string;
}

export interface Conversation {
  id: number;
  title: string;
  created_at: string;
  updated_at: string;
  message_count: number;
  messages?: ChatMessage[];
}

export interface DocumentItem {
  id: number;
  title: string;
  filename: string;
  mime_type: string;
  file_size: number;
  department: string;
  category: string;
  access_level: 'public' | 'student' | 'faculty' | 'admin';
  status: 'uploaded' | 'processing' | 'indexed' | 'failed';
  error_message: string | null;
  chunk_count: number;
  uploaded_by_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface AnnouncementItem {
  id: number;
  title: string;
  body: string;
  category: 'exam' | 'department' | 'university' | 'event';
  is_event: boolean;
  event_date: string | null;
  location: string | null;
  priority: 'normal' | 'important';
  created_at: string;
}

export interface CourseItem {
  id: number;
  code: string;
  name: string;
  instructor: string;
  credits: number;
  department: string;
  semester: string;
  attendance_pct: number;
  description: string;
}

export interface ScheduleItem {
  id: number;
  kind: 'class' | 'exam' | 'deadline' | 'calendar';
  course_code: string | null;
  title: string;
  day_or_date: string;
  time_range: string;
  location: string;
  status: string | null;
}

export interface CampusResourceItem {
  id: number;
  name: string;
  category: string;
  hours: string;
  summary: string;
  details: string;
  contact: string;
  icon: string;
}

export interface AdminOverview {
  total_users: number;
  total_documents: number;
  indexed_documents: number;
  failed_documents: number;
  total_queries: number;
  answered_queries: number;
  unanswered_queries: number;
  helpful_feedback: number;
  unhelpful_feedback: number;
  vector_backend: string;
  llm_provider: string;
  embedding_provider: string;
  recent_documents: DocumentItem[];
  popular_questions: { question: string; count: number }[];
}

export interface AnalyticsSummary {
  daily_active_users: number;
  total_questions_30d: number;
  avg_questions_per_day: number;
  satisfaction_pct: number | null;
  answered_rate_pct: number | null;
  avg_latency_ms: number | null;
  total_feedback: number;
  trends: { label: string; count: number }[];
  categories: { category: string; count: number; pct: number }[];
  unanswered: { question: string; count: number; last_asked: string }[];
  popular_questions: { question: string; count: number }[];
}

export interface FeedbackEntry {
  id: number;
  message_id: number;
  user_email: string;
  rating: 'up' | 'down';
  comment: string | null;
  question: string | null;
  answer_preview: string | null;
  created_at: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';

export interface AttendanceStats {
  attended: number;
  present: number;
  late: number;
  excused: number;
  absent: number;
  total: number;
  pct: number;
  eligible: boolean;
  safe_skips: number;
  classes_needed_for_75: number;
}

export interface RosterStudent {
  student_id: number;
  full_name: string;
  email: string;
  department: string | null;
  semester: string | null;
  status: AttendanceStatus;
  note: string;
  already_saved: boolean;
  overall: AttendanceStats;
}

export interface AttendanceRoster {
  course: { id: number; code: string; name: string; instructor: string };
  date: string;
  saved_count: number;
  students: RosterStudent[];
}

export interface AttendanceSessionSummary {
  course_id: number;
  course_code: string;
  course_name: string;
  date: string;
  present: number;
  absent: number;
  late: number;
  excused: number;
  total: number;
}

export interface MyAttendance {
  overall_pct: number;
  total_attended: number;
  total_classes: number;
  subjects: (AttendanceStats & {
    course_id: number;
    code: string;
    name: string;
    instructor: string;
    credits: number;
  })[];
  recent: {
    id: number;
    date: string;
    course_code: string;
    course_name: string;
    status: AttendanceStatus;
    note: string | null;
  }[];
}

export interface StudentTask {
  id: number;
  title: string;
  course_code: string | null;
  due_date: string | null;
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
}

export interface FlashcardItem {
  front: string;
  back: string;
  tag?: string;
}

export interface StudyNote {
  id: number;
  title: string;
  source_type: 'document' | 'topic' | 'image';
  document_id: number | null;
  mode: 'notes' | 'quiz' | 'flashcards' | 'summary';
  audience: 'student' | 'faculty';
  content_md: string;
  structured: any[];
  image_url: string | null;
  created_at: string;
  ocr_line_count?: number;
}

export interface GlobalSearchResult {
  type: string;
  title: string;
  subtitle: string;
  to: string;
}
