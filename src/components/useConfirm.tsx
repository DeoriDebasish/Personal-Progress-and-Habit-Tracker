import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {useState} from 'react';

interface Question {
  title: string;
  description: string;
  actionLabel: string;
  onConfirm: () => void;
}

/** Asks before something is deleted for good. */
export function useConfirm() {
  const [question, setQuestion] = useState<Question>();
  const [isOpen, setIsOpen] = useState(false);

  return {
    ask(next: Question) {
      setQuestion(next);
      setIsOpen(true);
    },
    element: question && (
      <AlertDialog
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        title={question.title}
        description={question.description}
        actionLabel={question.actionLabel}
        onAction={() => {
          question.onConfirm();
          setIsOpen(false);
        }}
      />
    ),
  };
}
