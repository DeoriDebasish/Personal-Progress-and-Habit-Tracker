import {CheckboxListItem} from '@astryxdesign/core/CheckboxList';
import {Text} from '@astryxdesign/core/Text';
import type {ReactNode} from 'react';

interface TickRowProps {
  name: string;
  /** Under the name, such as the project a task is from. */
  note?: string;
  isDone: boolean;
  onTick: (isDone: boolean) => void;
  /** At the end of the row. */
  children?: ReactNode;
}

/** Something to tick off. A line is drawn through it once it is done. */
export function TickRow({name, note, isDone, onTick, children}: TickRowProps) {
  return (
    <CheckboxListItem
      label={
        <Text className="row-title struck" data-done={isDone || undefined} wordBreak="break-word">
          {name}
        </Text>
      }
      description={note && <Text type="supporting">{note}</Text>}
      isChecked={isDone}
      onCheck={onTick}
      endContent={children}
    />
  );
}

/** A short fact at the end of a row, such as a run of days. */
export function Meta({children, isLate}: {children: ReactNode; isLate?: boolean}) {
  return (
    <Text className="mono" data-late={isLate || undefined}>
      {children}
    </Text>
  );
}
