import {NumberInput} from '@astryxdesign/core/NumberInput';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useState} from 'react';
import {type DialogProps, Form, FormDialog, missing} from '../components/FormDialog';
import {newId, saveBook} from '../data/changes';
import {change} from '../data/store';
import type {Book} from '../data/types';
import {useToday} from '../data/useToday';

/** Adds a book, or edits the one it is given. */
export function BookDialog({isOpen, onClose, book}: DialogProps & {book?: Book}) {
  return (
    <FormDialog area="books" isOpen={isOpen} onClose={onClose}>
      <BookForm book={book} onClose={onClose} />
    </FormDialog>
  );
}

function BookForm({book, onClose}: {book?: Book; onClose: () => void}) {
  const today = useToday();
  const [title, setTitle] = useState(book?.title ?? '');
  const [author, setAuthor] = useState(book?.author ?? '');
  const [pages, setPages] = useState<number | null>(book?.pages ?? null);
  const [isReading, setIsReading] = useState(true);

  return (
    <Form
      title={book ? 'Edit book' : 'Add book'}
      saveLabel={book ? 'Save' : 'Add book'}
      isComplete={Boolean(title.trim() && pages)}
      onSave={() =>
        change(
          saveBook(
            {id: book?.id ?? newId(), title: title.trim(), author: author.trim(), pages: pages!},
            isReading ? today : null,
          ),
        )
      }
      onClose={onClose}>
      {showMissing => (
        <>
          <TextInput
            label="Title"
            value={title}
            onChange={setTitle}
            hasAutoFocus
            status={missing(showMissing && !title.trim(), 'Enter the title')}
          />
          <TextInput label="Author" isOptional value={author} onChange={setAuthor} />
          <NumberInput
            label="How many pages?"
            value={pages}
            onChange={setPages}
            min={1}
            max={20_000}
            isIntegerOnly
            isWheelEnabled={false}
            status={missing(showMissing && !pages, 'Enter the number of pages')}
          />
          {!book && <Switch label="I'm reading it now" value={isReading} onChange={setIsReading} />}
        </>
      )}
    </Form>
  );
}
