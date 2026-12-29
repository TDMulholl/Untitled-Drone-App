import { useState } from 'react';

import type { Limit, LimitKey, LimitValues, Purpose } from '../core/limits';
import type { UnitSettings } from '../core/units';
import { strings } from '../strings/en';
import { Button, Card, Field, Words } from './kit';
import { describeLimit, isInOrder, limitField } from './limitFields';

const text = strings.settings;

interface LimitRowProps {
  limitKey: LimitKey;
  limit: Limit;
  purpose: Purpose;
  units: UnitSettings;
  onEdit: (values: LimitValues) => void;
  onReset: () => void;
}

function LimitEditor({ limitKey, limit, units, onSave }: Pick<LimitRowProps, 'limitKey' | 'limit' | 'units'> & { onSave: (values: LimitValues) => void }) {
  const field = limitField(limitKey, units);
  const [yellowText, setYellowText] = useState(field.show(limit.yellow));
  const [redText, setRedText] = useState(limit.red === null ? '' : field.show(limit.red));
  const [problem, setProblem] = useState<string | null>(null);

  const save = () => {
    const yellow = field.read(yellowText);
    const red = limit.red === null ? null : field.read(redText);
    if (yellow === null || (limit.red !== null && red === null)) setProblem(text.badNumbers);
    else if (!isInOrder(limitKey, { yellow, red })) setProblem(text.badOrder);
    else onSave({ yellow, red });
  };

  return (
    <>
      <Field isNumber label={text.yellowField(field.unit)} value={yellowText} onChangeText={setYellowText} />
      {limit.red !== null && <Field isNumber label={text.redField(field.unit)} value={redText} onChangeText={setRedText} />}
      {problem !== null && <Words kind="warning">{problem}</Words>}
      <Button label={text.save} onPress={save} />
    </>
  );
}

export function LimitRow({ limitKey, limit, purpose, units, onEdit, onReset }: LimitRowProps) {
  const [isOpen, setIsOpen] = useState(false);
  const name = text.names[limitKey];
  const origins = {
    general: text.fromGeneral, drone: text.fromDrone, purpose: text.fromPurpose(strings.purposes[purpose]), edited: text.fromEdit,
  };
  return (
    <Card testID={`limit-${limitKey}`}>
      <Words kind="heading">{name}</Words>
      <Words>{describeLimit(limitKey, limit, units)}</Words>
      <Words kind="muted">{origins[limit.origin]}</Words>
      {isOpen && (
        <LimitEditor
          limitKey={limitKey} limit={limit} units={units}
          onSave={(values) => {
            onEdit(values);
            setIsOpen(false);
          }}
        />
      )}
      <Button kind="plain" label={isOpen ? strings.cancel : text.edit(name)} onPress={() => setIsOpen(!isOpen)} />
      {limit.origin === 'edited' && <Button kind="plain" label={text.reset(name)} onPress={onReset} />}
    </Card>
  );
}
