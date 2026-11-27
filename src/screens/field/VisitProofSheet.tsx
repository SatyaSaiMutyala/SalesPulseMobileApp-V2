import React from 'react';
import {Button, Sheet} from '../../components/ui';
import {Photo, stampOf} from './VisitPhoto';

type Props = {
  /** The visit whose check-in photo is shown; null hides the sheet. */
  visit: any | null;
  onClose: () => void;
};

/** Visit detail: the stamped check-in photo, full size. */
export function VisitProofSheet({visit, onClose}: Props) {
  return (
    <Sheet
      visible={!!visit}
      onClose={onClose}
      title="Proof of visit"
      footer={<Button variant="outline" title="Close" onPress={onClose} />}>
      {visit && visit.in && (
        <Photo
          uri={visit.in.photo}
          sample={visit.in.photoSample}
          h={330}
          st={stampOf(visit)}
          burned={visit.in.stamped}
        />
      )}
    </Sheet>
  );
}
