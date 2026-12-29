import { useState } from 'react';

import type { LimitKey, LimitValues } from '../core/limits';
import type { UnitSettings } from '../core/units';
import { useSavedData } from '../data/SavedDataProvider';
import { useSettings } from '../data/useSettings';
import { strings } from '../strings/en';
import { Button, Card, Field, SwitchRow, Words } from './kit';
import { describeLimit, isInOrder, limitField } from './limitFields';

const text = strings.settings;

interface LimitRowProps {
  limitKey: LimitKey;
  isInPopup?: boolean; // shows the fields at once
}

interface LimitEditorProps {
  limitKey: LimitKey;
  limit: LimitValues;
  units: UnitSettings;
  onSave: (values: LimitValues) => void;
}

function LimitEditor({ limitKey, limit, units, onSave }: LimitEditorProps) {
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

export function LimitRow({ limitKey, isInPopup = false }: LimitRowProps) {
  const { units } = useSavedData().saved;
  const { settings, limits, setEdit, setLimitOn } = useSettings();
  const [isOpen, setIsOpen] = useState(isInPopup);
  const limit = limits[limitKey];
  const isOn = !settings.limitsOff.includes(limitKey);
  const name = text.names[limitKey];
  const origins = {
    general: text.fromGeneral, drone: text.fromDrone, purpose: text.fromPurpose(strings.purposes[settings.purpose]), edited: text.fromEdit,
  };
  return (
    <Card testID={`limit-${limitKey}`}>
      <Words kind="heading">{name}</Words>
      <SwitchRow label={text.useLimit(name)} value={isOn} onChange={(value) => setLimitOn(limitKey, value)} />
      {!isOn && <Words kind="muted">{text.limitOff}</Words>}
      {isOn && (
        <>
          <Words>{describeLimit(limitKey, limit, units)}</Words>
          <Words kind="muted">{origins[limit.origin]}</Words>
          {isOpen && (
            <LimitEditor
              // A new limit or unit starts the fields again, so a typed number never changes its meaning.
              key={`${limit.yellow} ${limit.red} ${Object.values(units).join(' ')}`} limitKey={limitKey} limit={limit} units={units}
              onSave={(values) => {
                setEdit(limitKey, values);
                setIsOpen(isInPopup);
              }}
            />
          )}
          {!isInPopup && <Button kind="plain" label={isOpen ? strings.cancel : text.edit(name)} onPress={() => setIsOpen(!isOpen)} />}
          {limit.origin === 'edited' && <Button kind="plain" label={text.reset(name)} onPress={() => setEdit(limitKey, null)} />}
        </>
      )}
    </Card>
  );
}
