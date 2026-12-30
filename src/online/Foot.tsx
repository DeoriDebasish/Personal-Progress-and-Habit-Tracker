import {Button} from '@astryxdesign/core/Button';
import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import {LogOut, Smartphone} from 'lucide-react';
import {useEffect} from 'react';
import {useDialog} from '../components/FormDialog';
import {useConfirm} from '../components/useConfirm';
import {store, useProgress} from '../data/store';
import {isFirstVisit, signOut} from './lock';
import {PhoneDialog} from './PhoneDialog';

/** The end of every page: how to get the tracker on a phone, and how to leave it on this device. */
export function Foot() {
  const phone = useDialog();
  const confirm = useConfirm();
  const {isSaving, isCutOff} = useProgress();

  useEffect(() => {
    if (isFirstVisit()) phone.open();
  }, []);

  return (
    <HStack as="footer" className="foot" gap={2} hAlign="center" wrap="wrap">
      <Button className="foot-phone" variant="ghost" label="On your phone" icon={<Icon icon={Smartphone} />} onClick={() => phone.open()} />
      <Button
        variant="ghost"
        label="Sign out"
        icon={<Icon icon={LogOut} />}
        // First everything has to be sent.
        isDisabled={isSaving || isCutOff}
        onClick={() =>
          confirm.ask({
            title: 'Sign out on this device?',
            description: 'Everything stays saved. You need your password to get back in.',
            actionLabel: 'Sign out',
            // Without a connection it stays signed in, and looking for one brings up the message about that.
            onConfirm: () => void signOut().then(store.lock, store.refresh),
          })
        }
      />
      <PhoneDialog isOpen={phone.isOpen} onClose={phone.close} />
      {confirm.element}
    </HStack>
  );
}
