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
  String _teacherName = 'Teacher';
  String _schoolName = 'Your classroom workspace';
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
          .select('role, full_name, institution')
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
        _teacherName =
            profile?['full_name']?.toString().trim().isNotEmpty == true
                ? profile!['full_name'].toString().trim()
                : 'Teacher';
        _schoolName =
            profile?['institution']?.toString().trim().isNotEmpty == true
                ? profile!['institution'].toString().trim()
                : 'Your classroom workspace';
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
                  child: LayoutBuilder(
                    builder: (context, constraints) {
                      final contentWidth = constraints.maxWidth - 40;
                      final wide = contentWidth >= 1000;
                      return ListView(
                        padding: const EdgeInsets.all(20),
                        children: [
                          Text('Welcome back,',
                              style: Theme.of(context).textTheme.bodyMedium),
                          const SizedBox(height: 2),
                          Text('$_teacherName 👋',
                              style: Theme.of(context)
                                  .textTheme
                                  .headlineMedium
                                  ?.copyWith(fontWeight: FontWeight.w700)),
                          const SizedBox(height: 4),
                          Text('$_schoolName · Here’s your teaching overview.',
                              style: Theme.of(context).textTheme.bodyMedium),
                          if (_error != null) ...[
                            const SizedBox(height: 12),
                            Card(
                              color:
                                  Theme.of(context).colorScheme.errorContainer,
                              child: Padding(
                                padding: const EdgeInsets.all(12),
                                child: Text(_error!),
                              ),
                            ),
                          ],
                          const SizedBox(height: 20),
                          Wrap(
                            spacing: 12,
                            runSpacing: 12,
                            children: [
                              _metric(
                                  context,
                                  contentWidth,
                                  'Assigned classes',
                                  '${_classrooms.length}',
                                  Icons.groups_2_outlined,
                                  const Color(0xFF7047EB)),
                              _metric(
                                  context,
                                  contentWidth,
                                  'Total students',
                                  '—',
                                  Icons.group_outlined,
                                  const Color(0xFF16A66A)),
                              _metric(
                                  context,
                                  contentWidth,
                                  'Upcoming lessons',
                                  '—',
                                  Icons.calendar_month_outlined,
                                  const Color(0xFF2878E8)),
                              _metric(
                                  context,
                                  contentWidth,
                                  'Pending assignments',
                                  '—',
                                  Icons.assignment_outlined,
                                  const Color(0xFFE9833F)),
                            ],
                          ),
                          const SizedBox(height: 16),
                          if (wide)
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Expanded(
                                  flex: 3,
                                  child: Column(
                                    children: [
                                      _performanceCard(context),
                                      const SizedBox(height: 14),
                                      _classroomCard(context),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: 14),
                                Expanded(
                                  flex: 2,
                                  child: Column(
                                    children: [
                                      _todoCard(context),
                                      const SizedBox(height: 14),
                                      _assistantCard(context),
                                    ],
                                  ),
                                ),
                              ],
                            )
                          else ...[
                            _performanceCard(context),
                            const SizedBox(height: 14),
                            _classroomCard(context),
                            const SizedBox(height: 14),
                            _todoCard(context),
                            const SizedBox(height: 14),
                            _assistantCard(context),
                          ],
                        ],
                      );
                    },
                  ),
                ),
    );
  }

  Widget _metric(BuildContext context, double maxWidth, String label,
      String value, IconData icon, Color accent) {
    final columns = maxWidth >= 1100
        ? 4
        : maxWidth >= 620
            ? 2
            : 1;
    final width = (maxWidth - (columns - 1) * 12) / columns;
    return SizedBox(
      width: width,
      child: Card(
        elevation: 0,
        color: Theme.of(context).colorScheme.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(
              color: Theme.of(context).dividerColor.withValues(alpha: .16)),
        ),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              CircleAvatar(
                radius: 25,
                backgroundColor: accent.withValues(alpha: .12),
                foregroundColor: accent,
                child: Icon(icon),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(label, style: Theme.of(context).textTheme.bodySmall),
                    const SizedBox(height: 4),
                    Text(value,
                        style: Theme.of(context)
                            .textTheme
                            .headlineSmall
                            ?.copyWith(fontWeight: FontWeight.w700)),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _sectionCard(BuildContext context, String title, Widget child,
          {Widget? trailing}) =>
      Card(
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(
              color: Theme.of(context).dividerColor.withValues(alpha: .16)),
        ),
        child: Padding(
          padding: const EdgeInsets.all(18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(children: [
                Expanded(
                    child: Text(title,
                        style: Theme.of(context)
                            .textTheme
                            .titleMedium
                            ?.copyWith(fontWeight: FontWeight.w700))),
                if (trailing != null) trailing,
              ]),
              const SizedBox(height: 14),
              child,
            ],
          ),
        ),
      );

  Widget _performanceCard(BuildContext context) => _sectionCard(
        context,
        'Class performance overview',
        SizedBox(
          height: 150,
          child: Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(Icons.insights_outlined,
                    size: 32, color: Theme.of(context).colorScheme.primary),
                const SizedBox(height: 8),
                const Text('Performance trends will appear here'),
                const SizedBox(height: 4),
                Text('Add assessments to start tracking class progress.',
                    style: Theme.of(context).textTheme.bodySmall,
                    textAlign: TextAlign.center),
              ],
            ),
          ),
        ),
      );

  Widget _classroomCard(BuildContext context) => _sectionCard(
        context,
        'My classrooms',
        Column(
          children: [
            if (_classrooms.isEmpty)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 12),
                child: Text(
                    'Create a classroom to start organizing your teaching.'),
              )
            else
              ..._classrooms.map((classroom) => ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: CircleAvatar(
                      backgroundColor:
                          Theme.of(context).colorScheme.primaryContainer,
                      child: const Icon(Icons.menu_book_outlined),
                    ),
                    title: Text(classroom.name),
                    subtitle: Text(
                        '${classroom.gradeOrForm} · ${classroom.subject} · ${classroom.curriculum}'),
                    trailing: classroom.schedule.isEmpty
                        ? null
                        : Text(classroom.schedule,
                            style: Theme.of(context).textTheme.bodySmall),
                  )),
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                onPressed: _createClassroom,
                icon: const Icon(Icons.add),
                label: const Text('Add classroom'),
              ),
            ),
          ],
        ),
      );

  Widget _todoCard(BuildContext context) => _sectionCard(
        context,
        'Getting started',
        Column(
          children: [
            _todoRow(context, 'Create your first classroom',
                done: _classrooms.isNotEmpty),
            const Divider(height: 18),
            _todoRow(context, 'Add your class schedule',
                done: _classrooms.any((c) => c.schedule.isNotEmpty)),
            const Divider(height: 18),
            _todoRow(context, 'Set up assignments',
                done: false, upcoming: true),
          ],
        ),
      );

  Widget _todoRow(BuildContext context, String label,
          {required bool done, bool upcoming = false}) =>
      Row(
        children: [
          Icon(
            done ? Icons.check_circle : Icons.radio_button_unchecked,
            color: done ? const Color(0xFF16A66A) : Theme.of(context).hintColor,
            size: 19,
          ),
          const SizedBox(width: 10),
          Expanded(child: Text(label)),
          if (upcoming)
            Text('Coming next', style: Theme.of(context).textTheme.labelSmall),
        ],
      );

  Widget _assistantCard(BuildContext context) => Container(
        width: double.infinity,
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(20),
          gradient: const LinearGradient(
            colors: [Color(0xFF5648C8), Color(0xFF7C58D6)],
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
        ),
        child: const Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(Icons.auto_awesome, color: Colors.white),
            SizedBox(height: 10),
            Text('AI Teaching Assistant',
                style: TextStyle(
                    color: Colors.white,
                    fontSize: 17,
                    fontWeight: FontWeight.w700)),
            SizedBox(height: 6),
            Text('Lesson plans and teaching materials are coming soon.',
                style: TextStyle(color: Colors.white70)),
          ],
        ),
      );
}
