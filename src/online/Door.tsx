import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {FormLayout} from '@astryxdesign/core/FormLayout';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {type FormEvent, useEffect, useState} from 'react';
import {Giant} from '../components/Giant';
import {store} from '../data/store';
import {Hero} from '../sky/Sky';
import {choosePassword, codeInAddress, findSalt, Refused, signIn, weakness} from './lock';

/** What a device shows until it has been given the password, once. */
export function Door() {
  const [code] = useState(codeInAddress);
  // A guess until the answer is there. Someone with a code has come to choose a password.
  const [hasPassword, setHasPassword] = useState(!code);

  useEffect(() => {
    // Without an answer the guess stays, and trying a password tells what is wrong.
    findSalt().then(salt => setHasPassword(salt !== null), () => {});
  }, []);

  return (
    <main>
      <Hero page="today" className="hero-today">
        <div className="hero-text">
          <Giant lines={['Your sky,', 'behind one', 'password.']} />
        </div>
        <section className="door">
          {hasPassword ? (
            <PasswordForm key="enter" />
          ) : code ? (
            <PasswordForm key="choose" code={code} />
          ) : (
            <>
              <Heading level={2}>No password yet</Heading>
              <Text>Open the link from Claude on your computer first. You choose the password there.</Text>
            </>
          )}
        </section>
      </Hero>
    </main>
  );
}

/** Asks for the password, or for a new one when there is a code to choose it with. */
function PasswordForm({code}: {code?: string}) {
  const [password, setPassword] = useState('');
  const [isShown, setIsShown] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState('');

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (isBusy) return;
    const missing = code ? weakness(password) : password ? '' : 'Type your password first.';
    if (missing) return setProblem(missing);
    setProblem('');
    setIsBusy(true);
    try {
      await (code ? choosePassword(password, code) : signIn(password));
      // Shows the tracker in place of this.
      await store.open();
    } catch (error) {
      setProblem(error instanceof Refused ? error.message : 'That did not work. Try again in a moment.');
    }
    setIsBusy(false);
  }

  return (
    <form noValidate onSubmit={submit}>
      <Heading level={2}>{code ? 'Choose a password' : 'Type your password'}</Heading>
      {/* Password managers save it under this name. */}
      <input type="text" name="username" autoComplete="username" value="Progress Tracker" readOnly hidden />
      <FormLayout>
        <TextInput
          label="Password"
          description={code && 'At least 10 characters. A few words in a row are easy to type on a phone.'}
          type={isShown ? 'text' : 'password'}
          htmlName="password"
          autoComplete={code ? 'new-password' : 'current-password'}
          autoCapitalize="none"
          hasAutoCorrect={false}
          hasSpellCheck={false}
          enterKeyHint="go"
          size="lg"
          value={password}
          onChange={value => {
            setPassword(value);
            setProblem('');
          }}
          status={problem ? {type: 'error', message: problem} : undefined}
        />
        <CheckboxInput label="Show password" value={isShown} onChange={setIsShown} />
        <Button type="submit" variant="primary" size="lg" width="100%" label="Open the tracker" isLoading={isBusy} />
      </FormLayout>
      <Text type="supporting" color="secondary">
        {code
          ? 'You type it once on every device. Save it in your browser, or write it down.'
          : 'Only once on this device. Forgot it? Ask Claude for a new one.'}
      </Text>
    </form>
  );
}
