import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {List, ListItem} from '@astryxdesign/core/List';
import {HStack} from '@astryxdesign/core/HStack';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {Stack as StackFigure} from '@lucasmarkes/hairline/react';
import {Plus} from 'lucide-react';
import type {ReactNode} from 'react';
import {EmptyPage} from '../components/EmptyPage';
import {useDialog} from '../components/FormDialog';
import {RecentGraph} from '../components/Graph';
import {PageFrame, PageSection} from '../components/PageFrame';
import {ReadingRow} from '../components/ReadingRow';
import {Meta} from '../components/TickRow';
import {useConfirm} from '../components/useConfirm';
import {removeBook, setBookPage, startBook} from '../data/changes';
import {count, formatNumber, plural, relativeDay} from '../data/days';
import {type Shelf, shelfOf} from '../data/insights';
import {metric} from '../data/metrics';
import {change, useData} from '../data/store';
import type {Book} from '../data/types';
import {useToday} from '../data/useToday';
import {BookDialog} from '../dialogs/BookDialog';

export function Books() {
  const data = useData();
  const {books} = data;
  const today = useToday();
  const dialog = useDialog<Book>();
  const confirm = useConfirm();

  const on = (shelf: Shelf) => books.filter(book => shelfOf(book) === shelf);
  const reading = on('reading');
  const waiting = on('waiting');
  const finished = on('finished').sort((a, b) => b.finishedOn!.localeCompare(a.finishedOn!));

  const thisWeek = metric(data, 'pages', 'week', today).points.at(-1)!.value ?? 0;
  const facts = [
    {value: formatNumber(thisWeek), label: `${plural(thisWeek, 'page')} this week`},
    {value: formatNumber(finished.length), label: `${plural(finished.length, 'book')} finished`},
  ];
  const line = !books.length
    ? 'A few pages a day'
    : reading.length
      ? `${count(reading.reduce((sum, {page, pages}) => sum + pages - page, 0), 'page')} to go`
      : 'Between two books';

  const menu = (book: Book) => (
    <MoreMenu
      label={`Options for ${book.title}`}
      size="sm"
      alignment="end"
      items={[
        ...(shelfOf(book) === 'reading'
          ? [{label: 'Mark as finished', onClick: () => change(setBookPage(book.id, book.pages, today))}]
          : []),
        {label: 'Edit', onClick: () => dialog.open(book)},
        {type: 'divider'},
        {
          label: 'Delete',
          onClick: () =>
            confirm.ask({
              title: `Delete ${book.title}?`,
              description: book.log.length
                ? 'The pages you logged for it will be deleted too.'
                : 'You have not logged any pages for it.',
              actionLabel: 'Delete book',
              onConfirm: () => change(removeBook(book.id)),
            }),
        },
      ]}
    />
  );

  return (
    <>
      <PageFrame
        name="books"
        line={line}
        facts={books.length ? facts : []}
        actions={
          books.length > 0 && (
            <Button label="Add book" size="lg" variant="cloud" icon={<Icon icon={Plus} />} onClick={() => dialog.open()} />
          )
        }>
        {books.length === 0 && (
          <EmptyPage
            figure={StackFigure}
            title="No books yet"
            description="Add the book you are reading and note the page you reach each day."
            actions={<Button label="Add a book" variant="primary" onClick={() => dialog.open()} />}
          />
        )}
        {reading.length > 0 && (
          <PageSection title="Reading now">
            <VStack className="reading" gap={0}>
              {reading.map(book => (
                <ReadingRow key={book.id} book={book} today={today} menu={menu(book)} />
              ))}
            </VStack>
          </PageSection>
        )}
        <RecentGraph measure="pages" />
        {waiting.length > 0 && (
          <PageSection title="Want to read">
            <List className="rows">
              {waiting.map(book => (
                <BookRow key={book.id} book={book}>
                  <Button size="sm" label="Start reading" onClick={() => change(startBook(book.id, today))} />
                  {menu(book)}
                </BookRow>
              ))}
            </List>
          </PageSection>
        )}
        {finished.length > 0 && (
          <PageSection title="Finished" aside={count(finished.length, 'book')}>
            <List className="rows">
              {finished.map(book => (
                <BookRow key={book.id} book={book}>
                  <Meta>{relativeDay(book.finishedOn!, today)}</Meta>
                  {menu(book)}
                </BookRow>
              ))}
            </List>
          </PageSection>
        )}
      </PageFrame>
      <BookDialog isOpen={dialog.isOpen} onClose={dialog.close} book={dialog.subject} />
      {confirm.element}
    </>
  );
}

/** A book you have finished, or not started yet. */
function BookRow({book, children}: {book: Book; children: ReactNode}) {
  return (
    <ListItem
      label={
        <Text className="row-title" wordBreak="break-word">
          {book.title}
        </Text>
      }
      description={<Text type="supporting">{[book.author, count(book.pages, 'page')].filter(Boolean).join(', ')}</Text>}
      endContent={
        <HStack gap={2} vAlign="center">
          {children}
        </HStack>
      }
    />
  );
}
