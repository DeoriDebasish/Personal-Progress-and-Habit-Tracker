import {NumberInput} from '@astryxdesign/core/NumberInput';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useState} from 'react';
import {DayInput} from '../components/DayInput';
import {type DialogProps, Form, FormDialog, missing} from '../components/FormDialog';
import {Ruler} from '../components/Ruler';
import {newId, saveSteps, saveWeight, saveWorkout} from '../data/changes';
import {change, useData} from '../data/store';
import type {Day, Workout} from '../data/types';
import {useToday} from '../data/useToday';

function DayField({value, onChange}: {value: Day; onChange: (day: Day) => void}) {
  const today = useToday();
  return <DayInput label="Date" value={value} max={today} onChange={day => onChange(day ?? today)} />;
}

/** Logs a workout, or edits the one it is given. */
export function WorkoutDialog({isOpen, onClose, workout}: DialogProps & {workout?: Workout}) {
  return (
    <FormDialog area="fitness" isOpen={isOpen} onClose={onClose}>
      <WorkoutForm workout={workout} onClose={onClose} />
    </FormDialog>
  );
}

function WorkoutForm({workout, onClose}: {workout?: Workout; onClose: () => void}) {
  const today = useToday();
  const [type, setType] = useState(workout?.type ?? '');
  const [minutes, setMinutes] = useState<number | null>(workout?.minutes ?? null);
  const [date, setDate] = useState(workout?.date ?? today);
  const [note, setNote] = useState(workout?.note ?? '');

  return (
    <Form
      title={workout ? 'Edit workout' : 'Log workout'}
      saveLabel={workout ? 'Save' : 'Log workout'}
      isComplete={Boolean(type.trim() && minutes)}
      isLog={!workout}
      onSave={() =>
        change(
          saveWorkout({id: workout?.id ?? newId(), date, type: type.trim(), minutes: minutes!, note: note.trim()}),
        )
      }
      onClose={onClose}>
      {showMissing => (
        <>
          <TextInput
            label="What did you do?"
            placeholder="Running"
            value={type}
            onChange={setType}
            hasAutoFocus
            status={missing(showMissing && !type.trim(), 'Say what you did')}
          />
          <NumberInput
            label="How long?"
            units="min"
            value={minutes}
            onChange={setMinutes}
            min={1}
            max={1440}
            isIntegerOnly
            isWheelEnabled={false}
            status={missing(showMissing && !minutes, 'Enter the minutes')}
          />
          <Ruler isDecoration label="Minutes" value={minutes ?? 30} min={1} max={1440} onChange={setMinutes} />
          <DayField value={date} onChange={setDate} />
          <TextInput label="Note" isOptional value={note} onChange={setNote} />
        </>
      )}
    </Form>
  );
}

export function WeightDialog({isOpen, onClose}: DialogProps) {
  return (
    <FormDialog area="fitness" isOpen={isOpen} onClose={onClose}>
      <WeightForm onClose={onClose} />
    </FormDialog>
  );
}

function WeightForm({onClose}: {onClose: () => void}) {
  const {weights} = useData();
  const [kg, setKg] = useState<number | null>(null);
  const [date, setDate] = useState(useToday());
  const isReplacing = weights.some(entry => entry.date === date);
  /** Where the tape measure starts. */
  const usual = weights.at(-1)?.kg ?? 70;

  return (
    <Form
      title="Log weight"
      saveLabel="Log weight"
      isComplete={Boolean(kg)}
      isLog
      onSave={() => change(saveWeight({date, kg: kg!}))}
      onClose={onClose}>
      {showMissing => (
        <>
          <NumberInput
            label="Weight"
            description={isReplacing ? 'This replaces the weight you logged for that day.' : undefined}
            units="kg"
            value={kg}
            onChange={value => setKg(Math.round(value * 10) / 10)}
            min={1}
            max={500}
            step={0.1}
            hasAutoFocus
            isWheelEnabled={false}
            status={missing(showMissing && !kg, 'Enter your weight')}
          />
          <Ruler isDecoration label="Weight" value={kg ?? usual} min={1} max={500} step={0.1} onChange={setKg} />
          <DayField value={date} onChange={setDate} />
        </>
      )}
    </Form>
  );
}

export function StepsDialog({isOpen, onClose}: DialogProps) {
  return (
    <FormDialog area="fitness" isOpen={isOpen} onClose={onClose}>
      <StepsForm onClose={onClose} />
    </FormDialog>
  );
}

function StepsForm({onClose}: {onClose: () => void}) {
  const {steps} = useData();
  const [total, setTotal] = useState<number | null>(null);
  const [date, setDate] = useState(useToday());
  const isReplacing = steps.some(entry => entry.date === date);

  return (
    <Form
      title="Log steps"
      saveLabel="Log steps"
      isComplete={Boolean(total)}
      isLog
      onSave={() => change(saveSteps({date, count: total!}))}
      onClose={onClose}>
      {showMissing => (
        <>
          <NumberInput
            label="Steps that day"
            description={isReplacing ? 'This replaces the steps you logged for that day.' : undefined}
            value={total}
            onChange={setTotal}
            min={1}
            max={200_000}
            isIntegerOnly
            hasAutoFocus
            isWheelEnabled={false}
            status={missing(showMissing && !total, 'Enter your steps')}
          />
          <Ruler isDecoration label="Steps" value={total ?? 8000} min={0} max={200_000} step={100} onChange={setTotal} />
          <DayField value={date} onChange={setDate} />
        </>
      )}
    </Form>
  );
}
