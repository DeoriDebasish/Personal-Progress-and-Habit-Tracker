import {Field} from '@astryxdesign/core/Field';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToggleButton, ToggleButtonGroup} from '@astryxdesign/core/ToggleButton';
import {useId, useState} from 'react';
import {type DialogProps, Form, FormDialog, missing} from '../components/FormDialog';
import {newId, saveHabit} from '../data/changes';
import {change} from '../data/store';
import type {Habit, Weekday} from '../data/types';

export const weekdayNames: Record<Weekday, string> = {
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
  7: 'Sun',
};
const everyDay: Weekday[] = [1, 2, 3, 4, 5, 6, 7];

/** Adds a habit, or edits the one it is given. */
export function HabitDialog({isOpen, onClose, habit}: DialogProps & {habit?: Habit}) {
  return (
    <FormDialog area="habits" isOpen={isOpen} onClose={onClose}>
      <HabitForm habit={habit} onClose={onClose} />
    </FormDialog>
  );
}

function HabitForm({habit, onClose}: {habit?: Habit; onClose: () => void}) {
  const [name, setName] = useState(habit?.name ?? '');
  const [days, setDays] = useState(habit?.days ?? everyDay);
  const daysId = useId();

  return (
    <Form
      title={habit ? 'Edit habit' : 'Add habit'}
      saveLabel={habit ? 'Save' : 'Add habit'}
      isComplete={Boolean(name.trim() && days.length)}
      onSave={() => change(saveHabit({id: habit?.id ?? newId(), name: name.trim(), days}))}
      onClose={onClose}>
      {showMissing => (
        <>
          <TextInput
            label="What do you want to do?"
            placeholder="Read for 20 minutes"
            value={name}
            onChange={setName}
            hasAutoFocus
            status={missing(showMissing && !name.trim(), 'Give the habit a name')}
          />
          <Field
            label="On which days?"
            inputID={daysId}
            isGroupLabel
            status={missing(showMissing && !days.length, 'Pick at least one day')}>
            <ToggleButtonGroup
              id={daysId}
              label="On which days?"
              type="multiple"
              size="sm"
              value={days.map(String)}
              onChange={value => setDays(everyDay.filter(day => value?.includes(String(day))))}>
              {everyDay.map(day => (
                <ToggleButton key={day} value={String(day)} label={weekdayNames[day]} />
              ))}
            </ToggleButtonGroup>
          </Field>
        </>
      )}
    </Form>
  );
}
