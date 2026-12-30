import {Button} from '@astryxdesign/core/Button';
import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import {StackItem} from '@astryxdesign/core/Stack';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {Loupe} from '@lucasmarkes/hairline/react';
import {Plus} from 'lucide-react';
import {type FormEvent, useState} from 'react';
import {Checklist} from '../components/Checklist';
import {EmptyPage} from '../components/EmptyPage';
import {useDialog} from '../components/FormDialog';
import {RecentGraph} from '../components/Graph';
import {PageFrame, PageSection} from '../components/PageFrame';
import {useConfirm} from '../components/useConfirm';
import {addLesson, newId, removeCourse, removeLesson, renameCourse, setLessonDone} from '../data/changes';
import {count, formatNumber, plural} from '../data/days';
import {doneCount, isFinished} from '../data/insights';
import {metric} from '../data/metrics';
import {change, useData} from '../data/store';
import type {Course} from '../data/types';
import {useToday} from '../data/useToday';
import {CourseDialog, RenameDialog} from '../dialogs/ChecklistDialogs';

export function Study() {
  const data = useData();
  const {courses} = data;
  const today = useToday();
  const adding = useDialog();
  const renaming = useDialog<Course>();
  const confirm = useConfirm();

  const lessons = courses.flatMap(course => course.lessons);
  const thisWeek = metric(data, 'lessons', 'week', today).points.at(-1)!.value ?? 0;
  const finished = courses.filter(course => isFinished(course.lessons)).length;
  const facts = [
    {value: formatNumber(thisWeek), label: `${plural(thisWeek, 'lesson')} this week`},
    {value: formatNumber(finished), label: `${plural(finished, 'course')} finished`},
  ];

  const shelf = (title: string, some: Course[]) =>
    some.length > 0 && (
      <PageSection title={title} aside={count(some.length, 'course')}>
        <VStack className="folders" gap={0}>
          {some.map((course, index) => (
            <Checklist
              key={course.id}
              name={course.name}
              noun="lesson"
              items={course.lessons}
              today={today}
              isOpenAtFirst={index === 0 && title === 'In progress'}
              onTick={(id, doneOn) => change(setLessonDone(course.id, id, doneOn))}
              onRemove={id => change(removeLesson(course.id, id))}
              onRename={() => renaming.open(course)}
              onDelete={() =>
                confirm.ask({
                  title: `Delete ${course.name}?`,
                  description: `Its ${count(course.lessons.length, 'lesson')} will be deleted too.`,
                  actionLabel: 'Delete course',
                  onConfirm: () => change(removeCourse(course.id)),
                })
              }>
              <AddLesson course={course} />
            </Checklist>
          ))}
        </VStack>
      </PageSection>
    );

  return (
    <>
      <PageFrame
        name="study"
        line={lessons.length ? `${formatNumber(doneCount(lessons))} of ${count(lessons.length, 'lesson')} done` : 'One lesson at a time'}
        facts={courses.length ? facts : []}
        actions={
          courses.length > 0 && (
            <Button label="Add course" size="lg" variant="cloud" icon={<Icon icon={Plus} />} onClick={() => adding.open()} />
          )
        }>
        {courses.length === 0 && (
          <EmptyPage
            figure={Loupe}
            title="No courses yet"
            description="Add a course, a subject or a textbook, then tick off its lessons as you finish them."
            actions={<Button label="Add a course" variant="primary" onClick={() => adding.open()} />}
          />
        )}
        {shelf('In progress', courses.filter(course => !isFinished(course.lessons)))}
        <RecentGraph measure="lessons" />
        {shelf('Finished', courses.filter(course => isFinished(course.lessons)))}
      </PageFrame>
      <CourseDialog isOpen={adding.isOpen} onClose={adding.close} />
      <RenameDialog
        isOpen={renaming.isOpen}
        onClose={renaming.close}
        area="study"
        title="Rename course"
        name={renaming.subject?.name ?? ''}
        onSave={name => change(renameCourse(renaming.subject!.id, name))}
      />
      {confirm.element}
    </>
  );
}

function AddLesson({course}: {course: Course}) {
  const [name, setName] = useState('');

  function add(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    change(addLesson(course.id, {id: newId(), name: name.trim(), doneOn: null}));
    setName('');
  }

  return (
    <HStack as="form" gap={2} maxWidth={480} onSubmit={add}>
      <StackItem size="fill">
        <TextInput
          label={`Add a lesson to ${course.name}`}
          isLabelHidden
          size="sm"
          width="100%"
          placeholder="Add a lesson"
          value={name}
          onChange={setName}
        />
      </StackItem>
      <Button size="sm" label="Add" type="submit" />
    </HStack>
  );
}
