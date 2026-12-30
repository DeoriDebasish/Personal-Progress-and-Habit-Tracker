import {HStack} from '@astryxdesign/core/HStack';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {StackItem} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import type {ReactNode} from 'react';
import {setBookPage} from '../data/changes';
import {formatNumber} from '../data/days';
import {change} from '../data/store';
import type {Book, Day} from '../data/types';

/** A book being read. Typing the page you are on moves the bookmark. */
export function ReadingRow({book, today, menu}: {book: Book; today: Day; menu?: ReactNode}) {
  return (
    <VStack gap={4}>
      <HStack gap={4} vAlign="center" wrap="wrap">
        <StackItem size="fill" style={{minInlineSize: 'min(100%, 14rem)'}}>
          <VStack gap={1}>
            <Text className="row-title" wordBreak="break-word">
              {book.title}
            </Text>
            {book.author && <Text color="secondary">{book.author}</Text>}
          </VStack>
        </StackItem>
        <HStack gap={2} vAlign="center">
          <Text color="secondary">Page</Text>
          <NumberInput
            label={`Page you are on in ${book.title}`}
            isLabelHidden
            width={156}
            units={`of ${formatNumber(book.pages)}`}
            value={book.page}
            min={0}
            max={book.pages}
            isIntegerOnly
            isWheelEnabled={false}
            onChange={page => change(setBookPage(book.id, page, today))}
          />
          {menu}
        </HStack>
      </HStack>
      <ProgressBar label={`Progress in ${book.title}`} isLabelHidden value={book.page} max={book.pages} />
    </VStack>
  );
}
