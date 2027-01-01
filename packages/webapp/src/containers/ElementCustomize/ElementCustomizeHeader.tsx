import { Button, Classes } from '@blueprintjs/core';
import styles from './ElementCustomizeHeader.module.scss';
import { Group, Icon } from '@/components';
import { useIsDarkMode } from '@/hooks/useDarkMode';
import { tx } from '@/lang/locale';

interface ElementCustomizeHeaderProps {
  label?: string;
  children?: React.ReactNode;
  closeButton?: boolean;
  onClose?: () => void;
}

export function ElementCustomizeHeader({
  label,
  closeButton,
  onClose,
  children,
}: ElementCustomizeHeaderProps) {
  const isDarkmode = useIsDarkMode();

  const handleClose = () => {
    onClose && onClose();
  };
  return (
    <Group className={styles.root}>
      {label && <h1 className={styles.title}>{label}</h1>}
      {closeButton && (
        <Button
          aria-label={tx('Close')}
          className={Classes.DIALOG_CLOSE_BUTTON}
          icon={
            <Icon icon={'smallCross'} color={isDarkmode ? '#fff' : '#000'} />
          }
          minimal={true}
          onClick={handleClose}
          style={{ marginLeft: 'auto' }}
        />
      )}
    </Group>
  );
}
