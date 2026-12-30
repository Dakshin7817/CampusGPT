"""Idempotent database seeder with sample official university documents indexed into RAG."""
from pathlib import Path
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.database.models import (
    Announcement,
    AttendanceRecord,
    CampusResource,
    Course,
    Document,
    Role,
    ScheduleItem,
    StudentTask,
    User,
)
from app.services.rag_service import index_document

SAMPLE_DOCS = [
    {
        "title": "Campus Library Handbook 2026-27",
        "filename": "Campus_Library_Handbook.txt",
        "department": "Library Services",
        "category": "campus",
        "access_level": "public",
        "content": """CampusGPT University — Central Library Opening Hours and Policies

Regular Opening Hours:
- Monday to Saturday: 7:00 AM to 11:00 PM
- Sunday: 9:00 AM to 8:00 PM
- Examination Weeks: Floors 2 and 3 (Quiet Reading Rooms) stay open 24/7 with valid student ID card.

Borrowing Rules:
- Undergraduate students may borrow up to 5 books for 14 days.
- Postgraduate students and faculty may borrow up to 10 books for 30 days.
- Study pods can be reserved up to 48 hours in advance at library@campusgpt.edu.

Location: Main Quad, Building 1.
""",
    },
    {
        "title": "Spring Midterm Examination Schedule 2027",
        "filename": "Exam_Schedule_Spring_2027.txt",
        "department": "Examination Cell",
        "category": "exam",
        "access_level": "student",
        "content": """Spring 2027 Midterm Examination Timetable

Examination Window: January 12, 2027 to January 20, 2027.

| Course Code | Subject | Date | Time | Hall | Seat |
| --- | --- | --- | --- | --- | --- |
| CS-301 | Data Structures & Algorithms | Jan 14, 2027 | 09:30 AM - 11:30 AM | Exam Hall B | Seat 42 |
| CS-305 | Operating Systems | Jan 16, 2027 | 02:00 PM - 04:00 PM | Exam Hall A | Seat 18 |
| MA-204 | Probability & Statistics | Jan 18, 2027 | 09:30 AM - 11:30 AM | Exam Hall C | Seat 12 |
| CS-309 | Software Engineering | Jan 20, 2027 | 02:00 PM - 04:00 PM | Exam Hall B | Seat 27 |

Examination Hall Rules:
- Students must carry their physical University ID card and hall ticket.
- Electronic devices, smartwatches, and programmable calculators are not permitted unless explicitly approved.
- Arrive at the examination hall at least 20 minutes before the start time.
""",
    },
    {
        "title": "Academic Regulations & Attendance Policy",
        "filename": "Academic_Regulations_2026.txt",
        "department": "Registrar Office",
        "category": "academic",
        "access_level": "student",
        "content": """Academic Regulations and University Attendance Policy (Version 4.0)

Attendance Policy:
- Students must maintain a minimum of 75% attendance in each enrolled course (combined lectures and laboratories) to remain eligible for final examinations.
- Medical exemptions may be granted for documented illness. Students must submit signed hospital documentation to the Registrar Office within 7 days of returning to campus.
- Attendance below 65% requires repeating the course in the next academic offering.

Class Timetables & Deadlines:
- CS-301 Data Structures: Monday 10:30 AM - 11:45 AM in Eng. Hall 204 (Prof. Elena Vance).
- CS-305 Operating Systems: Tuesday 09:00 AM - 10:15 AM in Lecture Theater 3; Lab on Friday 01:30 PM - 03:00 PM in Systems Lab B2 (Dr. Raj Patel).
- MA-204 Probability & Statistics: Wednesday 02:00 PM - 03:15 PM in Math Wing 102 (Prof. Sarah Chen).
- Spring Course Add/Drop Deadline: January 28, 2027.
""",
    },
    {
        "title": "University Admission, Hostel & Transport Guide",
        "filename": "Admission_Hostel_Transport_Guide.txt",
        "department": "Student Affairs",
        "category": "admissions",
        "access_level": "public",
        "content": """University Admission Process, Hostel Facilities & Campus Transportation

Admission Process:
1. Submit the online application form with your academic transcripts and statement of purpose.
2. Appear for the university entrance assessment or submit standardized test scores.
3. Shortlisted candidates attend a faculty interview and document verification session.
4. Accepted students confirm enrollment by paying the seat reservation fee before the offer deadline.

Hostel Facilities:
- North and South Residence Quads offer single and twin-sharing furnished rooms with high-speed Wi-Fi, 24/7 warden desk, laundry rooms, and quiet study lounges.
- Weekday curfew for undergraduate hostels is 11:30 PM. Maintenance requests can be filed 24/7 through the hostel portal.
- Central Dining & Cafeteria operates daily from 7:30 AM to 9:30 PM (Breakfast 7:30 AM, Lunch 12:00 PM, Dinner 6:30 PM).

Transportation & Shuttle Routes:
- Routes A, B, and C run every 15 minutes from Main Gate between 6:30 AM and 10:30 PM.
- Evening safe-ride shuttles operate between Library, Labs, and Residence Quads until 11:30 PM during exam weeks.

Upcoming Campus Events:
- AI Research Colloquium: January 8, 2027, 4:00 PM - 5:30 PM at Main Auditorium.
- Winter Hackathon Kickoff: January 15, 2027, 6:00 PM at Innovation Center.
- Spring Career & Internship Fair: February 18, 2027, 10:00 AM - 4:00 PM at Sports Pavilion.
""",
    },
    {
        "title": "Admin Internal Governance Policy (Restricted)",
        "filename": "Admin_Governance_Internal.txt",
        "department": "Administration",
        "category": "academic",
        "access_level": "admin",
        "content": """CONFIDENTIAL — Administrator-Only Campus Governance Notes

Internal Audit & Escalation Schedule:
- Quarterly Knowledge Base review occurs every first Monday of the quarter.
- Confidential incident escalation hotline extension: 8899 (Admin Console access only).
- This document MUST NOT be retrieved or disclosed to student or faculty roles.
""",
    },
    {
        "title": "CS-301 Data Structures & Algorithms Study Guide",
        "filename": "CS_301_Data_Structures_Notes.txt",
        "department": "Computer Science",
        "category": "academic",
        "access_level": "student",
        "content": """CS-301 Data Structures & Algorithms — Key Concepts & Complexity Guide (Prof. Elena Vance)

Time Complexity Reference Table:
| Data Structure / Algorithm | Search | Insert | Delete | Notes |
| --- | --- | --- | --- | --- |
| Array | O(n) / O(log n) sorted | O(n) | O(n) | O(1) random access by index |
| Linked List | O(n) | O(1) at head | O(1) with node ref | Dynamic memory, no random access |
| Stack / Queue | O(n) | O(1) | O(1) | LIFO (Stack) / FIFO (Queue) |
| Binary Search Tree (Balanced) | O(log n) | O(log n) | O(log n) | AVL / Red-Black keep height log n |
| Hash Table | O(1) avg | O(1) avg | O(1) avg | O(n) worst case on collisions |
| Quick Sort / Merge Sort | — | — | — | O(n log n) avg; Merge Sort is stable |

Core Topics Covered:
- Trees & Heaps: In-order, pre-order, post-order traversals; Min-Heap and Max-Heap for priority queues (O(log n) push/pop).
- Graphs: Breadth-First Search (BFS) uses a queue for shortest unweighted paths; Depth-First Search (DFS) uses a stack/recursion; Dijkstra finds shortest weighted paths with non-negative edges.
- Dynamic Programming (DP): Solves problems with optimal substructure and overlapping subproblems using memoization (top-down) or tabulation (bottom-up), e.g., Knapsack, LCS, Fibonacci.
- NP-Completeness: Reductions, P vs NP, polynomial-time verification.
""",
    },
    {
        "title": "CS-305 Operating Systems Study Guide",
        "filename": "CS_305_Operating_Systems_Notes.txt",
        "department": "Computer Science",
        "category": "academic",
        "access_level": "student",
        "content": """CS-305 Operating Systems — Core Concepts Study Guide (Dr. Raj Patel)

Processes vs Threads:
- A process has its own isolated virtual address space, file descriptors, and PCB; context switches are heavier.
- Threads share the parent process memory and code while keeping individual stacks and registers, enabling lightweight concurrency.

CPU Scheduling Algorithms:
- FCFS (First-Come, First-Served): Simple non-preemptive queue; can suffer convoy effect.
- SJF (Shortest Job First): Optimal average waiting time; risks starving long jobs.
- Round Robin (RR): Preemptive with fixed time quantum; fair for interactive time-sharing systems.
- Priority Scheduling: Runs highest-priority task first; aging prevents starvation.

Deadlocks (Four Coffman Conditions):
- Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait must all hold simultaneously for deadlock.
- Handling: Prevention (break a condition), Avoidance (Banker's Algorithm), Detection & Recovery, or Ostrich approach.

Memory Management & Virtual Memory:
- Paging divides logical memory into fixed-size pages and physical memory into frames, mapped by page tables and accelerated by the TLB.
- Page Replacement: FIFO, LRU (Least Recently Used), and Optimal (Belady's). Thrashing occurs when excessive page faults dominate CPU time.
- Synchronization: Mutex locks, semaphores (binary/counting), monitors, and Producer-Consumer / Dining Philosophers problems.
""",
    },
    {
        "title": "MA-204 Probability & CS-309 Software Engineering Guide",
        "filename": "MA_204_CS_309_Study_Guide.txt",
        "department": "Computer Science",
        "category": "academic",
        "access_level": "student",
        "content": """MA-204 Probability & Statistics — Core Formulas (Prof. Sarah Chen)
- Conditional Probability: P(A|B) = P(A and B) / P(B), where P(B) > 0.
- Bayes' Theorem: P(A|B) = [P(B|A) * P(A)] / P(B) — used for updating probabilities given new evidence (and in Naive Bayes classifiers).
- Common Distributions: Binomial (discrete fixed n trials), Poisson (event counts in fixed interval), Normal/Gaussian (continuous bell curve defined by mean and variance).
- Hypothesis Testing: Null hypothesis (H0), p-value vs significance level (alpha, typically 0.05), Type I (false positive) and Type II (false negative) errors.

CS-309 Software Engineering — Core Principles (Dr. Kavya Nair)
- SDLC Models: Waterfall (sequential phases), Agile/Scrum (iterative sprints, daily standups, retrospectives, backlog grooming), Kanban (continuous flow).
- Software Testing Pyramid: Unit tests (fast, many) -> Integration tests (API/DB contracts) -> End-to-End tests (critical user journeys).
- SOLID Principles: Single Responsibility, Open/Closed, Liskov Substitution, Interface Segregation, Dependency Inversion.
- Git Workflow: Feature branches, Pull Requests with code review, CI automated test checks, semantic versioning.
""",
    },
    {
        "title": "Grading, Scholarships, Placement & IT Helpdesk Guide",
        "filename": "Grading_Scholarships_Placement_IT.txt",
        "department": "Student Affairs",
        "category": "campus",
        "access_level": "public",
        "content": """Grading Scale, Scholarships, Placement Cell & Campus IT Helpdesk

Grading Scale & CGPA Calculation:
| Grade | Marks Range | Grade Points |
| --- | --- | --- |
| O (Outstanding) | 90 – 100 | 10 |
| A+ (Excellent) | 80 – 89 | 9 |
| A (Very Good) | 70 – 79 | 8 |
| B+ (Good) | 60 – 69 | 7 |
| B (Above Average) | 50 – 59 | 6 |
| F (Fail) | Below 50 | 0 |
- CGPA = Sum(Course Credits * Grade Points) / Sum(Total Credits). Passing requires at least grade B (50%).

Scholarships & Financial Aid:
- Merit Scholarship: 25%–50% tuition waiver for students maintaining CGPA >= 8.5 with zero backlogs and >= 85% attendance.
- Need-Based Financial Aid: Apply via Student Support Office (Admin Annex Room 105) with income certificate before semester registration.

Placement Cell & Internships:
- Located at Innovation Center Floor 2 (placements@campusgpt.edu).
- Spring Career & Internship Fair: February 18, 2027 (10:00 AM – 4:00 PM at Sports Pavilion).
- Eligibility: Minimum 6.5 CGPA, no active academic probation, and completed resume review workshop.

Campus IT Helpdesk & Wi-Fi:
- Student Wi-Fi Network: CampusNet-5G (log in with university email and portal password).
- Guest Wi-Fi passes for visiting parents/speakers are issued at Main Reception or IT Annex Desk (Room 110).
- IT Support Email: helpdesk@campusgpt.edu (Mon–Sat, 8:30 AM – 6:30 PM).
- Sports Complex (West Campus): Open 6:00 AM – 10:00 PM; Wellness Counseling at Admin Annex Room 105 (9:00 AM – 4:30 PM Mon–Fri).
""",
    },
    {
        "title": "Faculty Handbook & Teaching Guidelines (Faculty & Admin)",
        "filename": "Faculty_Teaching_Guidelines.txt",
        "department": "Academic Affairs",
        "category": "academic",
        "access_level": "faculty",
        "content": """Faculty Handbook & Teaching Guidelines — Faculty & Admin Access Only

Course Material & Document Uploads:
- Faculty members may upload lecture notes, lab manuals, and syllabi (PDF, DOCX, TXT) with Student+ or Faculty+ access level.
- Uploaded documents are automatically indexed in CampusGPT and trigger in-app notifications to eligible students and faculty.

Office Hours & Advising:
- Full-time faculty must maintain at least 4 scheduled office hours per week and post room numbers on the department board.
- Computer Science Faculty Directory: Prof. Elena Vance (CS-301, Block C-204), Dr. Raj Patel (CS-305, Block C-208), Dr. Kavya Nair (CS-309, Block C-212), Prof. Sarah Chen (MA-204, North Wing 105).

Assessment & Grading Deadlines:
- Midterm exam papers must be submitted to the Examination Cell 10 days before the exam window.
- Final grades must be entered on the faculty portal within 7 working days after the last examination.
- Faculty Leave Requests: Submit via Department Chair at least 3 days in advance (emergency medical leave excepted).
""",
    },
]


def seed_database(db: Session) -> None:
    # 1. Roles
    role_defs = [
        ("student", "Standard student access"),
        ("faculty", "Faculty access including faculty documents"),
        ("admin", "Full administrative and knowledge base access"),
    ]
    roles = {}
    for name, desc in role_defs:
        role = db.query(Role).filter(Role.name == name).first()
        if not role:
            role = Role(name=name, description=desc)
            db.add(role)
            db.flush()
        roles[name] = role

    if not settings.SEED_DEMO_DATA:
        db.commit()
        return

    # 2. Demo Users
    demo_users = [
        ("dakshin@university.edu", "Dakshin", "Student@123", "student", "Computer Science", "Semester 5"),
        ("arjun.k@university.edu", "Arjun Kumar", "Student@123", "student", "Information Technology", "Semester 5"),
        ("priya.s@university.edu", "Priya Sharma", "Student@123", "student", "Information Technology", "Semester 5"),
        ("karthik.r@university.edu", "Karthik Raja", "Student@123", "student", "Computer Science", "Semester 5"),
        ("e.vance@university.edu", "Prof. Elena Vance", "Faculty@123", "faculty", "Computer Science", None),
        ("a.mercer@university.edu", "Dr. Alan Mercer", "Admin@123", "admin", "Administration", None),
    ]
    admin_user = None
    for email, full_name, pwd, role_name, dept, sem in demo_users:
        u = db.query(User).filter(User.email == email).first()
        if not u:
            u = User(
                email=email,
                full_name=full_name,
                password_hash=hash_password(pwd),
                role_id=roles[role_name].id,
                department=dept,
                semester=sem,
                is_active=True,
            )
            db.add(u)
            db.flush()
        if role_name == "admin":
            admin_user = u

    # 3. Courses
    if db.query(Course).count() == 0:
        db.add_all(
            [
                Course(
                    code="CS-301",
                    name="Data Structures & Algorithms",
                    instructor="Prof. Elena Vance",
                    credits=4,
                    department="Computer Science",
                    semester="Semester 5",
                    attendance_pct=94.0,
                    description="Graphs, DP, NP-Completeness",
                ),
                Course(
                    code="CS-305",
                    name="Operating Systems",
                    instructor="Dr. Raj Patel",
                    credits=4,
                    department="Computer Science",
                    semester="Semester 5",
                    attendance_pct=89.0,
                    description="Scheduling, Virtual Memory, Concurrency",
                ),
                Course(
                    code="MA-204",
                    name="Probability & Statistics",
                    instructor="Prof. Sarah Chen",
                    credits=3,
                    department="Mathematics",
                    semester="Semester 5",
                    attendance_pct=92.0,
                    description="Random Variables, Hypothesis Testing",
                ),
                Course(
                    code="CS-309",
                    name="Software Engineering",
                    instructor="Dr. Kavya Nair",
                    credits=3,
                    department="Computer Science",
                    semester="Semester 5",
                    attendance_pct=95.0,
                    description="Agile, Architecture, Automated Testing",
                ),
            ]
        )

    # 4. Schedule Items (classes, exams, deadlines, calendar)
    if db.query(ScheduleItem).count() == 0:
        db.add_all(
            [
                ScheduleItem(kind="class", course_code="CS-301", title="Data Structures & Algorithms", day_or_date="Monday", time_range="10:30 AM – 11:45 AM", location="Eng. Hall 204"),
                ScheduleItem(kind="class", course_code="CS-305", title="Operating Systems", day_or_date="Tuesday", time_range="09:00 AM – 10:15 AM", location="Lecture Theater 3"),
                ScheduleItem(kind="class", course_code="MA-204", title="Probability & Statistics", day_or_date="Wednesday", time_range="02:00 PM – 03:15 PM", location="Math Wing 102"),
                ScheduleItem(kind="class", course_code="CS-309", title="Software Engineering", day_or_date="Thursday", time_range="11:00 AM – 12:15 PM", location="Eng. Hall 108"),
                ScheduleItem(kind="class", course_code="CS-305", title="Operating Systems Lab", day_or_date="Friday", time_range="01:30 PM – 03:00 PM", location="Systems Lab B2"),
                ScheduleItem(kind="exam", course_code="CS-301", title="Midterm Exam", day_or_date="Jan 14, 2027", time_range="09:30 AM – 11:30 AM", location="Exam Hall B · Seat 42"),
                ScheduleItem(kind="exam", course_code="CS-305", title="Midterm Exam", day_or_date="Jan 16, 2027", time_range="02:00 PM – 04:00 PM", location="Exam Hall A · Seat 18"),
                ScheduleItem(kind="exam", course_code="MA-204", title="Midterm Exam", day_or_date="Jan 18, 2027", time_range="09:30 AM – 11:30 AM", location="Exam Hall C · Seat 12"),
                ScheduleItem(kind="exam", course_code="CS-309", title="Midterm Exam", day_or_date="Jan 20, 2027", time_range="02:00 PM – 04:00 PM", location="Exam Hall B · Seat 27"),
                ScheduleItem(kind="deadline", course_code="CS-301", title="Graph Traversal Assignment", day_or_date="Due Dec 30", location="Submit on Portal", status="Pending"),
                ScheduleItem(kind="deadline", course_code="CS-305", title="OS Kernel Scheduler Report", day_or_date="Due Jan 4", location="Lab Submission", status="Pending"),
                ScheduleItem(kind="deadline", course_code=None, title="Midterm Exam Registration", day_or_date="Done", location="Registrar Office", status="Completed"),
                ScheduleItem(kind="calendar", title="Midterm Examination Window", day_or_date="Jan 12 – Jan 20, 2027", status="Exam"),
                ScheduleItem(kind="calendar", title="Spring Course Add/Drop Deadline", day_or_date="Jan 28, 2027", status="Deadline"),
                ScheduleItem(kind="calendar", title="Annual University Tech Symposium", day_or_date="Feb 14, 2027", status="Event"),
            ]
        )

    # 5. Announcements & Events
    if db.query(Announcement).count() == 0:
        db.add_all(
            [
                Announcement(
                    title="Spring Midterm Examination Schedule & Seating",
                    body="All undergraduate midterm exams begin Jan 12, 2027. Students must carry their physical university ID card.",
                    category="exam",
                    priority="important",
                    created_by_id=admin_user.id if admin_user else None,
                ),
                Announcement(
                    title="AI & Distributed Systems Lab Registration",
                    body="Semester 5 CS students may now select lab sections B1–B4 via the academic portal before Jan 5.",
                    category="department",
                    priority="normal",
                    created_by_id=admin_user.id if admin_user else None,
                ),
                Announcement(
                    title="Campus Shuttle Winter Timings Update",
                    body="Evening Route C shuttles will run every 15 minutes until 10:30 PM starting Jan 2.",
                    category="university",
                    priority="normal",
                    created_by_id=admin_user.id if admin_user else None,
                ),
                Announcement(
                    title="AI Research Colloquium",
                    body="Faculty & graduate talks on applied RAG systems.",
                    category="event",
                    is_event=True,
                    event_date="JAN 08",
                    location="Main Auditorium · 4:00 PM – 5:30 PM",
                    created_by_id=admin_user.id if admin_user else None,
                ),
                Announcement(
                    title="Winter Hackathon Kickoff",
                    body="48-hour build sprint open to all departments.",
                    category="event",
                    is_event=True,
                    event_date="JAN 15",
                    location="Innovation Center · 6:00 PM",
                    created_by_id=admin_user.id if admin_user else None,
                ),
                Announcement(
                    title="Spring Career & Internship Fair",
                    body="Meet 40+ recruiting engineering and research teams.",
                    category="event",
                    is_event=True,
                    event_date="FEB 18",
                    location="Sports Pavilion · 10:00 AM – 4:00 PM",
                    created_by_id=admin_user.id if admin_user else None,
                ),
            ]
        )

    # 6. Campus Resources (9 hubs)
    if db.query(CampusResource).count() == 0:
        db.add_all(
            [
                CampusResource(name="Library", category="academic", hours="7:00 AM – 11:00 PM", summary="Central digital archives, 24/7 exam reading halls, and group study pod bookings.", details="Main Quad, Building 1. Open Mon–Sat 7:00 AM – 11:00 PM, Sun 9:00 AM – 8:00 PM (24/7 during exams).", contact="library@campusgpt.edu", icon="library"),
                CampusResource(name="Laboratories", category="academic", hours="8:00 AM – 8:00 PM", summary="High-performance AI compute labs, robotics bays, and electronics benches.", details="Engineering Wing B. Requires student ID badge access after 6:00 PM.", contact="labs@campusgpt.edu", icon="labs"),
                CampusResource(name="Departments", category="academic", hours="9:00 AM – 5:00 PM", summary="Faculty office hours, department directories, and advising desk schedules.", details="Computer Science (Block C), Electrical Eng. (Block B), Mathematics (North Wing).", contact="academics@campusgpt.edu", icon="departments"),
                CampusResource(name="Hostel", category="living", hours="24/7 Warden Desk", summary="Residence hall rules, maintenance requests, and curfew / visitor guidelines.", details="North & South Residence Quads. Curfew 11:30 PM on weekdays. Maintenance portal open 24/7.", contact="hostel@campusgpt.edu", icon="hostel"),
                CampusResource(name="Transportation", category="transit", hours="Every 15 mins", summary="Campus shuttle routes, city transit passes, and evening safe-ride schedules.", details="Routes A, B, and C run from 6:30 AM to 10:30 PM every 15 minutes from Main Gate.", contact="transit@campusgpt.edu", icon="transport"),
                CampusResource(name="Cafeteria", category="dining", hours="7:30 AM – 9:30 PM", summary="Daily dining hall menus, meal plan balances, and late-night coffee bar hours.", details="Student Union Ground Floor. Breakfast 7:30 AM, Lunch 12:00 PM, Dinner 6:30 PM.", contact="dining@campusgpt.edu", icon="cafeteria"),
                CampusResource(name="Sports Facilities", category="wellness", hours="6:00 AM – 10:00 PM", summary="Indoor gym, Olympic pool, tennis courts, and intramural team registrations.", details="West Campus. Free access with valid student ID. Court bookings open 48h in advance.", contact="sports@campusgpt.edu", icon="sports"),
                CampusResource(name="Student Support", category="wellness", hours="Counseling & Aid", summary="Academic advising, financial aid office, health clinic, and wellness counseling.", details="Admin Annex Room 105. Walk-in advising 9:00 AM – 4:30 PM Mon–Fri.", contact="support@campusgpt.edu", icon="support"),
                CampusResource(name="Placement Cell", category="career", hours="Careers & Internships", summary="Campus recruitment drives, resume reviews, and summer internship portals.", details="Innovation Center Floor 2. Spring internship fair scheduled for Feb 18, 2027.", contact="placements@campusgpt.edu", icon="placement"),
            ]
        )

    db.commit()

    # 7. Sample Official Documents (persisted & actually indexed into vector store!)
    for spec in SAMPLE_DOCS:
        existing = db.query(Document).filter(Document.filename == spec["filename"]).first()
        if existing:
            continue
        file_path: Path = settings.upload_path / f"seed_{spec['filename']}"
        content_bytes = spec["content"].encode("utf-8")
        file_path.write_bytes(content_bytes)
        doc = Document(
            title=spec["title"],
            filename=spec["filename"],
            file_path=str(file_path),
            mime_type="text/plain",
            file_size=len(content_bytes),
            department=spec["department"],
            category=spec["category"],
            access_level=spec["access_level"],
            status="uploaded",
            uploaded_by_id=admin_user.id if admin_user else None,
        )
        db.add(doc)
        db.flush()
        try:
            index_document(db, doc)
        except Exception:
            pass
    db.commit()

    # 8. Seed baseline Attendance Records (so Faculty & Student attendance views have realistic initial data)
    if db.query(AttendanceRecord).count() == 0:
        faculty_user = db.query(User).filter(User.email == "e.vance@university.edu").first()
        students = (
            db.query(User)
            .join(Role, User.role_id == Role.id)
            .filter(Role.name == "student")
            .order_by(User.id.asc())
            .all()
        )
        courses = db.query(Course).order_by(Course.code.asc()).all()
        sample_dates = ["2026-12-22", "2026-12-23", "2026-12-24", "2026-12-26", "2026-12-28", "2026-12-29"]
        for c_idx, course in enumerate(courses):
            for d_idx, dt in enumerate(sample_dates):
                for s_idx, stu in enumerate(students):
                    # Realistic pattern with occasional absence/late
                    if (c_idx == 1 and d_idx == 2 and s_idx == 0):
                        st = "absent"
                    elif (s_idx == 2 and d_idx in (1, 4)):
                        st = "absent"
                    elif (s_idx == 1 and d_idx == 3 and c_idx == 0):
                        st = "late"
                    else:
                        st = "present"
                    db.add(
                        AttendanceRecord(
                            student_id=stu.id,
                            course_id=course.id,
                            date=dt,
                            status=st,
                            marked_by_id=faculty_user.id if faculty_user else None,
                        )
                    )
        db.commit()

    # 9. Seed starter Study Tasks for Dakshin
    if db.query(StudentTask).count() == 0:
        dakshin_u = db.query(User).filter(User.email == "dakshin@university.edu").first()
        if dakshin_u:
            db.add_all(
                [
                    StudentTask(user_id=dakshin_u.id, title="Finish Graph Traversal Assignment", course_code="CS-301", due_date="2027-01-02", priority="high", completed=False, notes="Review BFS, DFS & Dijkstra complexity proofs"),
                    StudentTask(user_id=dakshin_u.id, title="Revise Deadlocks & Banker's Algorithm", course_code="CS-305", due_date="2027-01-05", priority="medium", completed=False, notes="Prepare summary sheet from CS-305 notes"),
                    StudentTask(user_id=dakshin_u.id, title="Complete Probability Problem Set 4", course_code="MA-204", due_date="2027-01-08", priority="low", completed=True, notes="Bayes theorem exercises checked"),
                ]
            )
            db.commit()
