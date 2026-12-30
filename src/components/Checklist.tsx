import {Button} from '@astryxdesign/core/Button';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {List, ListItem} from '@astryxdesign/core/List';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {StackItem} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {Trash2} from 'lucide-react';
import {type ReactNode, useState} from 'react';
import {count, daysBetween, formatDay, formatNumber, relativeDay} from '../data/days';
import {doneCount, finishedOn} from '../data/insights';
import type {Day} from '../data/types';
import {ItemTicks} from './ItemTicks';
import {Meta, TickRow} from './TickRow';

interface Item {
  id: string;
  name: string;
  doneOn: Day | null;
  due?: Day | null;
}

interface ChecklistProps {
  name: string;
  /** What one item is called, such as "lesson". */
  noun: string;
  items: Item[];
  today: Day;
  isOpenAtFirst: boolean;
  onTick: (id: string, doneOn: Day | null) => void;
  onRemove: (id: string) => void;
  onRename: () => void;
  onDelete: () => void;
  /** The field for adding one more item. */
  children: ReactNode;
}

/** "today" inside a sentence. A date such as "Thu, Oct 15" stays as it is. */
const inSentence = (day: string): string => (/^(Today|Yesterday)$/.test(day) ? day.toLowerCase() : day);

/** A course with its lessons, or a project with its tasks. */
export function Checklist({name, noun, items, today, isOpenAtFirst, children, ...on}: ChecklistProps) {
  const [showsEarlier, setShowsEarlier] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);

  // Whatever was finished before today is tucked away, so the next thing to do is on top.
  const isEarlier = (item: Item) => item.doneOn !== null && item.doneOn < today;
  const earlier = items.filter(isEarlier).length;
  const shown = showsEarlier || isRemoving ? items : items.filter(item => !isEarlier(item));
  const finished = finishedOn(items);

  return (
    <HStack className="folder" gap={2} vAlign="start">
      <StackItem size="fill">
        <Collapsible
          defaultIsOpen={isOpenAtFirst}
          chevronPosition="start"
          trigger={
            <VStack gap={4} paddingBlock={2}>
              <HStack gap={4} hAlign="between" vAlign="center" wrap="wrap">
                <Heading level={3}>{name}</Heading>
                <Meta>
                  {finished
                    ? `Finished ${inSentence(relativeDay(finished, today))}`
                    : `${formatNumber(doneCount(items))} of ${count(items.length, noun)}`}
                </Meta>
              </HStack>
              {items.length > 0 && <ItemTicks items={items} />}
            </VStack>
          }>
          <VStack className="folder-body" gap={4}>
            {earlier > 0 && !isRemoving && (
              <HStack>
                <Button
                  size="sm"
                  label={`${showsEarlier ? 'Hide' : 'Show'} ${count(earlier, `finished ${noun}`)}`}
                  onClick={() => setShowsEarlier(!showsEarlier)}
                />
              </HStack>
            )}
            {shown.length > 0 && (
              <List className="rows">
                {shown.map(item =>
                  isRemoving ? (
                    <ListItem
                      key={item.id}
                      label={
                        <Text className="row-title" wordBreak="break-word">
                          {item.name}
                        </Text>
                      }
                      endContent={
                        <IconButton
                          size="sm"
                          variant="ghost"
                          label={`Remove ${item.name}`}
                          icon={<Icon icon={Trash2} />}
                          onClick={() => on.onRemove(item.id)}
                        />
                      }
                    />
                  ) : (
                    <TickRow
                      key={item.id}
                      name={item.name}
                      isDone={item.doneOn !== null}
                      onTick={isDone => on.onTick(item.id, isDone ? today : null)}>
                      <ItemDate item={item} today={today} />
                    </TickRow>
                  ),
                )}
              </List>
            )}
            {isRemoving ? (
              <HStack>
                <Button size="sm" label="Done removing" onClick={() => setIsRemoving(false)} />
              </HStack>
            ) : (
              children
            )}
          </VStack>
        </Collapsible>
      </StackItem>
      <MoreMenu
        label={`Options for ${name}`}
        alignment="end"
        items={[
          {label: 'Rename', onClick: on.onRename},
          ...(items.length ? [{label: `Remove ${noun}s`, onClick: () => setIsRemoving(true)}] : []),
          {type: 'divider'},
          {label: 'Delete', onClick: on.onDelete},
        ]}
      />
    </HStack>
  );
}

/** When an item was done, or when it is due. */
export function ItemDate({item, today}: {item: Item; today: Day}) {
  if (item.doneOn) return item.doneOn === today ? null : <Meta>{formatDay(item.doneOn)}</Meta>;
  if (!item.due) return null;
  const left = daysBetween(today, item.due);
  if (left < 0) return <Meta isLate>{count(-left, 'day')} late</Meta>;
  return <Meta>Due {left < 2 ? ['today', 'tomorrow'][left] : formatDay(item.due)}</Meta>;
}
