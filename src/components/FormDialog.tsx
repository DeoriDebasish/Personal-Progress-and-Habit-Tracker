import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {FormLayout} from '@astryxdesign/core/FormLayout';
import {HStack} from '@astryxdesign/core/HStack';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {createContext, type ReactNode, use, useId, useState} from 'react';
import {areaStyle} from '../areas';
import type {Area} from '../data/insights';
import {sendOff} from '../sky/PaperPlanes';

/** Which dialog is open, and what it is about. */
export function useDialog<T = undefined>() {
  const [state, setState] = useState<{isOpen: boolean; subject?: T}>({isOpen: false});
  return {
    ...state,
    open: (subject?: T) => setState({isOpen: true, subject}),
    // The subject stays while the dialog fades out.
    close: () => setState(({subject}) => ({isOpen: false, subject})),
  };
}

export interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
}

const DialogArea = createContext<Area>('habits');

interface FormDialogProps extends DialogProps {
  /** The area it belongs to, for its color. */
  area: Area;
  /** Mounted fresh each time the dialog opens, so old input never lingers. */
  children: ReactNode;
}

export function FormDialog({area, isOpen, onClose, children}: FormDialogProps) {
  return (
    <Dialog
      className="paper-dialog"
      isOpen={isOpen}
      onOpenChange={onClose}
      purpose="form"
      width={480}
      maxHeight="92dvh"
      style={areaStyle(area)}>
      <DialogArea value={area}>{isOpen && children}</DialogArea>
    </Dialog>
  );
}

interface FormProps {
  title: string;
  saveLabel: string;
  isComplete: boolean;
  /** Something you did, not something you set up. Saving it folds the dialog into a paper plane. */
  isLog?: boolean;
  onSave: () => void;
  onClose: () => void;
  /** Gets true after a first try to save, when missing fields should say so. */
  children: (showMissing: boolean) => ReactNode;
}

export function Form({title, saveLabel, isComplete, isLog, onSave, onClose, children}: FormProps) {
  const id = useId();
  const area = use(DialogArea);
  const [hasTried, setHasTried] = useState(false);

  return (
    <Layout
      header={<DialogHeader title={title} onOpenChange={onClose} />}
      content={
        <LayoutContent>
          <form
            id={id}
            noValidate
            // Messages go as soon as you type. A number is only read when you leave
            // its field, and a message that goes then would move the button you press.
            onInput={() => setHasTried(false)}
            onSubmit={event => {
              event.preventDefault();
              setHasTried(true);
              if (!isComplete) return;
              if (isLog) sendOff(event.currentTarget.closest('dialog'), area);
              onSave();
              onClose();
            }}>
            <FormLayout>{children(hasTried)}</FormLayout>
          </form>
        </LayoutContent>
      }
      footer={
        <LayoutFooter>
          <HStack gap={2} hAlign="end">
            <Button label="Cancel" onClick={onClose} />
            <Button label={saveLabel} variant="primary" type="submit" form={id} />
          </HStack>
        </LayoutFooter>
      }
    />
  );
}

/** The message under a field that still needs an answer. */
export const missing = (isMissing: boolean, message: string) =>
  isMissing ? ({type: 'error', message} as const) : undefined;
