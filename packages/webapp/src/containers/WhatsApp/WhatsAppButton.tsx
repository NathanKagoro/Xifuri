import {
  AnchorButton,
  Button,
  Classes,
  Dialog,
  DialogBody,
  DialogFooter,
  FormGroup,
  InputGroup,
  Intent,
  Switch,
  TextArea,
} from '@blueprintjs/core';
import React from 'react';
import intl from 'react-intl-universal';
import { getWhatsAppUrl } from './utils';

interface WhatsAppButtonProps {
  phone?: string | null;
  message: string;
  /** Creates a link to the document that the customer can open. */
  createLink?: () => Promise<string>;
}

/**
 * Opens WhatsApp with a message about a document. The user sends it there.
 */
export function WhatsAppButton(props: WhatsAppButtonProps) {
  const [isOpen, setIsOpen] = React.useState(false);

  return (
    <>
      <Button
        className={Classes.MINIMAL}
        icon={'chat'}
        text={'WhatsApp'}
        onClick={() => setIsOpen(true)}
      />
      <Dialog
        isOpen={isOpen}
        title={intl.get('whatsapp.title')}
        onClose={() => setIsOpen(false)}
      >
        {isOpen && (
          <WhatsAppMessage {...props} onClose={() => setIsOpen(false)} />
        )}
      </Dialog>
    </>
  );
}

function WhatsAppMessage({
  phone: initialPhone,
  message: initialMessage,
  createLink,
  onClose,
}: WhatsAppButtonProps & { onClose: () => void }) {
  const [phone, setPhone] = React.useState(initialPhone ?? '');
  const [message, setMessage] = React.useState(initialMessage);
  const [link, setLink] = React.useState('');
  const [isLoading, setIsLoading] = React.useState(false);
  const [hasFailed, setHasFailed] = React.useState(false);

  const handleLinkSwitch = async (event: React.FormEvent<HTMLInputElement>) => {
    if (!event.currentTarget.checked) {
      setMessage((text) => text.replace(`\n${link}`, ''));
      setLink('');
      return;
    }
    setIsLoading(true);
    setHasFailed(false);
    try {
      const newLink = (await createLink?.()) ?? '';
      setLink(newLink);
      setMessage((text) => `${text}\n${newLink}`);
    } catch {
      setHasFailed(true);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <DialogBody>
        <FormGroup
          label={intl.get('whatsapp.phone')}
          labelFor={'whatsapp-phone'}
        >
          <InputGroup
            id={'whatsapp-phone'}
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder={'0712 345 678'}
          />
        </FormGroup>
        <FormGroup
          label={intl.get('whatsapp.message')}
          labelFor={'whatsapp-message'}
        >
          <TextArea
            id={'whatsapp-message'}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            rows={7}
            fill
          />
        </FormGroup>
        {createLink && (
          <Switch
            checked={!!link}
            disabled={isLoading}
            onChange={handleLinkSwitch}
            label={intl.get('whatsapp.include_link')}
          />
        )}
        {hasFailed && <p role={'alert'}>{intl.get('whatsapp.link_failed')}</p>}
      </DialogBody>
      <DialogFooter
        actions={
          <AnchorButton
            intent={Intent.PRIMARY}
            href={getWhatsAppUrl(phone, message)}
            target={'_blank'}
            rel={'noopener noreferrer'}
            text={intl.get('whatsapp.open')}
            onClick={onClose}
          />
        }
      />
    </>
  );
}
