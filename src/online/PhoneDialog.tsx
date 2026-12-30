import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {useMemo} from 'react';
import {encode} from 'uqr';
import {areaStyle} from '../areas';
import type {DialogProps} from '../components/FormDialog';

/** How to get the tracker on a phone. */
export function PhoneDialog({isOpen, onClose}: DialogProps) {
  const {origin, host} = window.location;
  return (
    <Dialog className="paper-dialog" isOpen={isOpen} onOpenChange={onClose} width={640} maxHeight="92dvh" style={areaStyle('today')}>
      <Layout
        header={<DialogHeader title="On your phone" onOpenChange={onClose} />}
        content={
          <LayoutContent>
            <div className="phone-steps">
              <QrCode text={origin} />
              <ol>
                <li>
                  <Text>Point the camera of your phone at this code and open the link.</Text>
                  <Text type="supporting" color="secondary">
                    Or type {host}
                  </Text>
                </li>
                <li>
                  <Text>Type your password. It asks only once.</Text>
                </li>
                <li>
                  <Text>Open the menu of the browser and pick Add to Home screen.</Text>
                  <Text type="supporting" color="secondary">
                    On an iPhone it is under Share.
                  </Text>
                </li>
              </ol>
            </div>
          </LayoutContent>
        }
      />
    </Dialog>
  );
}

/** Always ink on white with a white edge, day and night, because cameras need that. */
function QrCode({text}: {text: string}) {
  const {size, path} = useMemo(() => {
    const {size, data} = encode(text, {border: 0, ecc: 'M'});
    const squares = data.flatMap((row, y) => row.flatMap((isDark, x) => (isDark ? `M${x} ${y}h1v1h-1z` : [])));
    return {size, path: squares.join('')};
  }, [text]);
  return (
    <svg className="qr" viewBox={`-4 -4 ${size + 8} ${size + 8}`} role="img" aria-label={`QR code for ${text}`}>
      <path d={path} shapeRendering="crispEdges" />
    </svg>
  );
}
