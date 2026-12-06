import 'package:flutter_test/flutter_test.dart';
import 'package:eduai/features/teacher/teacher_classroom.dart';

void main() {
  test('parses a classroom row returned by Supabase', () {
    final classroom = TeacherClassroom.fromJson({
      'id': 'class-1',
      'name': 'Form 2 Blue',
      'subject': 'Mathematics',
      'grade_or_form': 'Form 2',
      'curriculum': 'KCSE',
      'schedule': 'Mon 9:00',
      'room': 'Room 4',
    });

    expect(classroom.id, 'class-1');
    expect(classroom.name, 'Form 2 Blue');
    expect(classroom.subject, 'Mathematics');
    expect(classroom.gradeOrForm, 'Form 2');
    expect(classroom.curriculum, 'KCSE');
    expect(classroom.schedule, 'Mon 9:00');
    expect(classroom.room, 'Room 4');
  });
}
