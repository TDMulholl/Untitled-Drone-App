import { useState } from 'react';

import { PlaceButton } from './PlaceButton';
import { PlaceSheet } from './PlaceSheet';

interface PlaceChangerProps {
  name: string;
  color: string;
}

// The place as a button, with the popup that changes it.
export function PlaceChanger({ name, color }: PlaceChangerProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <PlaceButton name={name} color={color} onPress={() => setIsOpen(true)} />
      {isOpen && <PlaceSheet onClose={() => setIsOpen(false)} />}
    </>
  );
}
