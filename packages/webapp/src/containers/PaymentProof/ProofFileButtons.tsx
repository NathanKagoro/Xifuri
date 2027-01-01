import { Button, Intent } from '@blueprintjs/core';
import intl from 'react-intl-universal';
import { useGetPresignedUrlAttachment } from '@/hooks/query/attachments';

export interface ProofFile {
  key: string;
  originName?: string;
}

/** Opens the proof files of a payment. */
export function ProofFileButtons({ files }: { files: ProofFile[] }) {
  const { mutateAsync: getUrl, isPending } = useGetPresignedUrlAttachment();

  const handleClick = async (key: string) => {
    const { presignedUrl } = await getUrl(key);
    window.open(presignedUrl);
  };

  return (
    <>
      {files.map((file) => (
        <Button
          key={file.key}
          small
          minimal
          icon={'document'}
          intent={Intent.PRIMARY}
          disabled={isPending}
          title={file.originName}
          text={intl.get('payment_proof.view')}
          onClick={(event) => {
            event.stopPropagation();
            handleClick(file.key);
          }}
        />
      ))}
    </>
  );
}
