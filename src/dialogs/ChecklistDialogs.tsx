import {NumberInput} from '@astryxdesign/core/NumberInput';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useState} from 'react';
import type {Area} from '../data/insights';
import {type DialogProps, Form, FormDialog, missing} from '../components/FormDialog';
import {addCourse, addProject, newId} from '../data/changes';
import {change} from '../data/store';

const lines = (text: string): string[] =>
  text
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean);

export function CourseDialog({isOpen, onClose}: DialogProps) {
  return (
    <FormDialog area="study" isOpen={isOpen} onClose={onClose}>
      <CourseForm onClose={onClose} />
    </FormDialog>
  );
}

function CourseForm({onClose}: {onClose: () => void}) {
  const [name, setName] = useState('');
  const [way, setWay] = useState('number');
  const [total, setTotal] = useState<number | null>(null);
  const [text, setText] = useState('');

  const lessons = way === 'names' ? lines(text) : Array.from({length: total ?? 0}, (_, index) => `Lesson ${index + 1}`);

  return (
    <Form
      title="Add course"
      saveLabel="Add course"
      isComplete={Boolean(name.trim() && lessons.length)}
      onSave={() =>
        change(
          addCourse({
            id: newId(),
            name: name.trim(),
            lessons: lessons.map(lesson => ({id: newId(), name: lesson, doneOn: null})),
          }),
        )
      }
      onClose={onClose}>
      {showMissing => (
        <>
          <TextInput
            label="What are you studying?"
            placeholder="Spanish for beginners"
            value={name}
            onChange={setName}
            hasAutoFocus
            status={missing(showMissing && !name.trim(), 'Give the course a name')}
          />
          <SegmentedControl label="How to add lessons" value={way} onChange={setWay} layout="fill">
            <SegmentedControlItem value="number" label="Number them for me" />
            <SegmentedControlItem value="names" label="Type the names" />
          </SegmentedControl>
          {way === 'number' ? (
            <NumberInput
              label="How many lessons or chapters?"
              value={total}
              onChange={setTotal}
              min={1}
              max={500}
              isIntegerOnly
              isWheelEnabled={false}
              status={missing(showMissing && !total, 'Enter how many there are')}
            />
          ) : (
            <TextArea
              label="Lessons or chapters"
              description="One on each line"
              rows={6}
              value={text}
              onChange={setText}
              status={missing(showMissing && !lessons.length, 'Type at least one')}
            />
          )}
        </>
      )}
    </Form>
  );
}

export function ProjectDialog({isOpen, onClose}: DialogProps) {
  return (
    <FormDialog area="projects" isOpen={isOpen} onClose={onClose}>
      <ProjectForm onClose={onClose} />
    </FormDialog>
  );
}

function ProjectForm({onClose}: {onClose: () => void}) {
  const [name, setName] = useState('');
  const [text, setText] = useState('');

  return (
    <Form
      title="Add project"
      saveLabel="Add project"
      isComplete={Boolean(name.trim())}
      onSave={() =>
        change(
          addProject({
            id: newId(),
            name: name.trim(),
            tasks: lines(text).map(task => ({id: newId(), name: task, due: null, doneOn: null})),
          }),
        )
      }
      onClose={onClose}>
      {showMissing => (
        <>
          <TextInput
            label="What are you working on?"
            placeholder="Repaint the bedroom"
            value={name}
            onChange={setName}
            hasAutoFocus
            status={missing(showMissing && !name.trim(), 'Give the project a name')}
          />
          <TextArea
            label="First tasks"
            description="One on each line. You can add more later, with due dates."
            isOptional
            rows={5}
            value={text}
            onChange={setText}
          />
        </>
      )}
    </Form>
  );
}

interface RenameDialogProps extends DialogProps {
  area: Area;
  title: string;
  name: string;
  onSave: (name: string) => void;
}

export function RenameDialog({area, isOpen, onClose, ...form}: RenameDialogProps) {
  return (
    <FormDialog area={area} isOpen={isOpen} onClose={onClose}>
      <RenameForm {...form} onClose={onClose} />
    </FormDialog>
  );
}

function RenameForm({title, name: oldName, onSave, onClose}: Omit<RenameDialogProps, 'isOpen' | 'area'>) {
  const [name, setName] = useState(oldName);
  return (
    <Form
      title={title}
      saveLabel="Save"
      isComplete={Boolean(name.trim())}
      onSave={() => onSave(name.trim())}
      onClose={onClose}>
      {showMissing => (
        <TextInput
          label="Name"
          value={name}
          onChange={setName}
          hasAutoFocus
          status={missing(showMissing && !name.trim(), 'Enter a name')}
        />
      )}
    </Form>
  );
}
