import {Button} from '@astryxdesign/core/Button';
import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import {Text} from '@astryxdesign/core/Text';
import {Code} from 'lucide-react';

const CODE = 'https://github.com/DeoriDebasish/Personal-Progress-and-Habit-Tracker';

/** The end of every page in the demo: what visitors are looking at. */
export function DemoFoot() {
  return (
    <HStack as="footer" className="foot" gap={2} hAlign="center" vAlign="center" wrap="wrap">
      <Text type="supporting" color="secondary" justify="center">
        A demo with made-up progress. Nothing you do here is saved.
      </Text>
      <Button variant="ghost" label="See the code" icon={<Icon icon={Code} />} href={CODE} />
    </HStack>
  );
}
