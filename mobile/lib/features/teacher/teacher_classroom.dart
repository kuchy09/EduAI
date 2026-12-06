class TeacherClassroom {
  const TeacherClassroom({
    required this.id,
    required this.name,
    required this.subject,
    required this.gradeOrForm,
    required this.curriculum,
    required this.schedule,
    required this.room,
  });

  final String id;
  final String name;
  final String subject;
  final String gradeOrForm;
  final String curriculum;
  final String schedule;
  final String room;

  factory TeacherClassroom.fromJson(Map<String, dynamic> json) =>
      TeacherClassroom(
        id: json['id'] as String,
        name: json['name'] as String,
        subject: json['subject'] as String,
        gradeOrForm: json['grade_or_form'] as String,
        curriculum: json['curriculum'] as String,
        schedule: json['schedule'] as String? ?? '',
        room: json['room'] as String? ?? '',
      );
}
