import {Button} from '@astryxdesign/core/Button';
import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import {StackItem} from '@astryxdesign/core/Stack';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';
import {Rebuild} from '@lucasmarkes/hairline/react';
import {Plus} from 'lucide-react';
import {type FormEvent, useState} from 'react';
import {Checklist} from '../components/Checklist';
import {DayInput} from '../components/DayInput';
import {EmptyPage} from '../components/EmptyPage';
import {useDialog} from '../components/FormDialog';
import {RecentGraph} from '../components/Graph';
import {PageFrame, PageSection} from '../components/PageFrame';
import {useConfirm} from '../components/useConfirm';
import {addTask, newId, removeProject, removeTask, renameProject, setTaskDone} from '../data/changes';
import {count, formatNumber, plural} from '../data/days';
import {doneCount, isFinished} from '../data/insights';
import {metric} from '../data/metrics';
import {change, useData} from '../data/store';
import type {Day, Project} from '../data/types';
import {useToday} from '../data/useToday';
import {ProjectDialog, RenameDialog} from '../dialogs/ChecklistDialogs';

export function Projects() {
  const data = useData();
  const {projects} = data;
  const today = useToday();
  const adding = useDialog();
  const renaming = useDialog<Project>();
  const confirm = useConfirm();

  const tasks = projects.flatMap(project => project.tasks);
  const open = tasks.length - doneCount(tasks);
  const finished = projects.filter(project => isFinished(project.tasks)).length;
  const facts = [
    {value: formatNumber(metric(data, 'tasks', 'week', today).points.at(-1)!.value ?? 0), label: 'done this week'},
    {value: formatNumber(finished), label: `${plural(finished, 'project')} finished`},
  ];

  const shelf = (title: string, some: Project[]) =>
    some.length > 0 && (
      <PageSection title={title} aside={count(some.length, 'project')}>
        <VStack className="folders" gap={0}>
          {some.map((project, index) => (
            <Checklist
              key={project.id}
              name={project.name}
              noun="task"
              items={project.tasks}
              today={today}
              isOpenAtFirst={index === 0 && title === 'In progress'}
              onTick={(id, doneOn) => change(setTaskDone(project.id, id, doneOn))}
              onRemove={id => change(removeTask(project.id, id))}
              onRename={() => renaming.open(project)}
              onDelete={() =>
                confirm.ask({
                  title: `Delete ${project.name}?`,
                  description: project.tasks.length
                    ? `Its ${count(project.tasks.length, 'task')} will be deleted too.`
                    : 'It has no tasks yet.',
                  actionLabel: 'Delete project',
                  onConfirm: () => change(removeProject(project.id)),
                })
              }>
              <AddTask project={project} />
            </Checklist>
          ))}
        </VStack>
      </PageSection>
    );

  return (
    <>
      <PageFrame
        name="projects"
        line={!tasks.length ? 'Something big in small steps' : open ? `${count(open, 'task')} to go` : 'Every task is done'}
        facts={projects.length ? facts : []}
        actions={
          projects.length > 0 && (
            <Button label="Add project" size="lg" variant="cloud" icon={<Icon icon={Plus} />} onClick={() => adding.open()} />
          )
        }>
        {projects.length === 0 && (
          <EmptyPage
            figure={Rebuild}
            title="No projects yet"
            description="Split something big into small tasks, then tick them off one by one."
            actions={<Button label="Add a project" variant="primary" onClick={() => adding.open()} />}
          />
        )}
        {shelf('In progress', projects.filter(project => !isFinished(project.tasks)))}
        <RecentGraph measure="tasks" />
        {shelf('Finished', projects.filter(project => isFinished(project.tasks)))}
      </PageFrame>
      <ProjectDialog isOpen={adding.isOpen} onClose={adding.close} />
      <RenameDialog
        isOpen={renaming.isOpen}
        onClose={renaming.close}
        area="projects"
        title="Rename project"
        name={renaming.subject?.name ?? ''}
        onSave={name => change(renameProject(renaming.subject!.id, name))}
      />
      {confirm.element}
    </>
  );
}

function AddTask({project}: {project: Project}) {
  const [name, setName] = useState('');
  const [due, setDue] = useState<Day>();

  function add(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    change(addTask(project.id, {id: newId(), name: name.trim(), due: due ?? null, doneOn: null}));
    setName('');
    setDue(undefined);
  }

  return (
    <HStack as="form" gap={2} maxWidth={640} wrap="wrap" onSubmit={add}>
      <StackItem size="fill" style={{minInlineSize: 'min(100%, 12rem)'}}>
        <TextInput
          label={`Add a task to ${project.name}`}
          isLabelHidden
          size="sm"
          width="100%"
          placeholder="Add a task"
          value={name}
          onChange={setName}
        />
      </StackItem>
      <DayInput
        label="Due date"
        isLabelHidden
        size="sm"
        width={184}
        placeholder="Due date"
        format="date"
        hasClear
        value={due}
        onChange={setDue}
      />
      <Button size="sm" label="Add" type="submit" />
    </HStack>
  );
}
