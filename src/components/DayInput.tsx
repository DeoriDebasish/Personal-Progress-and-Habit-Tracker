import {DateInput, type DateInputProps} from '@astryxdesign/core/DateInput';
import type {Day} from '../data/types';

type IsoDay = NonNullable<DateInputProps['value']>;

interface DayInputProps extends Omit<DateInputProps, 'value' | 'max' | 'onChange'> {
  value?: Day;
  max?: Day;
  onChange: (day?: Day) => void;
}

/** Astryx's date field, set up for the days this app stores. */
export function DayInput({value, max, ...props}: DayInputProps) {
  return <DateInput weekStartsOn="mon" value={value as IsoDay | undefined} max={max as IsoDay | undefined} {...props} />;
}
