import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/providers.dart';
import 'teacher_classroom.dart';

class TeacherPortalScreen extends ConsumerStatefulWidget {
  const TeacherPortalScreen({super.key});

  @override
  ConsumerState<TeacherPortalScreen> createState() =>
      _TeacherPortalScreenState();
}

class _TeacherPortalScreenState extends ConsumerState<TeacherPortalScreen> {
  bool _loading = true;
  bool _authorized = false;
  String? _error;
  List<TeacherClassroom> _classrooms = const [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final client = ref.read(supabaseProvider);
    final user = client.auth.currentUser;
    if (user == null) {
      if (mounted) context.go('/login');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final profile = await client
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .maybeSingle();
      if (!mounted) return;
      final role = profile?['role']?.toString().toLowerCase();
      if (role != 'teacher' && role != 'educator') {
        setState(() {
          _authorized = false;
          _loading = false;
        });
        return;
      }
      final rows = await client
          .from('teacher_classrooms')
          .select()
          .order('created_at', ascending: false);
      if (!mounted) return;
      setState(() {
        _authorized = true;
        _classrooms = rows
            .map((row) => TeacherClassroom.fromJson(row))
            .toList(growable: false);
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'We could not load your teaching workspace. Please try again.';
        _loading = false;
      });
    }
  }

  Future<void> _createClassroom() async {
    final formKey = GlobalKey<FormState>();
    final name = TextEditingController();
    final subject = TextEditingController();
    final grade = TextEditingController();
    final schedule = TextEditingController();
    final room = TextEditingController();
    var curriculum = 'CBC';
    final input = await showDialog<Map<String, String>>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, refreshDialog) => AlertDialog(
          title: const Text('Create classroom'),
          content: Form(
            key: formKey,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  _field(name, 'Class name'),
                  _field(subject, 'Subject'),
                  _field(grade, 'Grade or form'),
                  DropdownButtonFormField<String>(
                    initialValue: curriculum,
                    decoration: const InputDecoration(labelText: 'Curriculum'),
                    items: const [
                      DropdownMenuItem(value: 'CBC', child: Text('CBC')),
                      DropdownMenuItem(value: 'KCSE', child: Text('KCSE')),
                    ],
                    onChanged: (value) => refreshDialog(
                      () => curriculum = value ?? 'CBC',
                    ),
                  ),
                  _field(schedule, 'Schedule (optional)', required: false),
                  _field(room, 'Room (optional)', required: false),
                ],
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialogContext),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () {
                if (!formKey.currentState!.validate()) return;
                Navigator.pop(dialogContext, {
                  'name': name.text.trim(),
                  'subject': subject.text.trim(),
                  'grade_or_form': grade.text.trim(),
                  'curriculum': curriculum,
                  'schedule': schedule.text.trim(),
                  'room': room.text.trim(),
                });
              },
              child: const Text('Create'),
            ),
          ],
        ),
      ),
    );
    name.dispose();
    subject.dispose();
    grade.dispose();
    schedule.dispose();
    room.dispose();
    if (input == null || !mounted) return;
    try {
      await ref.read(supabaseProvider).from('teacher_classrooms').insert(input);
      await _load();
    } catch (_) {
      if (!mounted) return;
      setState(
          () => _error = 'Classroom could not be saved. Please try again.');
    }
  }

  Widget _field(
    TextEditingController controller,
    String label, {
    bool required = true,
  }) =>
      Padding(
        padding: const EdgeInsets.only(top: 8),
        child: TextFormField(
          controller: controller,
          decoration: InputDecoration(labelText: label),
          validator: required
              ? (value) =>
                  value == null || value.trim().isEmpty ? 'Enter $label' : null
              : null,
        ),
      );

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('EduAI for Teachers'),
        leading: IconButton(
          tooltip: 'Back to library',
          onPressed: () => context.go('/library'),
          icon: const Icon(Icons.arrow_back),
        ),
        actions: [
          IconButton(
            tooltip: 'Refresh',
            onPressed: _loading ? null : _load,
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : !_authorized
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.school_outlined, size: 44),
                        const SizedBox(height: 12),
                        Text(
                          'Teacher access is not enabled for this account.',
                          textAlign: TextAlign.center,
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                        const SizedBox(height: 8),
                        const Text('Ask your school administrator for access.'),
                      ],
                    ),
                  ),
                )
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      Text(
                        'Empowering teachers with AI-assisted teaching, classroom management, student performance intelligence and curriculum resources.',
                        style: Theme.of(context).textTheme.bodyLarge,
                      ),
                      const SizedBox(height: 16),
                      if (_error != null)
                        Card(
                          color: Theme.of(context).colorScheme.errorContainer,
                          child: Padding(
                            padding: const EdgeInsets.all(12),
                            child: Text(_error!),
                          ),
                        ),
                      Wrap(
                        spacing: 10,
                        runSpacing: 10,
                        children: [
                          _summary(context, 'Assigned classes',
                              '${_classrooms.length}'),
                          _summary(context, 'Students', '—'),
                          _summary(context, 'Pending work', '—'),
                        ],
                      ),
                      const SizedBox(height: 20),
                      Row(
                        children: [
                          Expanded(
                            child: Text('My Classrooms',
                                style: Theme.of(context).textTheme.titleLarge),
                          ),
                          FilledButton.icon(
                            onPressed: _createClassroom,
                            icon: const Icon(Icons.add),
                            label: const Text('Add class'),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      if (_classrooms.isEmpty)
                        const Card(
                          child: Padding(
                            padding: EdgeInsets.all(18),
                            child: Text(
                              'No classrooms yet. Add a class to start organizing lessons and students.',
                            ),
                          ),
                        )
                      else
                        ..._classrooms.map(
                          (classroom) => Card(
                            child: ListTile(
                              leading: const CircleAvatar(
                                child: Icon(Icons.class_outlined),
                              ),
                              title: Text(classroom.name),
                              subtitle: Text(
                                '${classroom.subject} · ${classroom.gradeOrForm} · ${classroom.curriculum}'
                                '${classroom.room.isEmpty ? '' : ' · ${classroom.room}'}',
                              ),
                              trailing: classroom.schedule.isEmpty
                                  ? null
                                  : Text(classroom.schedule),
                            ),
                          ),
                        ),
                      const SizedBox(height: 20),
                      Text('Teaching tools',
                          style: Theme.of(context).textTheme.titleLarge),
                      const SizedBox(height: 8),
                      const Card(
                        child: Column(
                          children: [
                            ListTile(
                              leading: Icon(Icons.auto_awesome_outlined),
                              title: Text('AI Teaching Assistant'),
                              subtitle: Text(
                                  'Lesson plans, explanations and revision materials'),
                              trailing: Icon(Icons.lock_clock_outlined),
                            ),
                            Divider(height: 1),
                            ListTile(
                              leading: Icon(Icons.assignment_outlined),
                              title: Text('Assignments & Assessments'),
                              subtitle:
                                  Text('Assignment workflows are coming next'),
                              trailing: Icon(Icons.lock_clock_outlined),
                            ),
                            Divider(height: 1),
                            ListTile(
                              leading: Icon(Icons.insights_outlined),
                              title: Text('Student Intelligence'),
                              subtitle:
                                  Text('Progress insights are coming next'),
                              trailing: Icon(Icons.lock_clock_outlined),
                            ),
                            Divider(height: 1),
                            ListTile(
                              leading: Icon(Icons.menu_book_outlined),
                              title: Text('Resources & Communication'),
                              subtitle: Text(
                                  'Curriculum sharing and announcements are coming next'),
                              trailing: Icon(Icons.lock_clock_outlined),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
    );
  }

  Widget _summary(BuildContext context, String label, String value) => SizedBox(
        width: 160,
        child: Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(value, style: Theme.of(context).textTheme.headlineSmall),
                const SizedBox(height: 4),
                Text(label, style: Theme.of(context).textTheme.bodySmall),
              ],
            ),
          ),
        ),
      );
}
