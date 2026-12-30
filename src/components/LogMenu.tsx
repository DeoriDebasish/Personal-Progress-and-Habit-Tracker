import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {Icon} from '@astryxdesign/core/Icon';
import {Plus} from 'lucide-react';
import type {SVGProps} from 'react';
import {colorOf} from '../areas';
import type {Area} from '../data/insights';
import {BookDialog} from '../dialogs/BookDialog';
import {CourseDialog, ProjectDialog} from '../dialogs/ChecklistDialogs';
import {StepsDialog, WeightDialog, WorkoutDialog} from '../dialogs/FitnessDialogs';
import {HabitDialog} from '../dialogs/HabitDialog';
import {useDialog} from './FormDialog';

const dialogs = {
  workout: WorkoutDialog,
  weight: WeightDialog,
  steps: StepsDialog,
  habit: HabitDialog,
  course: CourseDialog,
  project: ProjectDialog,
  book: BookDialog,
};
type Kind = keyof typeof dialogs;

/** A dot in the color of the area something belongs to. */
const dot = (area: Area) => (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" {...props}>
    <circle cx="12" cy="12" r="7" fill={colorOf(area)} />
  </svg>
);
const dots = {
  workout: dot('fitness'),
  weight: dot('fitness'),
  steps: dot('fitness'),
  habit: dot('habits'),
  course: dot('study'),
  project: dot('projects'),
  book: dot('books'),
} satisfies Record<Kind, unknown>;

/** Logs or adds anything, from any page. */
export function LogMenu({label = 'Log', variant = 'primary'}: {label?: string; variant?: 'primary' | 'cloud'}) {
  const dialog = useDialog<Kind>();
  const Open = dialogs[dialog.subject ?? 'workout'];
  const row = (kind: Kind, name: string) => ({label: name, icon: dots[kind], onClick: () => dialog.open(kind)});

  return (
    <>
      <DropdownMenu
        button={{label, variant, size: variant === 'cloud' ? 'lg' : 'md', endContent: <Icon icon={Plus} />}}
        hasChevron={false}
        alignment={variant === 'cloud' ? 'start' : 'end'}
        menuWidth={232}
        menuMaxHeight={480}
        items={[
          {type: 'section', title: 'Log', items: [row('workout', 'A workout'), row('weight', 'My weight'), row('steps', 'My steps')]},
          {
            type: 'section',
            title: 'Start something new',
            items: [row('habit', 'A habit'), row('course', 'A course'), row('project', 'A project'), row('book', 'A book')],
          },
        ]}
      />
      <Open isOpen={dialog.isOpen} onClose={dialog.close} />
    </>
  );
}
